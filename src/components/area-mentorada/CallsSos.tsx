/**
 * As calls SOS do ano.
 *
 * Elas não entram no banco de horas: são quatro ligações de meia hora que a
 * cliente aciona quando precisa, contadas uma a uma e não pelo relógio. Por
 * isso o desenho é de vagas, uma bolinha cada, e não de barra: a pergunta aqui
 * é "quantas ainda posso chamar", e quatro bolinhas respondem isso sem ler
 * número nenhum.
 *
 * É combinado da My Partner, nas duas versões. Na Pronta e na Consultoria não
 * existe, e aí o bloco não aparece.
 */
export function CallsSos({ usadas, total }: { usadas: number; total: number }) {
  // Ciclo anterior a 2027: a SOS existia, sem número fechado. Vale o que
  // aconteceu, sem vagas e sem "de quantas".
  if (total <= 0) {
    return (
      <div className="rounded-xl border border-borda bg-superficie-2 p-5">
        <p className="flex items-baseline justify-between gap-3">
          <span className="rotulo text-[12px] text-destaque">Calls SOS</span>
          <span className="text-sm tabular-nums">
            <b>{usadas}</b>
          </span>
        </p>
        <p className="mt-3 text-[13px] text-texto-suave">
          {usadas === 1 ? '1 call usada' : `${usadas} calls usadas`} neste ciclo. A ligação de 30
          minutos é à parte: não ocupa vaga nem desconta do banco de horas.
        </p>
      </div>
    );
  }

  // Usou mais do que o combinado? Mostra o que aconteceu. A tela não é o lugar
  // de esconder uma call que a Fernanda atendeu.
  const vagas = Math.max(total, usadas);
  const restam = Math.max(total - usadas, 0);

  return (
    <div className="rounded-xl border border-borda bg-superficie-2 p-5">
      <p className="flex items-baseline justify-between gap-3">
        <span className="rotulo text-[12px] text-destaque">Calls SOS</span>
        <span className="text-sm tabular-nums">
          <b>{usadas}</b>
          <span className="text-texto-suave"> de {total}</span>
        </span>
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-1.5" aria-hidden>
        {Array.from({ length: vagas }, (_, i) => (
          <span
            key={i}
            className={`size-3 rounded-full ${i < usadas ? 'bg-marca' : 'border border-marca/40'}`}
          />
        ))}
      </div>
      <p className="mt-3 text-[13px] text-texto-suave">
        {restam > 0
          ? `${restam === 1 ? 'Resta 1 call' : `Restam ${restam} calls`} para acionar a Fernanda no ano.`
          : 'Você já usou as calls do ano.'}{' '}
        A ligação de 30 minutos é à parte: não ocupa vaga nem desconta do banco de horas.
      </p>
    </div>
  );
}
