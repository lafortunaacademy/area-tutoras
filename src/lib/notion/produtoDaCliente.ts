import 'server-only';
import { cache } from 'react';
import { getDatabase, queryDatabase } from './client';
import { normalizarId } from './carteira';
import { MENTORADA } from './config';
import { titulo } from './props';
import { resolverDatabaseId } from './resolver';
import { guardado, CATALOGO } from './cache';
import { produtoDaCliente as pelaPalavra, type Produto } from '@/lib/produto';

/**
 * Em que produto a cliente está, perguntando primeiro ao controle.
 *
 * A fonte certa é a relação "Produto atual" da linha dela, que aponta para
 * "Produtos La Fortuna" e traz a edição comprada ("My Partner 2025", "Pronta
 * 2026/2027"). Enquanto ninguém tiver ligado a cliente ao produto dela,
 * responde o campo "Mentoria", que é onde a equipe vem escrevendo isso desde
 * sempre — e que não distingue HUB de Advisor nem conhece a Consultoria.
 *
 * O nome da edição não importa para a régua: o que decide é a palavra, "my
 * partner", "advisor", "consultoria" ou "pronta", em qualquer ano.
 */
export const produtoDaMentorada = cache(
  async (mentoria: string, produtoIds: string[]): Promise<Produto> => {
    const doControle = await nomeDoProduto(produtoIds);
    return pelaPalavra(doControle || mentoria);
  },
);

/** O nome do produto ligado à cliente. Vazio quando a relação está vazia. */
async function nomeDoProduto(produtoIds: string[]): Promise<string> {
  // Com mais de um produto ligado, vale o primeiro: a relação é o produto do
  // contrato de agora, e uma cliente que voltou tem a linha nova em cima.
  const id = produtoIds[0];
  if (!id) return '';

  const catalogo = await nomesDosProdutos().catch(() => ({}) as Record<string, string>);
  return catalogo[normalizarId(id)] ?? '';
}

/**
 * O catálogo inteiro de "Produtos La Fortuna", por id.
 *
 * Uma leitura só. Buscar a página do produto por cliente era uma ida ao
 * controle por cliente para pegar sempre o mesmo punhado de nomes — uma dúzia
 * de produtos para dezenas de clientes, e o controle atende umas três idas por
 * segundo. Numa tela que olha a carteira toda, isso sozinho custava mais de
 * dez segundos.
 */
const nomesDosProdutos = guardado(
  'produtos-la-fortuna',
  async (): Promise<Record<string, string>> => {
    const dbId = await idDaBaseDeProdutos();
    if (!dbId) return {};

    const linhas = await queryDatabase(dbId, { limite: 200 });
    const porId: Record<string, string> = {};
    for (const p of linhas) porId[normalizarId(p.id)] = titulo(p);
    return porId;
  },
  CATALOGO,
);

/**
 * Qual base a coluna "Produto atual" aponta. Sai do próprio esquema da lista
 * de clientes, então ninguém precisa guardar mais um id em lugar nenhum.
 */
const idDaBaseDeProdutos = guardado(
  'base-de-produtos',
  async (): Promise<string | null> => {
    const clientes = await resolverDatabaseId('areaClientes');
    const esquema = await getDatabase(clientes);
    const coluna = esquema.properties?.[MENTORADA.produto] as
      | { relation?: { database_id?: string } }
      | undefined;
    return coluna?.relation?.database_id ?? null;
  },
  CATALOGO,
);
