/**
 * "1,5" vira "1h30". É assim que a mentorada lê o próprio saldo.
 *
 * Mora fora de `notion/bancoDeHoras`, que depende de `server-only`: a rosca
 * do banco de horas é componente de cliente e precisa formatar sozinha, já
 * que função não atravessa a fronteira entre servidor e cliente.
 */
export function emHoras(horas: number): string {
  const inteiras = Math.floor(horas);
  const minutos = Math.round((horas - inteiras) * 60);
  if (!minutos) return `${inteiras}h`;
  return inteiras ? `${inteiras}h${String(minutos).padStart(2, '0')}` : `${minutos} min`;
}
