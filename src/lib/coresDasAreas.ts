/**
 * As cores das áreas do negócio.
 *
 * Mora fora dos componentes porque o mapa é cliente (os detalhes abrem no
 * toque) e o cartão de projeto é servidor: os dois precisam da mesma conta,
 * e uma função de módulo cliente não atravessa para o servidor.
 */

/**
 * As seis cores da marca, do claro ao escuro.
 *
 * A ordem importa: embaralhadas, as escuras viram blocos soltos no meio das
 * claras e a linha parece acidental. Em degradê, lê-se como uma escolha.
 */
export const TINTAS = [6, 1, 2, 3, 4, 5] as const;

const semAcento = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase();

/** "Comercial e vendas" e "Comercial · Produto" começam igual: é por aí que casam. */
export const primeiraPalavra = (t: string) => semAcento(t).split(/[\s·,/+&]+/)[0] ?? '';

/**
 * A tinta de uma área, pela posição dela no mapa.
 *
 * Serve para o cartão de um projeto usar a mesma cor da área a que ele
 * pertence: a mentorada olha o mapa, olha os projetos e reconhece de onde
 * cada um saiu sem ler duas vezes. `null` quando a área não está no mapa.
 */
export function tintaDaArea(areas: { nome: string }[], nome: string): string | null {
  if (!nome.trim()) return null;
  const alvo = primeiraPalavra(nome);
  const i = areas.findIndex((a) => primeiraPalavra(a.nome) === alvo);
  return i === -1 ? null : `etiqueta-${TINTAS[i % TINTAS.length]}`;
}

/**
 * O nome da área como está escrito no mapa.
 *
 * A fórmula do controle devolve a versão curta ("Comercial"); o mapa tem a
 * versão por extenso ("Comercial e vendas"). É a do mapa que a mentorada
 * conhece. Sem par no mapa, fica o que veio.
 */
export function nomeCompletoDaArea(areas: { nome: string }[], nome: string): string {
  const alvo = primeiraPalavra(nome);
  return areas.find((a) => primeiraPalavra(a.nome) === alvo)?.nome ?? nome.trim();
}
