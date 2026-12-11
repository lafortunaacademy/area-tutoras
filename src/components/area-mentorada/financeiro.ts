import type { GestaoDeResultados } from '@/lib/notion/gestao';

/** Anos que aparecem nos meses ou trimestres, do mais recente ao mais antigo. */
export function anosComMovimento(g: GestaoDeResultados): string[] {
  const anos = new Set([...g.meses.map((m) => m.ano), ...g.trimestres.map((t) => t.ano)].filter(Boolean));
  return [...anos].sort().reverse();
}

/** O ano que abre na tela: o corrente, se já tiver linhas; senão o mais recente. */
export function anoPrincipal(g: GestaoDeResultados, anoAtual: string): string {
  const anos = anosComMovimento(g);
  return anos.includes(anoAtual) ? anoAtual : (anos[0] ?? anoAtual);
}

/**
 * Todos os anos com algum dado (meses, trimestres ou a base de anos).
 *
 * O ano corrente vem primeiro, e os outros em ordem decrescente: é nele que a
 * tela abre, e um botão aceso no meio da fileira custa a ser achado.
 */
export function anosDisponiveis(g: GestaoDeResultados): string[] {
  const atual = String(new Date().getFullYear());
  return [...new Set([...anosComMovimento(g), ...g.anos.map((a) => a.ano)])]
    .filter(Boolean)
    .sort((a, b) => (a === atual ? -1 : b === atual ? 1 : b.localeCompare(a)));
}

/** O ano pedido no endereço (?ano=), se existir; senão o principal. */
export function anoSelecionado(g: GestaoDeResultados, pedido: string | undefined): string {
  return pedido && anosDisponiveis(g).includes(pedido)
    ? pedido
    : anoPrincipal(g, String(new Date().getFullYear()));
}
