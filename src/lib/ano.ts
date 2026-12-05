/**
 * O ano de uma data do Notion ("2026-11-01"), ou `null` sem data.
 */
export function anoDa(iso: string | null | undefined): number | null {
  const ano = Number(iso?.slice(0, 4));
  return ano || null;
}

/**
 * Se um período cai dentro do ano.
 *
 * Um projeto de outubro de 2026 a março de 2027 aparece nos dois anos: ele
 * aconteceu nos dois, e sumir com ele num deles contaria a história errada.
 *
 * Período sem nenhuma ponta cai em todos os anos, de propósito. Esconder o que
 * ninguém datou ainda seria apagar trabalho de verdade da tela só porque falta
 * preencher um campo no controle.
 */
export function noAno(ano: number, inicio: string | null, fim: string | null): boolean {
  const de = anoDa(inicio);
  const ate = anoDa(fim);
  if (!de && !ate) return true;
  return (de ?? ate!) <= ano && ano <= (ate ?? de!);
}
