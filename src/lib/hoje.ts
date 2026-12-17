/**
 * A data de hoje em São Paulo, no formato 2026-12-17.
 *
 * O servidor pode rodar em UTC, e aí depois das 21h ele já virou o dia: uma
 * sessão marcada para hoje apareceria como atrasada. Por isso a conta é sempre
 * no fuso de Brasília, que é onde as tutorias acontecem.
 */
export function hojeEmSaoPaulo(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
}
