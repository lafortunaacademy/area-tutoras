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
  // Uma conta só, não uma barra por tipo. "0 de 1" e "0 de 5" em barras
  // separadas obrigavam a mentorada a somar de cabeça para responder a
  // pergunta que ela faz: quantas eu já tive, de quantas? O que cada uma é
  // vira a linha de baixo, que é detalhe e não a conta.
  const total = banco.cotas.reduce((n, c) => n + c.total, 0);
  const realizados = banco.cotas.reduce((n, c) => n + c.realizados, 0);
  const marcados = banco.cotas.reduce((n, c) => n + c.marcados, 0);

  const composicao = emLista(banco.cotas.filter((c) => c.total > 0).map((c) => `${c.total} ${c.tipo}`));

  return (
    <div>
      <p className="flex items-baseline justify-between gap-3 text-sm">
        <span>{banco.produto === 'ppfd' ? 'Sessões com a Fernanda' : 'Encontros com a Fernanda'}</span>
        <span className="tabular-nums">
          <b>{realizados}</b>
          <span className="text-texto-suave"> de {total}</span>
        </span>
      </p>
      {composicao ? <p className="mt-2 text-[13px] text-texto-suave">{composicao}.</p> : null}
      {marcados > 0 ? (
        <p className="mt-1 text-[12px] text-texto-suave">
          {marcados} {marcados === 1 ? 'marcado' : 'marcados'} e ainda por acontecer
        </p>
      ) : null}
    </div>
  );
}

/** ["1 Planejamento", "5 Check-in"] -> "1 Planejamento e 5 Check-in". */
function emLista(itens: string[]): string {
  if (itens.length === 0) return '';
  if (itens.length === 1) return itens[0];
  return `${itens.slice(0, -1).join(', ')} e ${itens[itens.length - 1]}`;
}

