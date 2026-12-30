import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { normalizarId, type Mentorada } from '@/lib/notion/carteira';
import { identificar, tokenDoCabecalho, type Dependencias, type AcessoDoApp } from './identidade';

const dependencias: Dependencias = {
  async emailDoToken(jwt) {
    const { data, error } = await supabaseAdmin().auth.getUser(jwt);
    return error ? null : (data.user?.email ?? null);
  },
  async acessoDoEmail(email) {
    const { data, error } = await supabaseAdmin()
      .from('mentoradas_acesso')
      .select('email, nome, notion_page_id, ativa')
      .eq('email', email)
      .maybeSingle<{ email: string; nome: string; notion_page_id: string; ativa: boolean }>();
    // Falha de rede não é "sem acesso": estoura, e a rota responde 502.
    if (error) throw new Error('NAO_CONSEGUI_CONFERIR_O_ACESSO');
    return data?.ativa ? { email: data.email, nome: data.nome, notionPageId: data.notion_page_id } : null;
  },
};

export const acessoDoPedido = (request: NextRequest): Promise<AcessoDoApp | null> =>
  identificar(request.headers.get('authorization'), dependencias);

const SEM_CACHE = { 'Cache-Control': 'no-store' };

export const json = (corpo: unknown, status = 200) =>
  NextResponse.json(corpo, { status, headers: SEM_CACHE });

/**
 * Envolve uma rota do app: confere o token, acha a mentorada no modelo novo e
 * entrega os dois à função. Respostas: 401 sem acesso, 404 mentorada fora do
 * modelo novo, 502 falha ao conferir ou ao ler o Notion. Nada é guardado em cache.
 */
export async function comMentorada(
  request: NextRequest,
  fn: (m: { acesso: AcessoDoApp; mentorada: Mentorada }) => Promise<NextResponse>,
): Promise<NextResponse> {
  try {
    const acesso = await acessoDoPedido(request);
    if (!acesso) return json({ erro: 'sem_acesso' }, 401);

    const { mentoradasDoModeloNovo } = await import('@/lib/notion/modelo');
    const alvo = normalizarId(acesso.notionPageId);
    const mentorada = (await mentoradasDoModeloNovo()).find((m) => m.id === alvo);
    if (!mentorada) return json({ erro: 'nao_encontrada' }, 404);

    return await fn({ acesso, mentorada });
  } catch (erro) {
    console.error('[app/v1]', erro instanceof Error ? erro.message : erro);
    return json({ erro: 'falhou' }, 502);
  }
}

export type MentoraDoApp = { nome: string; notionPageId: string };

/**
 * Como `comMentorada`, para quem está em `tutoras`. A mentora também sai do
 * e-mail que o token prova, nunca do pedido. Sem página no Notion não há o que
 * mostrar: administrativo sem tutoria não entra por aqui.
 */
export async function comMentora(
  request: NextRequest,
  fn: (mentora: MentoraDoApp) => Promise<NextResponse>,
): Promise<NextResponse> {
  try {
    const jwt = tokenDoCabecalho(request.headers.get('authorization'));
    const email = jwt ? (await dependencias.emailDoToken(jwt))?.trim().toLowerCase() : null;
    if (!email) return json({ erro: 'sem_acesso' }, 401);

    const { data, error } = await supabaseAdmin()
      .from('tutoras')
      .select('nome, notion_tutora_page_id, ativa')
      .eq('email', email)
      .maybeSingle<{ nome: string; notion_tutora_page_id: string | null; ativa: boolean }>();
    if (error) throw new Error('NAO_CONSEGUI_CONFERIR_O_ACESSO');
    if (!data?.ativa || !data.notion_tutora_page_id) return json({ erro: 'sem_acesso' }, 401);

    return await fn({ nome: data.nome, notionPageId: data.notion_tutora_page_id });
  } catch (erro) {
    console.error('[app/v1]', erro instanceof Error ? erro.message : erro);
    return json({ erro: 'falhou' }, 502);
  }
}
