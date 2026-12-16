import 'server-only';
import { cache } from 'react';
import { getPage } from './client';
import { normalizarId } from './carteira';
import { titulo } from './props';
import { produtoDaCliente as pelaPalavra, type Produto } from '@/lib/produto';

/**
 * Em que produto a cliente está, perguntando primeiro ao controle.
 *
 * A fonte certa é a relação "Produto" da linha dela, que aponta para "Produtos
 * La Fortuna" e traz a edição comprada ("My Partner 2025", "Pronta 2026/2027").
 * Enquanto ninguém tiver ligado a cliente ao produto dela, responde o campo
 * "Mentoria", que é onde a equipe vem escrevendo isso desde sempre.
 *
 * O nome da edição não importa para a régua: o que decide é a palavra, "my
 * partner" ou "pronta", em qualquer ano e em qualquer versão.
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

  const pagina = await getPage(normalizarId(id)).catch(() => null);
  return pagina ? titulo(pagina) : '';
}
