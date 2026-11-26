import { EtiquetaNotion } from '@/components/EtiquetaNotion';
import { emHoras, type BancoDeHoras as Banco } from '@/lib/notion/bancoDeHoras';

/**
 * O banco de horas com a Fernanda.
 *
 * O anel responde a pergunta que a mentorada faz: quanto ainda tenho? As
 * horas usadas e as reservadas aparecem em volta, porque "reservado" não é
 * "gasto" e a diferença muda a decisão de marcar ou não.
 */
export function BancoDeHoras({ banco }: { banco: Banco }) {
  const fatia = (h: number) => (banco.total > 0 ? (h / banco.total) * 100 : 0);
  const usadas = fatia(banco.usadas);
  const agendadas = fatia(banco.agendadas);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-6">
        <div
          aria-hidden
          className="grid size-36 shrink-0 place-items-center rounded-full"
          style={{
            background: `conic-gradient(var(--marca) 0 ${usadas}%, var(--andamento) ${usadas}% ${usadas + agendadas}%, var(--superficie-2) ${usadas + agendadas}% 100%)`,
          }}
        >
          <span className="grid size-28 place-items-center rounded-full bg-superficie text-center">
            <span>
              <span className="display block text-3xl leading-none">{emHoras(banco.livres)}</span>
              <span className="mt-1 block text-[11px] text-texto-suave">livres</span>
            </span>
          </span>
        </div>

        <div className="min-w-56 flex-1">
          <p className="text-sm text-texto-suave">
            São {emHoras(banco.total)} no ano com a Fernanda. O saldo desce pelo tempo que o encontro durou de
            verdade.
          </p>

          <div aria-hidden className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-superficie-2">
            <span className="block h-full bg-marca" style={{ width: `${usadas}%` }} />
            <span className="block h-full bg-andamento" style={{ width: `${agendadas}%` }} />
          </div>

          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[13px]">
            <li className="flex items-center gap-1.5">
              <span aria-hidden className="size-2.5 rounded-full bg-marca" />
              Usadas <b className="tabular-nums">{emHoras(banco.usadas)}</b>
            </li>
            <li className="flex items-center gap-1.5">
              <span aria-hidden className="size-2.5 rounded-full bg-andamento" />
              Reservadas <b className="tabular-nums">{emHoras(banco.agendadas)}</b>
            </li>
            <li className="flex items-center gap-1.5 text-texto-suave">
              <span aria-hidden className="size-2.5 rounded-full border border-borda bg-superficie-2" />
              Livres <b className="tabular-nums">{emHoras(banco.livres)}</b>
            </li>
          </ul>

          {banco.sosUsados > 0 ? (
            <p className="mt-3 text-[13px] text-texto-suave">
              {banco.sosUsados} {banco.sosUsados === 1 ? 'call SOS usada' : 'calls SOS usadas'}. A ligação de 30
              minutos não desconta do banco.
            </p>
          ) : null}
        </div>
      </div>

      {banco.encontros.length > 0 ? (
        <div className="mt-6 overflow-x-auto rounded-xl border border-borda">
          <table className="w-full text-[14px]">
            <thead>
              <tr className="border-b border-borda text-left">
                {['Data', 'Encontro', 'Previsto', 'Realizado', ''].map((c) => (
                  <th
                    key={c}
                    className="px-4 py-2.5 text-[11.5px] font-medium tracking-wide whitespace-nowrap text-texto-suave uppercase"
                  >
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {banco.encontros.map((e) => (
                <tr key={e.id} className="border-b border-borda/60 last:border-0">
                  <td className="px-4 py-2.5 whitespace-nowrap text-texto-suave tabular-nums">
                    {e.data ? e.data.slice(0, 10).split('-').reverse().slice(0, 2).join('/') : 'sem data'}
                  </td>
                  <td className="px-4 py-2.5">
                    <span className="block">{e.nome}</span>
                    {e.ehSos ? (
                      <span className="block text-xs text-texto-suave">não desconta do banco</span>
                    ) : null}
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap tabular-nums">{emHoras(e.previstas)}</td>
                  <td className="px-4 py-2.5 whitespace-nowrap tabular-nums">
                    {e.realizadas !== null ? emHoras(e.realizadas) : <span className="text-texto-suave">·</span>}
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    <EtiquetaNotion
                      texto={e.realizado ? 'Realizado' : 'Agendado'}
                      cor={e.realizado ? 'green' : 'yellow'}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-6 rounded-xl border border-borda px-4 py-6 text-center text-sm text-texto-suave">
          Nenhum encontro com a Fernanda neste ciclo ainda.
        </p>
      )}
    </div>
  );
}
