import Link from 'next/link';
import { Plus } from 'lucide-react';
import { exigirSessao } from '@/lib/session';
import { exigirMentorada } from '@/lib/notion/guard';
import { briefings, handsoffs, mapaDaCliente, planejamento } from '@/lib/notion/mentorada';
import { AvisoNotion } from '@/components/AvisoNotion';
import { Etiqueta } from '@/components/Etiqueta';
import { ObjetivosPorAno } from '@/components/TabelaObjetivos';
import { MapaDaCliente } from '@/components/MapaDaCliente';
import { TabelaNotion } from '@/components/TabelaNotion';
import { pilaresDaMentorada } from '@/lib/notion/pilares';
import { projetosDaMentorada } from '@/lib/notion/projetos';
import { tarefasDaMentorada } from '@/lib/notion/tarefas';
import { mapaDoNegocio } from '@/lib/notion/mapaDoNegocio';
import { normalizarId } from '@/lib/notion/carteira';
import { periodo, tutorasDoProjeto } from '@/app/mentoradas/[mentoradaId]/secoes';
import { nomesDasTutoras } from '@/lib/notion/tutora';
import { TUTORIA_REALIZADA } from '@/lib/notion/config';
import { ProjetosDaCliente } from '@/components/painel/ProjetosDaCliente';
import { PilaresDeTutoria } from '@/components/area-mentorada/PilaresDeTutoria';
import { sessoesDosPilares, sessoesPorCiclo } from '@/lib/notion/sessoesDaMentorada';
import { ordenarCiclos } from '@/lib/notion/config';
import { SeletorDeAno } from '@/components/area-mentorada/SeletorDeAno';
import { ListaDeSessoes } from '@/components/area-mentorada/ListaDeSessoes';
import { daArea, trechosDaTutora } from '@/lib/tutorias/acesso';

export const dynamic = 'force-dynamic';

export default async function MentoradaPage({
  params,
  searchParams,
}: {
  params: Promise<{ mentoradaId: string }>;
  searchParams: Promise<{ ano?: string }>;
}) {
  const sessao = await exigirSessao();
  const { mentoradaId } = await params;
  const { ano: anoPedido } = await searchParams;
  // Vazio quer dizer "não é tutora": aí os briefings vêm todos.
  const tutoraId = sessao.tutora.notion_tutora_page_id || null;

  // 404 se a mentorada não estiver na carteira desta tutora.
  const mentorada = await exigirMentorada(mentoradaId);

  // Só as listagens são carregadas aqui — o conteúdo de cada item fica para
  // quando a tutora expandir aquele item.
  const [mapa, plano, brief, hands, tutorias, projetos, tarefas, areasDoMapa, nomes] = await Promise.all([
    mapaDaCliente(mentorada).catch(() => []),
    planejamento(mentorada).catch((e) => e as Error),
    briefings(mentorada, tutoraId).catch(() => []),
    handsoffs(mentorada, tutoraId).catch(() => []),
    // Só as tutorias da área desta tutora (o administrativo vê todas).
    Promise.all([pilaresDaMentorada(mentorada), trechosDaTutora()])
      .then(([pilares, trechos]) =>
        pilares
          ?.map((p) => ({ ...p, tutorias: p.tutorias.filter((t) => daArea(t.titulo, trechos)) }))
          .filter((p) => p.tutorias.length) ?? null,
      )
      .catch(() => null),
    projetosDaMentorada(mentorada.id).catch(() => []),
    tarefasDaMentorada(mentorada.id).catch(() => null),
    // Só para a etiqueta da área sair na cor que ela tem no mapa.
    mapaDoNegocio(mentorada.id).catch(() => []),
    // Só para a foto e o nome de quem está no projeto.
    nomesDasTutoras().catch(() => new Map<string, string>()),
  ]);

  // Ciclo mostrado nas tabelas de sessões de cada pilar.
  const dasSessoes = await sessoesPorCiclo(mentorada).catch(() => null);
  // Só os ciclos marcados no Notion nas sessões dela viram botão.
  const todos = ordenarCiclos(dasSessoes?.ciclos ?? []);
  const ciclo = anoPedido && todos.includes(anoPedido) ? anoPedido : (todos[0] ?? '');

  // Os projetos da cliente com as tarefas de cada um. Projeto sem tarefa
  // continua na lista: sumir com ele esconderia o que falta preencher.
  const mesmoId = (a: string | null, b: string) => normalizarId(a ?? '') === normalizarId(b);
  const todasAsTarefas = tarefas ?? [];
  const paraTela = (t: (typeof todasAsTarefas)[number]) => ({
    id: t.id,
    tarefa: t.tarefa,
    prazo: t.prazo ? t.prazo.slice(0, 10).split('-').reverse().join('/') : '',
    observacoes: t.observacoes,
    feita: t.feita,
  });
  const projetosComTarefas = projetos.map((p) => ({
    id: p.id,
    nome: p.nome,
    area: p.area,
    status: p.status,
    corStatus: p.corStatus,
    periodo: p.inicio ? periodo(p.inicio, p.fim, true) : '',
    tutoras: tutorasDoProjeto(nomes, p.tutoraIds),
    realizadas: (dasSessoes?.sessoes ?? []).filter(
      (s) => mesmoId(s.projetoId ?? null, p.id) && s.status === TUTORIA_REALIZADA,
    ).length,
    planejadas: p.planejadas,
    tarefas: todasAsTarefas.filter((t) => mesmoId(t.projetoId, p.id)).map(paraTela),
  }));
  const tarefasSoltas = todasAsTarefas
    .filter((t) => !projetos.some((p) => mesmoId(t.projetoId, p.id)))
    .map(paraTela);

  // Só as tutorias, da mais antiga para a mais nova: o que é com a Fernanda
  // (check-in, planejamento, call SOS) não é trabalho da tutora.
  const ehTutoria = (s: { tipo: string; tutoras: string[] }) =>
    s.tipo ? s.tipo.toLowerCase().startsWith('tutoria') : s.tutoras.some((t) => !t.toLowerCase().includes('fernanda'));

  const quando = (s: { dataRealizada: string | null; dataPrevista: string | null }) =>
    s.dataRealizada ?? s.dataPrevista ?? '';

  /**
   * A ordem da lista é a ordem do trabalho da tutora.
   *
   * Em cima o que ainda vai acontecer, da próxima para a mais distante, porque
   * é disso que ela precisa hoje. Logo abaixo o que ainda não tem data: está
   * pendente do mesmo jeito, e no fim da lista ninguém marcava. Embaixo de
   * tudo o que já foi realizado, da mais recente para a mais antiga, que é
   * histórico e se consulta de vez em quando.
   */
  const ordem = (s: { status: string; dataRealizada: string | null; dataPrevista: string | null }) => {
    if (s.status === TUTORIA_REALIZADA) return 2;
    return s.dataPrevista ? 0 : 1;
  };

  const tutoriasDoCiclo = (dasSessoes?.sessoes ?? [])
    .filter((s) => s.ciclo === ciclo && ehTutoria(s))
    .sort((a, b) => {
      const grupo = ordem(a) - ordem(b);
      if (grupo !== 0) return grupo;
      // Realizadas: da mais recente para trás. O resto: da mais próxima em diante.
      return ordem(a) === 2 ? quando(b).localeCompare(quando(a)) : quando(a).localeCompare(quando(b));
    });

  const sessoesPorPilar = tutorias
    ? await sessoesDosPilares(
        mentorada,
        tutorias.map((p) => ({ id: p.id, tutorias: p.tutorias.map((t) => ({ nome: t.titulo })) })),
        ciclo,
      ).catch(() => null)
    : null;

  return (
    <div>
      <div className="mb-10 border-b border-borda pb-6">
        <div className="min-w-0">
          <h1 className="display text-2xl leading-tight">{mentorada.nome}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {mentorada.mentoria ? <Etiqueta texto={mentorada.mentoria} /> : null}
          </div>
        </div>
      </div>

      <Secao titulo="Mapa da cliente" ancora="mapa">
        {mapa.length === 0 ? (
          <Vazio>Nenhum mapa preenchido ainda.</Vazio>
        ) : (
          <div className="space-y-4">
            {mapa.map((item) => (
              <MapaDaCliente key={item.id} item={item} nome={mentorada.nome} foto={mentorada.foto} />
            ))}
          </div>
        )}
      </Secao>

      <Secao titulo="Planejamento estratégico" ancora="planejamento">
        {plano instanceof Error ? (
          <AvisoNotion erro={plano} detalhar={sessao.real.is_admin} />
        ) : plano === null ? (
          <Vazio>
            {mentorada.areaDaClienteIds.length === 0
              ? 'Esta mentorada ainda não tem área individual vinculada, e os objetivos se ligam a ela por ali. É o mesmo motivo da foto e da mentoria não aparecerem.'
              : 'Não consigo separar os objetivos por mentorada: mostrar sem esse recorte traria os objetivos de todas.'}
          </Vazio>
        ) : (
          <ObjetivosPorAno objetivos={plano} />
        )}
      </Secao>

      <Secao titulo="Projetos da cliente" ancora="projetos">
        {tarefas === null ? (
          <Vazio>Não consigo carregar as tarefas agora, então os projetos viriam sem elas.</Vazio>
        ) : (
          <ProjetosDaCliente
            mentoradaId={mentorada.id}
            projetos={projetosComTarefas}
            soltas={tarefasSoltas}
            areas={Array.isArray(areasDoMapa) ? areasDoMapa : []}
            // No "ver como" nada é gravado em nome da tutora.
            podeAdicionar={!sessao.verComo}
          />
        )}
      </Secao>

      {/* Lado a lado, e do mesmo tamanho: são as duas leituras da mesma
          conversa, e empilhadas obrigavam a rolar para comparar. A grade
          estica as duas pela mais alta, então um hands-off novo cresce a
          coluna dos briefings junto, mesmo sem briefing novo. */}
      <div className="grid gap-x-6 xl:mb-10 xl:grid-cols-2 xl:grid-rows-[auto_1fr_auto]">
        <Secao titulo="Briefings" ancora="briefings" emColuna>
          <TabelaNotion
            mentoradaId={mentorada.id}
            vazio="Nenhum briefing para esta mentorada."
            altura="h-full"
            estreita
            colunas={[
              { nome: 'Data', largura: 'w-28' },
              { nome: 'Briefing' },
              { nome: 'Para a tutora', largura: 'w-44' },
            ]}
            linhas={brief.map((b) => ({
              id: b.id,
              titulo: b.titulo,
              celulas: [b.data, b.titulo, { id: b.tutoraId, nome: b.tutora }],
            }))}
          />
        </Secao>

        <Secao
          titulo="Hands-off"
          ancora="hands-off"
          emColuna
          rodape={
            sessao.verComo ? (
              <span className="text-xs text-texto-suave">preview, só leitura</span>
            ) : (
              <Link
                href={`/painel/${mentorada.id}/hands-off/novo`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-marca px-3 py-1.5 text-xs font-medium text-marca-contraste transition hover:opacity-90"
              >
                <Plus aria-hidden size={14} />
                Novo hands-off
              </Link>
            )
          }
        >
          <TabelaNotion
            mentoradaId={mentorada.id}
            vazio="Nenhuma sessão registrada ainda."
            altura="h-full"
            estreita
            colunas={[
              { nome: 'Hands-off' },
              { nome: 'Feito pela tutora', largura: 'w-44' },
              { nome: 'Data da sessão', largura: 'w-28' },
            ]}
            linhas={hands.map((h) => ({
              id: h.id,
              titulo: h.titulo,
              celulas: [h.titulo, { id: h.tutoraId, nome: h.tutora }, h.dataSessao],
              editarHref:
                h.minha && !sessao.verComo
                  ? `/painel/${mentorada.id}/hands-off/${h.id}/editar`
                  : undefined,
            }))}
          />
        </Secao>
      </div>

      {/* As tutorias do ciclo, abertas: é dentro delas que a tutora registra o
          que fez, anexa o material e lê a pré-sessão respondida. Antes esta
          página só mostrava os pilares do modelo antigo, e quem está no modelo
          novo via um "nada por aqui" que não era verdade. As sessões com a
          Fernanda ficam de fora: não são trabalho da tutora. */}
      <Secao
        titulo="Sessões e tutorias"
        ancora="sessoes"
        acao={
          <SeletorDeAno anos={todos} selecionado={ciclo} caminho={`/painel/${mentorada.id}`} mesmoComUm />
        }
      >
        {dasSessoes === null ? (
          <Vazio>Não foi possível carregar as sessões agora.</Vazio>
        ) : tutoriasDoCiclo.length === 0 ? (
          <Vazio>Nenhuma tutoria neste ciclo.</Vazio>
        ) : (
          <ListaDeSessoes key={ciclo} mentoradaId={mentorada.id} sessoes={tutoriasDoCiclo} />
        )}
      </Secao>

      {/* O modelo antigo, em que as entregas ficavam em pilares fora da sessão.
          Some para quem já está no novo, em vez de mostrar um bloco vazio. */}
      {tutorias && tutorias.length > 0 ? (
        <Secao titulo="Tutorias" ancora="tutorias">
          <PilaresDeTutoria key={ciclo} pilares={tutorias} mentoradaId={mentorada.id} admin={false} sessoes={sessoesPorPilar} />
        </Secao>
      ) : null}
    </div>
  );
}

function Secao({
  titulo,
  ancora,
  acao,
  children,
  rodape,
  emColuna = false,
}: {
  titulo: string;
  /** id da seção, para o menu lateral levar até ela. */
  ancora?: string;
  acao?: React.ReactNode;
  children: React.ReactNode;
  /**
   * O que vai embaixo do conteúdo. Lado a lado, um botão no cabeçalho de uma
   * das colunas empurra o título dela para baixo e as duas deixam de começar
   * na mesma linha.
   */
  rodape?: React.ReactNode;
  /**
   * Lado a lado com outra seção. Aí ela não leva a margem de baixo (quem põe
   * as duas na grade cuida disso) e estica para a altura da grade, para as
   * duas colunas terminarem juntas por mais que uma cresça.
   */
  emColuna?: boolean;
}) {
  return (
    <section
      id={ancora}
      className={
        emColuna
          ? 'mb-10 scroll-mt-24 xl:mb-0 xl:row-span-3 xl:grid xl:grid-rows-subgrid'
          : 'mb-10 scroll-mt-24'
      }
    >
      <div className="mb-3 flex items-center justify-between gap-4">
        <h2 className="rotulo text-[12px] text-texto-suave">{titulo}</h2>
        {acao}
      </div>
      {emColuna ? <div className="flex min-h-0 flex-col">{children}</div> : children}
      {/* Na coluna o rodapé existe mesmo vazio: é ele que reserva, nas duas,
          a altura do botão, e assim os dois quadros ficam do mesmo tamanho. */}
      {emColuna || rodape ? <div className="mt-3 flex justify-end">{rodape}</div> : null}
    </section>
  );
}

function Vazio({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-xl border border-dashed border-borda px-4 py-6 text-center text-sm text-texto-suave">
      {children}
    </p>
  );
}
