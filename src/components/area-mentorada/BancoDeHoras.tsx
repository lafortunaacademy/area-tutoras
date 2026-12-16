import { EtiquetaNotion } from '@/components/EtiquetaNotion';
import { emHoras, type BancoDeHoras as Banco } from '@/lib/notion/bancoDeHoras';

/**
 * Os encontros com a Fernanda no ciclo.
 *
 * A régua mudou em 2027: antes dela o combinado era por quantidade, como com
 * as tutoras, e de lá em diante é um banco de horas. O quadro segue a regra do
 * ciclo que está aberto, porque uma mentorada que abre o ciclo passado precisa
 * ver o que foi combinado naquele ano, não a conta de hoje.
 */
export function BancoDeHoras({ banco }: { banco: Banco }) {
  return (
    <div>
      {banco.modo === 'horas' ? <PorHoras banco={banco} /> : <PorQuantidade banco={banco} />}

      {banco.sosUsados > 0 ? (
        <p className="mt-3 text-[13px] text-texto-suave">
          {banco.sosUsados} {banco.sosUsados === 1 ? 'call SOS usada' : 'calls SOS usadas'}. A ligação de 30 minutos
          é à parte: não ocupa vaga nem desconta do banco.
        </p>
      ) : null}

      <Encontros banco={banco} />
    </div>
  );
}

/**
 * O banco de horas, de 2027 em diante.
 *
 * O anel responde a pergunta que a mentorada faz: quanto ainda tenho? As horas
 * usadas e as reservadas aparecem em volta, porque "reservado" não é "gasto" e
 * a diferença muda a decisão de marcar ou não.
 */
function PorHoras({ banco }: { banco: Banco }) {
  const fatia = (h: number) => (banco.total > 0 ? (h / banco.total) * 100 : 0);
  const usadas = fatia(banco.usadas);
  const agendadas = fatia(banco.agendadas);

  return (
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
          São {emHoras(banco.total)} no ano com a Fernanda. O saldo desce pelo tempo que o encontro durou de verdade.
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
      </div>
    </div>
  );
}

/**
 * O combinado por quantidade: até 2026 na My Partner, sempre na Pronta Para
 * Fazer Dinheiro.
 *
 * Aqui o relógio não conta, então não há rosca nem saldo de horas. Cada tipo
 * tem a sua barra, com o que já aconteceu em cheio e o que está marcado em tom
 * mais claro: é o mesmo desenho das tutorias, que é como ela já lê o resto da
 * área.
 */
function PorQuantidade({ banco }: { banco: Banco }) {
  return (
    <div>
      <p className="text-sm text-texto-suave">
        {banco.produto === 'ppfd'
          ? 'Aqui o combinado é por quantidade de sessões com a Fernanda, não por horas.'
          : 'Neste ciclo o combinado era por quantidade de encontros, não por horas.'}
      </p>

      <ul className="mt-4 space-y-4">
        {banco.cotas.map((c) => {
          const feitos = c.total > 0 ? Math.min((c.realizados / c.total) * 100, 100) : 0;
          const marcados = c.total > 0 ? Math.min((c.marcados / c.total) * 100, 100 - feitos) : 0;
          return (
            <li key={c.tipo}>
              <p className="flex items-baseline justify-between gap-3 text-sm">
                <span>{c.tipo}</span>
                <span className="tabular-nums">
                  <b>{c.realizados}</b>
                  <span className="text-texto-suave"> de {c.total}</span>
                </span>
              </p>
              <div aria-hidden className="mt-1.5 flex h-2.5 overflow-hidden rounded-full bg-superficie-2">
                <span className="block h-full bg-marca" style={{ width: `${feitos}%` }} />
                <span className="block h-full bg-andamento" style={{ width: `${marcados}%` }} />
              </div>
              {c.marcados > 0 ? (
                <p className="mt-1 text-[12px] text-texto-suave">
                  {c.marcados} {c.marcados === 1 ? 'marcado' : 'marcados'} e ainda por acontecer
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * A lista dos encontros do ciclo.
 *
 * As colunas de horas só aparecem quando o ciclo é de horas: num ciclo antigo
 * elas seriam duas colunas de números que não combinam com nada na tela.
 */
function Encontros({ banco }: { banco: Banco }) {
  const comHoras = banco.modo === 'horas';
  const colunas = comHoras ? ['Data', 'Encontro', 'Previsto', 'Realizado', ''] : ['Data', 'Encontro', ''];

  if (banco.encontros.length === 0) {
    return (
      <p className="mt-6 rounded-xl border border-borda px-4 py-6 text-center text-sm text-texto-suave">
        Nenhum encontro com a Fernanda neste ciclo ainda.
      </p>
    );
  }

  return (
    <div className="mt-6 overflow-x-auto rounded-xl border border-borda">
      <table className="w-full text-[14px]">
        <thead>
          <tr className="border-b border-borda text-left">
            {colunas.map((c) => (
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
                {e.ehSos ? <span className="block text-xs text-texto-suave">à parte do combinado</span> : null}
              </td>
              {comHoras ? (
                <>
                  <td className="px-4 py-2.5 whitespace-nowrap tabular-nums">{emHoras(e.previstas)}</td>
                  <td className="px-4 py-2.5 whitespace-nowrap tabular-nums">
                    {e.realizadas !== null ? emHoras(e.realizadas) : <span className="text-texto-suave">·</span>}
                  </td>
                </>
              ) : null}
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
  );
}
