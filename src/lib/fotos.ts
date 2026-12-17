import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import sharp from 'sharp';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getSessao, getVisitante } from '@/lib/session';
import { acessoDoPedido } from '@/lib/app/acesso';
import { normalizarId } from '@/lib/notion/carteira';

/**
 * Servir uma foto que mora no Notion.
 *
 * A URL que o Notion devolve é assinada e vale uma hora: posta direto no `src`
 * de uma imagem, a foto aparece agora e quebra depois — numa aba deixada
 * aberta, numa página guardada pela Vercel, no voltar do navegador. Por isso o
 * app nunca entrega a URL do Notion ao navegador. Ele entrega um endereço seu,
 * que a cada visita pede uma URL nova, reduz a imagem e guarda a versão
 * pequena no Storage do Supabase.
 *
 * O `?v=` é a data da última edição da página: trocou a foto no controle, muda
 * o endereço, e o navegador busca a nova em vez de mostrar a antiga do cache.
 *
 * A rota das fotos das tutoras (`/api/fotos/tutoras/[tutoraId]`) faz isto
 * mesmo, escrito antes e à mão. Ela segue como está de propósito: estava no ar
 * e funcionando, e trocá-la na véspera da apresentação não valia o risco.
 * Quando houver folga, ela passa a chamar daqui e a cópia sai.
 */

/** O cartão: 3 por 4, recortado pelo topo, que é onde fica o rosto. */
const LARGURA = 300;
const ALTURA = Math.round((LARGURA * 4) / 3);
/** `?tamanho=mini`: o avatar redondo das listas, de até 32 px na tela. */
const LARGURA_MINI = 64;

const BALDE = 'fotos';

export async function servirFoto(
  request: NextRequest,
  {
    id,
    buscarOriginal,
  }: {
    /** Página do Notion de quem é a foto; vem do navegador, então é conferido lá dentro. */
    id: string;
    /** Devolve a URL assinada da foto, ou `null` se não houver (ou se o id não for de lá). */
    buscarOriginal: (id: string) => Promise<string | null>;
  },
): Promise<NextResponse> {
  // Qualquer pessoa logada: administrativo, tutora ou mentorada. Em
  // desenvolvimento a porta fica aberta, senão a prévia, que não tem login,
  // mostraria todas as fotos quebradas.
  const emDesenvolvimento = process.env.NODE_ENV !== 'production';
  if (!emDesenvolvimento && !(await getSessao()) && !(await getVisitante()) && !(await acessoDoPedido(request))) {
    return new NextResponse(null, { status: 401 });
  }

  const mini = request.nextUrl.searchParams.get('tamanho') === 'mini';
  const versao = request.nextUrl.searchParams.get('v') ?? '0';
  const caminho = `${normalizarId(id)}/${versao.replace(/[^\w.-]/g, '')}-${mini ? 'mini64' : 'card34'}.webp`;

  try {
    const guardada = await baixarDoBalde(caminho);
    if (guardada) return responder(guardada);

    const url = await buscarOriginal(normalizarId(id));
    if (!url) return new NextResponse(null, { status: 404 });

    // O servidor de arquivos do Notion às vezes demora ou cai no meio. Melhor
    // desistir em 15s e deixar a próxima visita tentar do que segurar a tela.
    const original = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(15_000) });
    if (!original.ok) return new NextResponse(null, { status: 502 });

    const pequena = await sharp(Buffer.from(await original.arrayBuffer()))
      .rotate()
      .resize(
        mini
          ? { width: LARGURA_MINI, height: LARGURA_MINI, fit: 'cover', position: 'top' }
          : { width: LARGURA, height: ALTURA, fit: 'cover', position: 'top', withoutEnlargement: true },
      )
      .webp({ quality: mini ? 55 : 68 })
      .toBuffer();

    // Guardar antes de responder: numa função que dorme depois da resposta, o
    // envio disparado e não esperado morre no meio, e a próxima visita paga o
    // Notion de novo. Só a primeira visita de cada versão espera por isto.
    await guardarNoBalde(caminho, pequena).catch(() => null);
    return responder(pequena);
  } catch (erro) {
    // Em desenvolvimento o motivo aparece no terminal; em produção fica só o 502.
    if (emDesenvolvimento) console.error('foto', id, erro);
    return new NextResponse(null, { status: 502 });
  }
}

function responder(bytes: Uint8Array | Buffer) {
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      'Content-Type': 'image/webp',
      // A foto é a mesma para todo mundo e o endereço carrega a versão: o
      // navegador e a Vercel podem guardar sem medo de mostrar a antiga.
      'Cache-Control': 'public, max-age=604800, s-maxage=2592000, immutable',
    },
  });
}

async function baixarDoBalde(caminho: string): Promise<Uint8Array | null> {
  const { data } = await supabaseAdmin().storage.from(BALDE).download(caminho);
  if (!data) return null;
  return new Uint8Array(await data.arrayBuffer());
}

async function guardarNoBalde(caminho: string, bytes: Buffer): Promise<void> {
  const storage = supabaseAdmin().storage;
  const subir = () => storage.from(BALDE).upload(caminho, bytes, { contentType: 'image/webp', upsert: true });

  const { error } = await subir();
  // Primeira foto da vida: o balde ainda não existe, então cria e tenta de novo.
  if (error && /bucket/i.test(error.message)) {
    await storage.createBucket(BALDE, { public: false }).catch(() => null);
    await subir().catch(() => null);
  }
}
