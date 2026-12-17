import 'server-only';
import { cache } from 'react';
import { guardado } from './cache';
import { getPage, queryDatabase, type NotionPage } from './client';
import { resolverDatabaseId } from './resolver';
import { MENTORADA, STATUS_INATIVOS } from './config';
import { capaUrl, corDaOpcao, data, iconeUrl, texto, titulo } from './props';

/**
 * Quem a tutora vê.
 *
 * A lista sai de "Área clientes" — a mesma página de onde pendura todo o
 * conteúdo. Por isso `areaDaClienteIds` é a própria linha: não há desvio.
 *
 * ⚠️ Hoje toda tutora enxerga todas as mentoradas. Não é descuido: não existe no
 * Notion um vínculo tutora↔mentorada que dê para filtrar. Quando existir, é aqui
 * que entra o filtro.
 */

export type Mentorada = {
  id: string;
  nome: string;
  mentoria: string;
  /** IDs do produto na relação "Produto". Vazio enquanto ninguém ligar. */
  produtoIds: string[];
  status: string;
  /** "Situação " da cliente (Fluindo, Atenção…) e a cor da opção no Notion. */
  situacao: string;
  corSituacao: string;
  /** A própria linha. Mantido em lista para o resto do código não mudar. */
  areaDaClienteIds: string[];
  /** Ícone da página dela. URL assinada, expira — só serve ao vivo. */
  foto: string | null;
  /** "2026-03-02": começo e fim da mentoria, quando a equipe preencheu. */
  contratoInicio: string | null;
  contratoFim: string | null;
};

/** O retrato dela é o ícone da página; a capa serve de reserva. */
function fotoOriginalDaMentorada(page: NotionPage): string | null {
  return iconeUrl(page) ?? capaUrl(page);
}

/**
 * O endereço da foto no app, com a versão da página junto.
 *
 * A URL que o Notion devolve é assinada e vale uma hora, então ela nunca vai
 * para o `src` de uma imagem: a foto apareceria agora e quebraria depois. O que
 * vai é este endereço, que `/api/fotos/mentoradas/[mentoradaId]` responde
 * buscando uma URL nova. O `?v=` é a última edição da página: trocou a foto no
 * controle, muda o endereço, e o navegador busca a nova.
 */
function enderecoDaFotoDaMentorada(id: string, versao: string): string {
  return `/api/fotos/mentoradas/${normalizarId(id)}?v=${encodeURIComponent(versao)}`;
}

/**
 * A foto original de uma mentorada, para a rota que a reduz. `null` se o ID não
 * for de uma cliente (ele vem do navegador) ou se ela não tiver foto.
 */
export async function fotoDaMentorada(id: string): Promise<string | null> {
  const [pagina, dbId] = await Promise.all([getPage(id).catch(() => null), resolverDatabaseId('areaClientes')]);
  const dona = pagina?.parent?.database_id;
  if (!pagina || !dona || normalizarId(dona) !== normalizarId(dbId)) return null;
  return fotoOriginalDaMentorada(pagina);
}

function paraMentorada(page: NotionPage): Mentorada {
  return {
    id: page.id,
    nome: texto(page, MENTORADA.nome) || titulo(page),
    mentoria: texto(page, MENTORADA.mentoria),
    produtoIds:
      (page.properties?.[MENTORADA.produto] as { relation?: { id: string }[] } | undefined)?.relation?.map((r) => r.id) ??
      [],
    status: texto(page, MENTORADA.status),
    situacao: texto(page, MENTORADA.situacao),
    corSituacao: corDaOpcao(page, MENTORADA.situacao),
    areaDaClienteIds: [page.id],
    foto: fotoOriginalDaMentorada(page) ? enderecoDaFotoDaMentorada(page.id, page.last_edited_time) : null,
    contratoInicio: data(page, MENTORADA.contrato),
    contratoFim:
      (page.properties?.[MENTORADA.contrato] as { date?: { end?: string | null } } | undefined)?.date?.end ?? null,
  };
}

export const carteiraDaTutora = cache(
  guardado('carteira', async (): Promise<Mentorada[]> => {
  const dbId = await resolverDatabaseId('areaClientes');
  const paginas = await queryDatabase(dbId, { limite: 300 });

  return paginas
    .map(paraMentorada)
    .filter((m) => !STATUS_INATIVOS.includes(m.status as (typeof STATUS_INATIVOS)[number]))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  }),
);

/** IDs do Notion circulam com e sem hífen; a comparação precisa dos dois. */
export function normalizarId(id: string): string {
  const cru = id.replace(/-/g, '');
  if (cru.length !== 32) return id;
  return `${cru.slice(0, 8)}-${cru.slice(8, 12)}-${cru.slice(12, 16)}-${cru.slice(16, 20)}-${cru.slice(20)}`;
}
