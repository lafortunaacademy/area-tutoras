'use client';

import { useState } from 'react';
import { ChevronRight, ListChecks } from 'lucide-react';
import { EtiquetaNotion } from '@/components/EtiquetaNotion';
import { Tarefas } from '@/components/area-mentorada/Tarefas';
import { tintaDaArea } from '@/lib/coresDasAreas';

export type TarefaNaTela = {
  id: string;
  tarefa: string;
  prazo: string;
  observacoes: string;
  feita: boolean;
};

export type ProjetoComTarefas = {
  id: string;
  nome: string;
  status: string;
  corStatus: string;
  area: string;
  /** "01/11 a 20/12", ou vazio quando ninguém marcou o período. */
  periodo: string;
  tarefas: TarefaNaTela[];
};

/** A etiqueta da área sai na mesma cor que ela tem no mapa. */
function EtiquetaDaArea({ area, areas }: { area: string; areas: { nome: string }[] }) {
  const tinta = tintaDaArea(areas, area);
  if (!tinta) return <span className="text-[11.5px] whitespace-nowrap text-texto-suave">{area}</span>;
  return (
    <span
      className="inline-block rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium whitespace-nowrap"
      style={{
        background: `var(--${tinta})`,
        color: `var(--${tinta}-texto)`,
        borderColor: 'color-mix(in oklab, var(--texto) 10%, transparent)',
      }}
    >
      {area}
    </span>
  );
}

/**
 * Os projetos da cliente na área da tutora, cada um abrindo as tarefas dele.
 *
 * Fechados por padrão: a tutora chega aqui para saber em que a cliente está
 * trabalhando, e quinze listas abertas de uma vez respondem outra pergunta.
 * As tarefas vêm todas com a página, então abrir não espera por nada.
 *
 * Só de ler: tarefa é da cliente, e quem marca o que está feito é ela.
 */
export function ProjetosDaCliente({
  mentoradaId,
  projetos,
  soltas,
  areas = [],
}: {
  mentoradaId: string;
  projetos: ProjetoComTarefas[];
  /** O que não pertence a projeto nenhum. Não some: fica num grupo no fim. */
  soltas: TarefaNaTela[];
  areas?: { nome: string }[];
}) {
  const [aberto, setAberto] = useState<string | null>(null);

  if (projetos.length === 0 && soltas.length === 0) {
    return <p className="py-6 text-center text-sm text-texto-suave">Nenhum projeto por aqui ainda.</p>;
  }

  const linha = (
    id: string,
    titulo: React.ReactNode,
    direita: React.ReactNode,
    tarefas: TarefaNaTela[],
  ) => {
    const estaAberto = aberto === id;
    const feitas = tarefas.filter((t) => t.feita).length;
    return (
      <li key={id} className="overflow-hidden rounded-xl border border-borda bg-superficie">
        <button
          type="button"
          onClick={() => setAberto((atual) => (atual === id ? null : id))}
          aria-expanded={estaAberto}
          className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-superficie-2"
        >
          <ChevronRight
            aria-hidden
            size={15}
            className={`shrink-0 text-texto-suave transition-transform ${estaAberto ? 'rotate-90' : ''}`}
          />
          <span className="min-w-0 flex-1">{titulo}</span>
          <span className="flex shrink-0 items-center gap-3">
            {direita}
            <span className="inline-flex items-center gap-1.5 text-xs whitespace-nowrap text-texto-suave">
              <ListChecks aria-hidden size={13} />
              {tarefas.length === 0 ? 'sem tarefa' : `${feitas} de ${tarefas.length}`}
            </span>
          </span>
        </button>

        {estaAberto ? (
          <div className="border-t border-borda px-4 py-3">
            {tarefas.length === 0 ? (
              <p className="py-2 text-sm text-texto-suave">Nenhuma tarefa neste projeto.</p>
            ) : (
              <Tarefas mentoradaId={mentoradaId} tarefas={tarefas} somenteLeitura semBotaoAdicionar />
            )}
          </div>
        ) : null}
      </li>
    );
  };

  return (
    <ul className="space-y-2">
      {projetos.map((p) =>
        linha(
          p.id,
          <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="text-sm font-medium">{p.nome}</span>
            {p.periodo ? <span className="text-xs text-texto-suave">{p.periodo}</span> : null}
          </span>,
          <span className="flex items-center gap-2">
            {p.area ? <EtiquetaDaArea area={p.area} areas={areas} /> : null}
            {p.status ? <EtiquetaNotion texto={p.status} cor={p.corStatus} /> : null}
          </span>,
          p.tarefas,
        ),
      )}

      {soltas.length > 0
        ? linha('sem-projeto', <span className="text-sm font-medium text-texto-suave">Sem projeto</span>, null, soltas)
        : null}
    </ul>
  );
}
