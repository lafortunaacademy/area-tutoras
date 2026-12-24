/**
 * As regras do nome e da foto que a cliente escreve sobre si mesma.
 *
 * Ficam aqui, e não junto da escrita no controle, porque o formulário roda no
 * navegador: `perfilDaCliente.ts` é `server-only` e não atravessa. O limite
 * precisa ser o mesmo dos dois lados — o campo para de aceitar na mesma letra
 * em que o servidor recusaria.
 */

/** O maior nome que cabe na tela sem quebrar a barra lateral e as listas. */
export const NOME_MAXIMO = 60;

/** O que o navegador pode mandar. Acima disso nem chega a ser lido. */
export const FOTO_MAXIMA_BYTES = 8 * 1024 * 1024;

/** O nome limpo, ou `null` quando não serve. */
export function nomeValido(nome: string): string | null {
  const limpo = nome.trim().replace(/\s+/g, ' ');
  if (limpo.length < 2 || limpo.length > NOME_MAXIMO) return null;
  return limpo;
}
