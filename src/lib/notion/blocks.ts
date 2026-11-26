import 'server-only';
import { getBlockChildren, getDatabase, queryDatabase, type NotionBlock, type NotionPage } from './client';

/**
 * Blocos de uma página do Notion, em forma simples de renderizar.
 *
 * Nunca é chamado para uma lista inteira: só quando a tutora expande um item
 * específico. É essa a regra que mantém a listagem leve.
 */

export type IconeNotion = { tipo: 'url'; url: string } | { tipo: 'emoji'; emoji: string } | null;

/** Uma página de uma base do Notion (um material de tutoria, por exemplo). */
/** Uma página dentro da tutoria (Pré-sessão, Carteira…). `criadaEm` é a data de criação no Notion. */
export type ItemDeMaterial = {
  id: string;
  titulo: string;
  icone: IconeNotion;
  criadaEm: string | null;
  /** Capa da página, quando tem — é ela que faz a base virar galeria. */
  capa?: string;
  /** Caixa de seleção da linha, quando a base tem uma (as opções do teste de estilo). */
  marcado?: boolean;
  /** Número da pergunta a que a linha responde ("Pergunta n°"), quando existe. */
  pergunta?: number;
};

export type BlocoSimples = {
  id: string;
  tipo: string;
  texto: string;
  marcado?: boolean;
  url?: string;
  legenda?: string;
  /** Linha de tabela: o texto de cada célula. */
  celulas?: string[];
  /** Tabela: a primeira linha é cabeçalho. */
  cabecalho?: boolean;
  /**
   * Tabela vinda de uma base: o tipo de cada coluna.
   *
   * Serve para a tela desenhar a célula conforme o que ela é. Uma caixa de
   * seleção vale um sinal de certo ou errado, não a palavra "sim".
   */
  tiposDasColunas?: string[];
  /** Base dentro da página: as páginas dela, para abrir uma a uma. */
  itens?: ItemDeMaterial[];
  filhos: BlocoSimples[];
};

type RichText = { plain_text?: string };

function juntar(rt: unknown): string {
  if (!Array.isArray(rt)) return '';
  return (rt as RichText[]).map((t) => t.plain_text ?? '').join('');
}

const COM_TEXTO = new Set([
  'paragraph',
  'heading_1',
  'heading_2',
  'heading_3',
  'bulleted_list_item',
  'numbered_list_item',
  'to_do',
  'quote',
  'callout',
  'toggle',
  'code',
]);

/**
 * Como tratar uma base que mora dentro da página.
 *
 * `comoTabela` liga a leitura das linhas: a base vira uma tabela comum, com as
 * mesmas colunas que tem no Notion. Fica desligado por padrão porque na maior
 * parte das páginas o que aparece é visualização vinculada, que a API não lê,
 * ou lista de materiais, que quem chama desenha do seu jeito.
 */
export type OpcoesDeLeitura = { basesComoTabela?: boolean };

export async function lerBlocos(
  pageId: string,
  profundidade = 2,
  opcoes: OpcoesDeLeitura = {},
): Promise<BlocoSimples[]> {
  const brutos = await getBlockChildren(pageId);
  return Promise.all(brutos.map((b) => converter(b, profundidade, opcoes)));
}

/**
 * As colunas de uma base, na ordem em que se lê: o nome primeiro, depois o que
 * é texto, por último o que é caixa de seleção.
 *
 * A API devolve as propriedades sem ordem nenhuma, e a ordem da tela do Notion
 * não vem junto. Esta é a ordem que um cardápio quer: o que é a tutoria, o que
 * se trabalha nela e com quem ela acontece.
 */
const PESO: Record<string, number> = { title: 0, rich_text: 1, select: 2, multi_select: 2, number: 3, checkbox: 4 };

function valor(pagina: NotionPage, nome: string, tipo: string): string {
  const prop = pagina.properties?.[nome] as Record<string, unknown> | undefined;
  if (!prop) return '';
  if (tipo === 'title' || tipo === 'rich_text') return juntar(prop[tipo]);
  // "sim" e "não" por extenso: é o que o leitor de tela anuncia e o que vai
  // para quem copia a tabela. A tela troca por um sinal.
  if (tipo === 'checkbox') return prop.checkbox ? 'sim' : 'não';
  if (tipo === 'select') return ((prop.select as { name?: string } | null)?.name ?? '').trim();
  if (tipo === 'multi_select') return ((prop.multi_select as { name: string }[]) ?? []).map((o) => o.name).join(', ');
  if (tipo === 'number') return prop.number === null || prop.number === undefined ? '' : String(prop.number);
  return '';
}

/**
 * Uma base de dentro da página, lida como tabela.
 *
 * Devolve `null` quando a API não entrega as linhas, que é o caso das
 * visualizações vinculadas: aí o bloco segue como era, sem linha nenhuma, em
 * vez de virar uma tabela vazia na tela.
 */
async function comoTabela(bloco: BlocoSimples): Promise<BlocoSimples | null> {
  const [base, linhas] = await Promise.all([
    getDatabase(bloco.id).catch(() => null),
    queryDatabase(bloco.id, { limite: 100 }).catch(() => []),
  ]);
  if (!base || linhas.length === 0) return null;

  const colunas = Object.values(base.properties)
    .filter((c) => c.type in PESO)
    // Coluna vazia em todas as linhas não vira coluna: ocupa largura e não diz
    // nada. Caixa de seleção nunca é vazia: "não" também é resposta.
    .filter((c) => c.type === 'checkbox' || linhas.some((l) => valor(l, c.name, c.type) !== ''))
    .sort((a, b) => PESO[a.type] - PESO[b.type]);
  if (colunas.length === 0) return null;

  const cabecalho: BlocoSimples = {
    id: `${bloco.id}-cabecalho`,
    tipo: 'table_row',
    texto: '',
    celulas: colunas.map((c) => c.name),
    filhos: [],
  };

  return {
    ...bloco,
    tipo: 'table',
    cabecalho: true,
    tiposDasColunas: colunas.map((c) => c.type),
    filhos: [
      cabecalho,
      ...linhas.map((l) => ({
        id: l.id,
        tipo: 'table_row',
        texto: '',
        celulas: colunas.map((c) => valor(l, c.name, c.type)),
        filhos: [],
      })),
    ],
  };
}

async function converter(
  bloco: NotionBlock,
  profundidade: number,
  opcoes: OpcoesDeLeitura = {},
): Promise<BlocoSimples> {
  const conteudo = bloco[bloco.type] as Record<string, unknown> | undefined;

  const simples: BlocoSimples = {
    id: bloco.id,
    tipo: bloco.type,
    texto: COM_TEXTO.has(bloco.type) ? juntar(conteudo?.rich_text) : '',
    filhos: [],
  };

  if (bloco.type === 'to_do') simples.marcado = Boolean(conteudo?.checked);

  if (bloco.type === 'image' || bloco.type === 'file' || bloco.type === 'pdf' || bloco.type === 'video') {
    const arquivo = conteudo as { type?: string; file?: { url: string }; external?: { url: string }; caption?: unknown };
    simples.url = arquivo?.file?.url ?? arquivo?.external?.url;
    simples.legenda = juntar(arquivo?.caption);
  }

  if (bloco.type === 'table_row') {
    simples.celulas = ((conteudo?.cells as unknown[]) ?? []).map(juntar);
  }
  if (bloco.type === 'table') simples.cabecalho = Boolean(conteudo?.has_column_header);

  // Página dentro da página (a pré-sessão de uma tutoria, por exemplo): só o
  // nome. O conteúdo dela é lido quando alguém abre, como no Notion.
  if (bloco.type === 'child_page' || bloco.type === 'child_database') {
    simples.texto = String(conteudo?.title ?? '').trim();
  }

  if (bloco.type === 'child_database' && opcoes.basesComoTabela) {
    const tabela = await comoTabela(simples);
    if (tabela) return tabela;
  }

  if (bloco.type === 'bookmark' || bloco.type === 'embed' || bloco.type === 'link_preview') {
    simples.url = conteudo?.url as string | undefined;
  }

  // `child_database` aqui é quase sempre uma visualização vinculada; a API não
  // devolve as linhas dela. As bases de verdade são lidas pelo resolver.
  // As linhas de uma tabela vêm sempre, mesmo no limite de profundidade: sem elas a tabela some.
  if (
    bloco.has_children &&
    (profundidade > 0 || bloco.type === 'table') &&
    bloco.type !== 'child_database' &&
    bloco.type !== 'child_page'
  ) {
    const filhos = await getBlockChildren(bloco.id).catch(() => []);
    simples.filhos = await Promise.all(
      filhos.map((f) => converter(f, Math.max(profundidade - 1, 0), opcoes)),
    );
  }

  return simples;
}
