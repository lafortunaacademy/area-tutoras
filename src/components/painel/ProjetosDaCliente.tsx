'use client';

import { useState } from 'react';
import { ListChecks } from 'lucide-react';
import { Projetos, type ProjetoNaTela } from '@/components/area-mentorada/Projetos';
import { Tarefas } from '@/components/area-mentorada/Tarefas';

export type TarefaNaTela = {
  id: string;
  tarefa: string;
  prazo: string;
  observacoes: string;
  feita: boolean;
};

/** O cartão do projeto, igual ao da área da mentorada, mais as tarefas dele. */
export type ProjetoComTarefas = ProjetoNaTela & { tarefas: TarefaNaTela[] };

/**
 * Os projetos da cliente na área da tutora, nos mesmos cartões que a
 * mentorada vê, com a foto de quem está envolvido e o quanto já andou.
 *
 * Tocar num cartão abre as tarefas daquele projeto logo abaixo da grade. Nada
 * abre sozinho: a tutora chega aqui para saber em que a cliente está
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
  podeAdicionar = false,
}: {
  mentoradaId: string;
  projetos: ProjetoComTarefas[];
  /** O que não pertence a projeto nenhum. Não some: fica num grupo no fim. */
  soltas: TarefaNaTela[];
  areas?: { nome: string }[];
  /** A tutora escreve na base da cliente. Falso no "ver como", que não grava nada. */
  podeAdicionar?: boolean;
}) {
  const [aberto, setAberto] = useState<string | null>(null);
  const [soltasAbertas, setSoltasAbertas] = useState(false);
  // As tarefas criadas agora, por projeto. Entram na lista na hora: buscar
  // tudo de novo no controle custaria segundos para mostrar uma linha.
  const [novas, setNovas] = useState<Record<string, TarefaNaTela[]>>({});

  /** Cria a tarefa já ligada ao projeto aberto. */
  const adicionar = (projetoId: string) => async (nova: { tarefa: string; prazo: string; observacoes: string }) => {
    const resposta = await fetch('/api/tutorias/tarefas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mentorada: mentoradaId, projeto: projetoId, ...nova }),
    });
    if (!resposta.ok) return false;
    const { tarefa } = (await resposta.json()) as { tarefa: TarefaNaTela };
    setNovas((atual) => ({ ...atual, [projetoId]: [...(atual[projetoId] ?? []), tarefa] }));
    return true;
  };

  if (projetos.length === 0 && soltas.length === 0) {
    return <p className="py-6 text-center text-sm text-texto-suave">Nenhum projeto por aqui ainda.</p>;
  }

  const escolhido = projetos.find((p) => p.id === aberto) ?? null;
  const tarefasDoAberto = escolhido ? [...escolhido.tarefas, ...(novas[escolhido.id] ?? [])] : [];

  const escolher = (id: string) => {
    setSoltasAbertas(false);
    setAberto((atual) => (atual === id ? null : id));
  };

  return (
    <div>
      <Projetos
        projetos={projetos}
        areas={areas}
        aoEscolher={escolher}
        escolhido={aberto}
        rodape="periodo"
      />

      {escolhido ? (
        <Painel titulo={escolhido.nome} quantas={tarefasDoAberto.length}>
          {tarefasDoAberto.length === 0 && !podeAdicionar ? (
            <p className="py-2 text-sm text-texto-suave">Nenhuma tarefa neste projeto.</p>
          ) : (
            <Tarefas
              mentoradaId={mentoradaId}
              tarefas={tarefasDoAberto}
              // Marcar como feita é da cliente; a tutora acrescenta o que
              // combinaram na sessão e deixa o feito para quem faz.
              somenteLeitura
              semBotaoAdicionar={!podeAdicionar}
              adicionarEmLinha={podeAdicionar ? adicionar(escolhido.id) : undefined}
            />
          )}
        </Painel>
      ) : null}

      {soltas.length > 0 ? (
        <>
          <button
            type="button"
            onClick={() => {
              setAberto(null);
              setSoltasAbertas((v) => !v);
            }}
            aria-expanded={soltasAbertas}
            className="mt-3 text-sm text-texto-suave underline underline-offset-2 hover:text-texto"
          >
            {soltas.length} {soltas.length === 1 ? 'tarefa fora de projeto' : 'tarefas fora de projeto'}
          </button>
          {soltasAbertas ? (
            <Painel titulo="Sem projeto" quantas={soltas.length}>
              <Tarefas mentoradaId={mentoradaId} tarefas={soltas} somenteLeitura semBotaoAdicionar />
            </Painel>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

/** A gaveta que abre embaixo da grade, com as tarefas do que foi escolhido. */
function Painel({
  titulo,
  quantas,
  children,
}: {
  titulo: string;
  quantas: number;
  children: React.ReactNode;
}) {
  return (
    <div className="mt-3 rounded-xl border border-marca bg-superficie p-4">
      <p className="mb-3 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
        <span className="rotulo text-[12px] text-destaque">{titulo}</span>
        <span className="inline-flex items-center gap-1.5 text-xs text-texto-suave">
          <ListChecks aria-hidden size={13} />
          {quantas === 0 ? 'sem tarefa' : `${quantas} ${quantas === 1 ? 'tarefa' : 'tarefas'}`}
        </span>
      </p>
      {children}
    </div>
  );
}
