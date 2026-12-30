import { SEM_TIPO, type SessoesPorTipo, type TutoriasPorTutora } from '@/lib/notion/jornada';
import { SEM_TUTORA } from '@/lib/notion/config';

/** `cor` já é um valor de CSS pronto para usar no gráfico. */
export type Fatia = { rotulo: string; total: number; cor: string };

/** Quantas cores fixas existem em globals.css (--serie-1 … --serie-9). */
const CORES_FIXAS = 9;

/**
 * Cor da tutora na posição `i` do ranking.
 *
 * As nove primeiras vêm da paleta da marca, em globals.css. Daí em diante são
 * geradas, e geradas dentro do mesmo mundo: o matiz anda pelo ângulo de ouro,
 * mas dobrado para caber entre a argila e a sálvia, nunca saindo para um azul
 * ou um lilás que não é da casa. A claridade alterna entre clara e média, que
 * é o que separa uma vizinha da outra. Assim não há limite de tutoras.
 */
function corDaPosicao(i: number): string {
  if (i < CORES_FIXAS) return `var(--serie-${i + 1})`;
  const matiz = Math.round(35 + ((i * 137.508) % 110));
  const claridade = i % 2 ? 0.86 : 0.64;
  return `oklch(${claridade} 0.05 ${matiz})`;
}

/**
 * Dá uma cor a cada tutora, olhando as duas roscas de uma vez.
 *
 * A cor segue a tutora, não a posição: o tom de uma tutora em "Realizadas" é o
 * mesmo em "A realizar". A ordem vai de quem tem mais sessões (somando as duas)
 * para quem tem menos, sempre igual — nunca sorteada. "Sem tutora" é cinza e
 * fica por último.
 */
export function montarFatias(
  realizadas: TutoriasPorTutora,
  aRealizar: TutoriasPorTutora,
): { realizadas: Fatia[]; aRealizar: Fatia[] } {
  const somas = new Map<string, number>();
  for (const { tutora, total } of [...realizadas, ...aRealizar]) {
    somas.set(tutora, (somas.get(tutora) ?? 0) + total);
  }

  const ranking = [...somas.entries()]
    .filter(([tutora]) => tutora !== SEM_TUTORA)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([tutora]) => tutora);
  if (somas.has(SEM_TUTORA)) ranking.push(SEM_TUTORA);

  const cores = new Map(
    ranking.map((t, i) => [t, t === SEM_TUTORA ? 'var(--serie-sem)' : corDaPosicao(i)]),
  );
  const ordem = (t: string) => ranking.indexOf(t);

  const montar = (lista: TutoriasPorTutora): Fatia[] =>
    lista
      .map(({ tutora, total }) => ({ rotulo: tutora, total, cor: cores.get(tutora) ?? 'var(--serie-sem)' }))
      .sort((a, b) => ordem(a.rotulo) - ordem(b.rotulo));

  return { realizadas: montar(realizadas), aRealizar: montar(aRealizar) };
}

/**
 * A rosca "A realizar" agrupa por tipo de sessão, não por tutora: é o que
 * interessa ali — quantos check-ins, quantas tutorias ainda vêm.
 *
 * A lista já chega da maior para a menor, então a cor segue essa ordem.
 */
export function fatiasPorTipo(lista: SessoesPorTipo): Fatia[] {
  return lista.map(({ tipo, total }, i) => ({
    rotulo: tipo,
    total,
    cor: tipo === SEM_TIPO ? 'var(--serie-sem)' : corDaPosicao(i),
  }));
}
