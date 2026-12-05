import { Suspense } from 'react';
import { Flag, ListChecks, Map as MapaIcone, Target } from 'lucide-react';
import { exigirAcessoAMentorada } from '@/lib/session';
import { exigirMentoradaDoModeloNovo } from '@/lib/notion/guard';
import { mapaDoNegocio, projetosPorArea } from '@/lib/notion/mapaDoNegocio';
import { projetosDaMentorada } from '@/lib/notion/projetos';
import { sessoesPorCiclo } from '@/lib/notion/sessoesDaMentorada';
import { nomesDasTutoras } from '@/lib/notion/tutora';
import { normalizarId } from '@/lib/notion/carteira';
import { TUTORIA_REALIZADA } from '@/lib/notion/config';
import { Bloco } from '@/components/area-mentorada/Bloco';
import { MapaDoNegocio } from '@/components/area-mentorada/MapaDoNegocio';
import { Projetos } from '@/components/area-mentorada/Projetos';
import { AvisoNotion } from '@/components/AvisoNotion';
import {
  Carregando,
  SecaoDashboard,
  SecaoPlanejamento,
  SecaoTarefas,
  ciclos,
  cicloEscolhido,
  tutorasDoProjeto,
} from '../secoes';
import { SeletorDeAno } from '@/components/area-mentorada/SeletorDeAno';
import { noAno } from '@/lib/ano';

export const dynamic = 'force-dynamic';

/**
 * O mapa do negócio, em página própria.
 *
 * Em cima, como está cada área hoje. Embaixo, os projetos que saíram daí:
 * é a leitura que liga o diagnóstico ao que está sendo feito a respeito.
 */
export default async function MapaPage({
  params,
  searchParams,
}: {
  params: Promise<{ mentoradaId: string }>;
  searchParams: Promise<{ ano?: string; ciclo?: string }>;
}) {
  const { mentoradaId } = await params;
  const { ano: anoPedido, ciclo: cicloPedido } = await searchParams;
  const visitante = await exigirAcessoAMentorada(mentoradaId);
  const mentorada = await exigirMentoradaDoModeloNovo(mentoradaId);

  const [areas, projetos, dados, nomes, osCiclos] = await Promise.all([
    mapaDoNegocio(mentorada.id).catch((e) => e as Error),
    projetosDaMentorada(mentorada.id).catch(() => []),
    sessoesPorCiclo(mentorada).catch(() => null),
    nomesDasTutoras().catch(() => new Map<string, string>()),
    ciclos(mentorada),
  ]);

  const ciclo = cicloEscolhido(osCiclos.todos, osCiclos.dela, cicloPedido);
  const ano = osCiclos.ano(ciclo);

  const sessoes = dados?.sessoes ?? [];
  const naTela = (ano ? projetos.filter((p) => noAno(ano, p.inicio, p.fim)) : projetos).map((p) => ({
    id: p.id,
    nome: p.nome,
    area: p.area,
    status: p.status,
    corStatus: p.corStatus,
    tutoras: tutorasDoProjeto(nomes, p.tutoraIds),
    realizadas: sessoes.filter(
      (s) => normalizarId(s.projetoId ?? '') === normalizarId(p.id) && s.status === TUTORIA_REALIZADA,
    ).length,
    planejadas: p.planejadas,
  }));

  return (
    <div className="space-y-4">
      <div>
        <p className="rotulo text-[12px] text-texto-suave">{mentorada.nome}</p>
        <h1 className="display mt-1 text-3xl italic text-marca">Como está o seu negócio hoje</h1>
        <p className="mt-2 max-w-2xl text-sm text-texto-suave">
          Cada área com o status de agora, o que está sendo trabalhado e o que ainda é um gargalo. Toque em
          ver detalhes.
        </p>

        {/* O mesmo botão da tela inicial: a escolha de ano é uma só na área. */}
        <div className="mt-4">
          <SeletorDeAno
            anos={osCiclos.todos}
            selecionado={ciclo}
            caminho={`/mentoradas/${mentorada.id}/mapa`}
            parametro="ciclo"
            rotulo={osCiclos.rotulo}
            mesmoComUm
          />
        </div>
      </div>

      <Bloco icone={MapaIcone} titulo="Mapa da mentorada">
        {areas instanceof Error ? (
          <AvisoNotion erro={areas} detalhar={visitante.admin} />
        ) : (
          <MapaDoNegocio areas={areas} projetos={projetosPorArea(areas, projetos)} />
        )}
      </Bloco>

      {naTela.length > 0 ? (
        <Bloco icone={MapaIcone} titulo="Projetos que saíram do mapa">
          <Projetos projetos={naTela} areas={areas instanceof Error ? [] : areas} />
        </Bloco>
      ) : null}

      {/* Depois do retrato de hoje, o que ela quer construir, o que já
          conquistou e os números do negócio. Tudo olhando para o negócio, que
          é do que esta página trata. */}
      <div id="planejamento" className="scroll-mt-6">
        <Suspense fallback={<Carregando icone={Target} titulo="Planejamento estratégico" altura="h-48" />}>
          <SecaoPlanejamento mentorada={mentorada} detalhar={visitante.admin} ano={ano} />
        </Suspense>
      </div>

      {/* A base inteira das tarefas mora aqui; na tela inicial fica só o que
          falta fazer. */}
      <Suspense fallback={<Carregando icone={ListChecks} titulo="Tarefas da mentoria" altura="h-48" />}>
        <SecaoTarefas mentoradaId={mentorada.id} ano={ano} />
      </Suspense>

      <Suspense fallback={<Carregando icone={Flag} titulo="Marcos & Conquistas" altura="h-48" />}>
        <SecaoDashboard mentoradaId={mentorada.id} anoPedido={anoPedido ?? (ano ? String(ano) : undefined)} />
      </Suspense>
    </div>
  );
}
