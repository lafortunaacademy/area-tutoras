import { Flag, ListChecks, Map as MapaIcone, Target } from 'lucide-react';
import { Bloco } from '@/components/area-mentorada/Bloco';
import { ObjetivosPorAno } from '@/components/TabelaObjetivos';
import { LinhaDoTempo } from '@/components/area-mentorada/LinhaDoTempo';
import { Tarefas } from '@/components/area-mentorada/Tarefas';
import { Resultados } from '@/components/area-mentorada/Resultados';
import { SeletorDeAno } from '@/components/area-mentorada/SeletorDeAno';
import { MapaDoNegocio } from '@/components/area-mentorada/MapaDoNegocio';
import { Projetos } from '@/components/area-mentorada/Projetos';
import { projetosPorArea } from '@/lib/notion/mapaDoNegocio';
import { EXEMPLO, MARCOS, OBJETIVOS, RESULTADOS } from '../exemplo';

/**
 * A página do mapa do negócio, com dados de exemplo.
 *
 * Mostra os dois blocos que são desenho puro: as áreas e os projetos que
 * saíram delas. O planejamento estratégico e os Marcos & Conquistas ficam de
 * fora porque leem o controle direto, e aqui não há mentorada de verdade para
 * ler.
 */
// Os projetos da prévia com a descrição que o mapa mostra nos detalhes.
const PROJETOS_DO_EXEMPLO = [
  {
    id: 'p1',
    nome: 'Aumentar vendas',
    area: 'Comercial e vendas',
    descricao: 'Encontro estratégico com a Fernanda + tutorias de funil, follow-up e rotina comercial.',
  },
  {
    id: 'p2',
    nome: 'Diminuir sobrecarga',
    area: 'Processos e ferramentas',
    descricao: 'Mapeamento da rotina da semana e desenho do que sai da mão da empresária.',
  },
  {
    id: 'p3',
    nome: 'Projeto Financeiro Anual',
    area: 'Dinheiro',
    descricao: 'Fechamento mensal, separação das contas e definição do pró-labore.',
  },
];

export default function PreviaDoMapa() {
  return (
    <div className="space-y-4">
      <div>
        <p className="rotulo text-[12px] text-texto-suave">Mentorada Exemplo</p>
        <h1 className="display mt-1 text-3xl italic text-marca">Como está o seu negócio hoje</h1>
        <p className="mt-2 max-w-2xl text-sm text-texto-suave">
          Cada área com o status de agora, o que está sendo trabalhado e o que ainda é um gargalo. Toque em
          ver detalhes.
        </p>
      </div>

      <Bloco icone={MapaIcone} titulo="Mapa da mentorada">
        <MapaDoNegocio areas={EXEMPLO.areas} projetos={projetosPorArea(EXEMPLO.areas, PROJETOS_DO_EXEMPLO)} />
      </Bloco>

      <Bloco icone={MapaIcone} titulo="Projetos que saíram do mapa">
        <Projetos projetos={EXEMPLO.projetos} areas={EXEMPLO.areas} />
      </Bloco>

      <Bloco icone={Target} titulo="Planejamento estratégico">
        <div className="rounded-xl bg-marca-suave/60 p-3 sm:p-4">
          <p className="mb-3 flex items-center gap-2 px-1 text-sm font-medium text-marca">
            <Flag aria-hidden size={14} />
            Objetivos | cenário desejado
          </p>
          <ObjetivosPorAno objetivos={OBJETIVOS} />
        </div>
      </Bloco>

      {/* A base inteira das tarefas: com filtros e com o botão de criar, que o
          resumo da tela inicial não tem. */}
      <Bloco icone={ListChecks} titulo="Tarefas da mentoria">
        <Tarefas
          mentoradaId="exemplo"
          somenteLeitura
          tarefas={EXEMPLO.tarefas.map((t, i) => ({
            id: t.id,
            tarefa: t.tarefa,
            prazo: ['10/11/2026', '18/12/2026', '05/01/2027', '02/11/2026'][i] ?? '',
            observacoes: t.origem,
            feita: t.feita,
          }))}
        />
      </Bloco>

      <Bloco icone={Flag} titulo="Marcos & Conquistas">
        <LinhaDoTempo marcos={MARCOS} />
      </Bloco>

      {/* Com números inventados, para o gráfico poder ser julgado cheio. */}
      <Resultados
        dados={RESULTADOS}
        detalheHref="/previa/mapa"
        // Na prévia a tabela dos meses abre para edição, mas não grava: os
        // meses são inventados e não existem no controle.
        mentoradaId="exemplo"
        seletorDeAno={
          <SeletorDeAno
            anos={['2024', '2025', '2026']}
            selecionado={RESULTADOS.ano}
            caminho="/previa/mapa"
            ancora="faturamento"
            mesmoComUm
          />
        }
      />
    </div>
  );
}
