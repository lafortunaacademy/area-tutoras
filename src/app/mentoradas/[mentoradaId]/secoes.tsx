import {
  CircleDot,
  Flag,
  ListChecks,
  Star,
  Target,
  Video,
  FolderKanban,
} from 'lucide-react';
import type { Mentorada } from '@/lib/notion/carteira';
import { comoSeChama, porQuantidade, soODinheiro, temHub } from '@/lib/produto';
import { produtoDaMentorada } from '@/lib/notion/produtoDaCliente';
import { planejamento } from '@/lib/notion/mentorada';
import { progressoDaMentoria, type TutoriasPorTutora } from '@/lib/notion/jornada';
import { gestaoDeResultados, type GestaoDeResultados } from '@/lib/notion/gestao';
import { tarefasDaMentorada } from '@/lib/notion/tarefas';
import { projetosDaMentorada } from '@/lib/notion/projetos';
import { marcosDaMentorada } from '@/lib/notion/marcos';
import { bancoDeHoras, type BancoDeHoras as Banco } from '@/lib/notion/bancoDeHoras';
import { Projetos } from '@/components/area-mentorada/Projetos';
import { Medidores, RestoDaTelaInicial } from '@/components/area-mentorada/inicio/TelaInicial';
import { apenasODinheiro, mapaDoNegocio } from '@/lib/notion/mapaDoNegocio';
import { assuntoDoEncontro, emHoras, ehDoAdvisor } from '@/lib/notion/bancoDeHoras';
import { nomesDasTutoras } from '@/lib/notion/tutora';
import { normalizarId } from '@/lib/notion/carteira';
import { EtiquetaNotion } from '@/components/EtiquetaNotion';
import { SessoesEmAbas } from '@/components/area-mentorada/SessoesEmAbas';
import { SeletorDeAno } from '@/components/area-mentorada/SeletorDeAno';
import { anosDosCiclos, sessoesPorCiclo } from '@/lib/notion/sessoesDaMentorada';
import { avaliacoesDaMentorada, type Avaliacao } from '@/lib/avaliacoes';
import { AvaliarSessao } from '@/components/area-mentorada/AvaliarSessao';
import { noAno } from '@/lib/ano';
import { ADVISOR, ordenarCiclos, SEM_TUTORA, TUTORIA_REALIZADA } from '@/lib/notion/config';
import { advisorDoHub } from '@/lib/notion/hub';
import { Resultados, type DadosDeResultados } from '@/components/area-mentorada/Resultados';
import { AvisoNotion } from '@/components/AvisoNotion';
import { ObjetivosPorAno } from '@/components/TabelaObjetivos';
import { Bloco } from '@/components/area-mentorada/Bloco';
import { fatiasPorTipo, montarFatias, type Fatia } from '@/components/area-mentorada/fatias';
import { DonutTutoras } from '@/components/area-mentorada/DonutTutoras';
import { ColunaDoProgresso } from '@/components/area-mentorada/ColunaDoProgresso';
import { anoSelecionado, anosDisponiveis } from '@/components/area-mentorada/financeiro';
import { LinhaDoTempo } from '@/components/area-mentorada/LinhaDoTempo';
import { Tarefas } from '@/components/area-mentorada/Tarefas';
import { MESES, TRIMESTRES } from '@/components/area-mentorada/eixos';

/**
 * As seções da área da mentorada, em um lugar só.
 *
 * Elas são montadas em três páginas (início, mapa do negócio e processo de
 * mentoria), e cada uma escolhe quais mostrar. Ficavam dentro da página
 * inicial, o que obrigava a repetir código para reusá-las.
 */

export function Carregando({ icone, titulo, altura }: { icone: typeof CircleDot; titulo: string; altura: string }) {
  return (
    <Bloco icone={icone} titulo={titulo}>
      <div aria-hidden className={`${altura} animate-pulse rounded-xl bg-superficie-2/70`} />
      <span className="sr-only">Carregando…</span>
    </Bloco>
  );
}


/**
 * O medidor dos encontros com a Fernanda, na tela inicial.
 *
 * Ele conta duas coisas diferentes conforme o produto e o ciclo: horas na My
 * Partner de 2027 em diante, quantidade na Pronta Para Fazer Dinheiro e nos
 * ciclos anteriores. Escrever "horas" onde o combinado é por quantidade seria
 * inventar um combinado que a mentorada nunca teve.
 */
function medidorDaFernanda(banco: Banco | null) {
  if (!banco) {
    return { rotulo: 'Com a Fernanda', dentro: '—', usado: 0, legenda: ['—', '—'] as [string, string] };
  }

  if (banco.modo === 'quantidade') {
    const total = banco.cotas.reduce((n, c) => n + c.total, 0);
    const feitos = banco.cotas.reduce((n, c) => n + c.realizados, 0);
    return {
      rotulo: porQuantidade(banco.produto) ? 'Sessões com a Fernanda' : 'Encontros com a Fernanda',
      dentro: `${feitos}/${total}`,
      usado: total > 0 ? (feitos / total) * 100 : 0,
      legenda: [`${feitos} realizados`, `${Math.max(total - feitos, 0)} a realizar`] as [string, string],
    };
  }

  const gastas = banco.usadas + banco.agendadas;
  return {
    rotulo: 'Horas com a Fernanda',
    dentro: `${semH(emHoras(gastas))}/${semH(emHoras(banco.total))}`,
    // A fatia cheia é o que já saiu do banco: usado mais reservado.
    usado: banco.total > 0 ? (gastas / banco.total) * 100 : 0,
    legenda: [`${emHoras(gastas)} ocupadas`, `${emHoras(banco.livres)} livres`] as [string, string],
  };
}

/** "9h" vira "9" dentro do anel, onde o "h" só rouba espaço. */
const semH = (t: string) => t.replace(/h$/, '');

export async function SecaoProgresso({ mentorada }: { mentorada: Mentorada }) {
  const { todos, dela, rotulo } = await ciclos(mentorada);
  const ciclo = cicloEscolhido(todos, dela);
  const [progresso, banco] = await Promise.all([
    progressoDaMentoria(mentorada, ciclo).catch(() => null),
    // O banco de horas era um cartão separado, lá em cima. Virou a parte de
    // baixo da coluna da Fernanda: tudo sobre ela num lugar só, e as partners
    // não perdem as horas, que é o que aquele cartão tinha de próprio.
    bancoDeHoras(mentorada, ciclo).catch(() => null),
  ]);
  const fatias = progresso ? montarFatias(progresso.porTutora.realizadas, progresso.porTutora.aRealizar) : null;

  /**
   * As duas contas do quadro, lado a lado: o que é tutoria e o que é sessão
   * com a Fernanda. A divisão é pelo nome de quem conduziu — ela é a advisor,
   * e o trabalho dela não é tutoria. Vale para todo mundo, partner ou Pronta
   * Para Fazer Dinheiro: lá o combinado é em quantidade, aqui também.
   */
  const daFernanda = (nome: string) => nome.toLowerCase().includes(ADVISOR.toLowerCase());
  const contar = (lista: TutoriasPorTutora, dela: boolean) =>
    lista.filter((t) => daFernanda(t.tutora) === dela).reduce((n, t) => n + t.total, 0);

  /**
   * A rosca de cada coluna mostra do que o ciclo é feito, não só quanto falta:
   * o quanto já está nos dois números acima dela. Nas tutorias isso é por
   * tutora, que é a pergunta que a mentorada faz ("com quem são as minhas?");
   * nas da Fernanda é por tipo, que é como o combinado é escrito ("1
   * planejamento e 5 check-ins").
   */
  const porTutora = (() => {
    const somas = new Map<string, number>();
    for (const { tutora, total } of [...(progresso?.porTutora.realizadas ?? []), ...(progresso?.porTutora.aRealizar ?? [])]) {
      if (daFernanda(tutora)) continue;
      somas.set(tutora, (somas.get(tutora) ?? 0) + total);
    }
    const lista = [...somas].map(([tutora, total]) => ({ tutora, total }));
    return montarFatias(lista, []).realizadas;
  })();

  /**
   * O combinado com a Fernanda. Na Pronta e nos ciclos antigos é por tipo, em
   * sessões. Na partner de 2027 em diante é o banco de horas, e aí a mesma
   * rosca conta hora: o que já foi usado, o que está reservado e o que sobra.
   * "Reservado" não é "gasto", e a diferença muda a decisão de marcar.
   */
  const porHoras = banco?.modo === 'horas';
  // Produto sem HUB não tem tutoria: a coluna delas sai da tela inteira.
  const comTutorias = banco ? temHub(banco.produto) : true;
  const palavra = comoSeChama(banco?.produto ?? 'outro');
  const porTipoDaFernanda: Fatia[] = porHoras
    ? [
        { rotulo: 'Usadas', total: banco!.usadas, cor: 'var(--marca)' },
        { rotulo: 'Reservadas', total: banco!.agendadas, cor: 'var(--andamento)' },
        { rotulo: 'Livres', total: banco!.livres, cor: 'var(--superficie-2)' },
      ].filter((f) => f.total > 0)
    : banco?.cotas.length
      ? fatiasPorTipo(banco.cotas.filter((c) => c.total > 0).map((c) => ({ tipo: c.tipo, total: c.total })))
      : [
          { rotulo: 'Realizadas', total: contar(progresso?.porTutora.realizadas ?? [], true), cor: 'var(--marca)' },
          { rotulo: 'A realizar', total: contar(progresso?.porTutora.aRealizar ?? [], true), cor: 'var(--andamento)' },
        ].filter((f) => f.total > 0);

  return (
    <Bloco
      icone={CircleDot}
      titulo={`Progresso da ${palavra}`}
      descricao={
        comTutorias
          ? 'Quantas tutorias e quantas sessões com a Fernanda já aconteceram neste ciclo, e quantas ainda faltam.'
          : 'Quantas sessões com a Fernanda já aconteceram neste ciclo, e quantas ainda faltam.'
      }
      acao={<span className="text-xs whitespace-nowrap text-texto-suave">{rotulo(ciclo)}</span>}
    >
      {progresso && fatias ? (
        <>
          {/* Uma coluna por quem conduz. No celular elas empilham, e a tabela
              de encontros da Fernanda tem a largura toda para si.

              Sem HUB não há coluna de tutorias: na Advisor e na Consultoria a
              mentoria toda é com a Fernanda, e uma rosca vazia ao lado só
              diria que falta alguma coisa que nunca foi combinada. */}
          <div className={`grid gap-8 ${comTutorias ? 'lg:grid-cols-2' : ''}`}>
            {comTutorias ? (
              <section>
                <ColunaDoProgresso
                  titulo="Tutorias"
                  realizadas={contar(progresso.porTutora.realizadas, false)}
                  aRealizar={contar(progresso.porTutora.aRealizar, false)}
                />
                <div className="mt-6">
                  <DonutTutoras rotulo="Por tutora" fatias={porTutora} />
                </div>
              </section>
            ) : null}

            <section>
              <ColunaDoProgresso
                titulo={porHoras ? 'Horas com a Fernanda' : 'Sessões com a Fernanda'}
                realizadas={porHoras ? emHoras(banco!.usadas) : contar(progresso.porTutora.realizadas, true)}
                aRealizar={porHoras ? emHoras(banco!.livres) : contar(progresso.porTutora.aRealizar, true)}
                rotuloRealizadas={porHoras ? 'usadas' : undefined}
                rotuloARealizar={porHoras ? 'livres' : undefined}
                extra={
                  banco && banco.sosTotal > 0
                    ? { valor: `${banco.sosUsados}/${banco.sosTotal}`, rotulo: 'calls SOS' }
                    : banco && banco.sosUsados > 0
                      ? { valor: String(banco.sosUsados), rotulo: 'calls SOS' }
                      : undefined
                }
              />
              <div className="mt-6">
                <DonutTutoras
                  rotulo={porHoras ? 'Banco de horas' : 'Por tipo'}
                  fatias={porTipoDaFernanda}
                  unidade={porHoras ? { singular: 'hora', plural: 'horas', horas: true } : undefined}
                />
              </div>

            </section>
          </div>

          {/* A regra da SOS, uma linha só, embaixo das duas colunas: ela vale
              para o quadro inteiro e não é de nenhuma das duas. */}
          {banco && (banco.sosTotal > 0 || banco.sosUsados > 0) ? (
            <p className="mt-6 border-t border-borda pt-4 text-[13px] text-texto-suave">
              As calls SOS são à parte: a ligação de 30 minutos não ocupa vaga nem desconta do banco
              de horas.
            </p>
          ) : null}
        </>
      ) : (
        <p className="py-6 text-center text-sm text-texto-suave">Não foi possível carregar as sessões agora.</p>
      )}
    </Bloco>
  );
}

/**
 * Os anos em que ela tem sessão: o atual em cima, os outros em ordem
 * decrescente.
 */
export function anosComSessao(sessoes: { data: string | null }[]): string[] {
  const atual = String(new Date().getFullYear());
  const anos = [...new Set(sessoes.map((s) => s.data?.slice(0, 4)).filter((a): a is string => Boolean(a)))];
  return anos.sort((a, b) => (a === atual ? -1 : b === atual ? 1 : b.localeCompare(a)));
}

/**
 * Todas as sessões dela, ciclo a ciclo.
 *
 * É o único lugar da área que olha para trás: o resto mostra só o ciclo de
 * agora. O recorte é pelo ciclo do controle, que é como a mentoria é vendida e
 * contada — o ano era um recorte do calendário, e um ciclo que vira o ano
 * aparecia partido em dois botões.
 *
 * O ciclo mais recente vem na frente. Sessão com o ciclo em branco no controle
 * entra no de cima, para ser resolvida ali em vez de sumir da área; e enquanto
 * nenhuma tiver ciclo, aparecem todas, sem botão nenhum.
 */
export async function SecaoSessoes({
  mentorada,
  cicloPedido,
  detalhar,
  comAvaliacao,
}: {
  mentorada: Mentorada;
  /** Ciclo escolhido nos botões; sem ele, o mais recente em que ela tem sessão. */
  cicloPedido?: string;
  detalhar: boolean;
  /**
   * As estrelas entram na linha de cada sessão realizada?
   *
   * Só para a própria cliente. Quem administra vê a mesma lista sem a coluna:
   * a opinião dela sobre a tutora não é parte da área dela, e mora junta em
   * /mentoradas/avaliacoes.
   */
  comAvaliacao: boolean;
}) {
  const [dados, produto, avaliacoes] = await Promise.all([
    sessoesPorCiclo(mentorada).catch((e) => e as Error),
    produtoDaMentorada(mentorada.mentoria, mentorada.produtoIds).catch(() => 'outro' as const),
    comAvaliacao
      ? avaliacoesDaMentorada(mentorada.id).catch(() => new Map<string, Avaliacao>())
      : null,
  ]);

  // Mapa não atravessa para o cliente; vai como objeto comum.
  const notas = avaliacoes
    ? Object.fromEntries(
        [...avaliacoes].map(([id, a]) => [id, { nota: a.nota, comentario: a.comentario }]),
      )
    : undefined;
  const comTutorias = temHub(produto);
  const todas = dados instanceof Error ? [] : dados.sessoes;

  // Já vêm do mais recente para o mais antigo.
  const osCiclos = dados instanceof Error ? [] : dados.ciclos;
  const ciclo = cicloPedido && osCiclos.includes(cicloPedido) ? cicloPedido : (osCiclos[0] ?? '');
  const sessoes =
    osCiclos.length === 0
      ? todas
      : todas.filter((s) => (s.ciclo ? s.ciclo === ciclo : ciclo === osCiclos[0]));

  return (
    <Bloco
      icone={Video}
      titulo="Todas as sessões"
      descricao={
        comTutorias
          ? 'Todas as suas sessões, separadas entre quem conduz.'
          : 'Todas as suas sessões com a Fernanda, ciclo a ciclo.'
      }
      acao={
        osCiclos.length > 1 ? (
          <SeletorDeAno
            anos={osCiclos}
            selecionado={ciclo}
            caminho={`/mentoradas/${mentorada.id}/processo`}
            parametro="ciclo"
            ancora="sessoes"
            etiqueta="Ciclo"
          />
        ) : ciclo ? (
          <span className="text-xs whitespace-nowrap text-texto-suave">{ciclo}</span>
        ) : null
      }
    >
      {dados instanceof Error ? (
        <AvisoNotion erro={dados} detalhar={detalhar} />
      ) : (
        <SessoesEmAbas
          key={ciclo}
          mentoradaId={mentorada.id}
          sessoes={sessoes}
          dona="Fernanda"
          comTutorias={comTutorias}
          avaliacoes={comAvaliacao ? (notas ?? {}) : undefined}
        />
      )}
    </Bloco>
  );
}


/** "12 de setembro", para a linha da sessão avaliada. */
function diaEMes(iso: string | null): string {
  if (!iso) return '';
  const [, mes, dia] = iso.split('-');
  const nomes = [
    'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
    'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
  ];
  return `${Number(dia)} de ${nomes[Number(mes) - 1] ?? ''}`;
}

/**
 * As avaliações das sessões já realizadas.
 *
 * Um bloco só, e não uma estrela solta em cada linha da tabela de sessões: a
 * tabela é para consultar o histórico, e um convite a avaliar no meio dela
 * vira ruído em toda linha. Aqui as que faltam avaliar vêm primeiro, porque
 * são as únicas que pedem alguma coisa dela.
 *
 * Quem administra vê as notas e não avalia: a nota é da cliente, e uma estrela
 * clicável na tela da equipe seria um jeito de responder no lugar dela.
 */
export async function SecaoAvaliacoes({
  mentorada,
  anoPedido,
}: {
  mentorada: Mentorada;
  anoPedido?: string;
}) {
  const [dados, avaliacoes] = await Promise.all([
    sessoesPorCiclo(mentorada).catch(() => null),
    avaliacoesDaMentorada(mentorada.id).catch(() => new Map<string, Avaliacao>()),
  ]);

  const todas = (dados?.sessoes ?? []).filter((s) => s.realizada);
  const anos = anosComSessao(todas);
  const ano = anoPedido && anos.includes(anoPedido) ? anoPedido : (anos[0] ?? '');
  const doAno = todas
    .filter((s) => (s.data ? s.data.slice(0, 4) === ano : ano === anos[0]))
    .sort((a, b) => (b.data ?? '').localeCompare(a.data ?? ''));

  const com = (s: (typeof doAno)[number]) => avaliacoes.get(normalizarId(s.id)) ?? null;
  const faltam = doAno.filter((s) => !com(s));
  const feitas = doAno.filter((s) => com(s));

  return (
    <Bloco
      icone={Star}
      titulo="Avaliações"
      descricao="Conte como foi cada sessão. Só a Fernanda lê, e é assim que o time melhora."
      acao={<span className="text-xs whitespace-nowrap text-texto-suave">{ano}</span>}
    >
      {doAno.length === 0 ? (
        <p className="py-6 text-center text-sm text-texto-suave">
          Quando uma sessão for marcada como realizada, ela aparece aqui para ser avaliada.
        </p>
      ) : (
        <div className="space-y-2">
          {[...faltam, ...feitas].map((s) => {
            const nota = com(s);
            const quem = s.tutoras.length ? s.tutoras.join(', ') : 'Fernanda';
            return (
              <AvaliarSessao
                key={s.id}
                mentoradaId={mentorada.id}
                sessaoId={s.id}
                nota={nota?.nota ?? 0}
                comentario={nota?.comentario ?? ''}
                realce
                cabecalho={
                  <>
                    <p className="text-sm">{s.sessao || s.tipo}</p>
                    <p className="text-xs text-texto-suave">
                      {[diaEMes(s.data), quem].filter(Boolean).join(' · ')}
                    </p>
                  </>
                }
              />
            );
          })}
        </div>
      )}
    </Bloco>
  );
}


/**
 * O convite a avaliar, no alto da tela inicial.
 *
 * Só a sessão mais recente que ela ainda não avaliou, e só uma por vez: pedir
 * três notas de uma vez não é pedir, é cobrar. Sem nenhuma pendente, o cartão
 * não existe, em vez de ocupar a tela dizendo que está tudo avaliado.
 *
 * Não aparece para quem administra: a nota é dela.
 */
export async function SecaoAvaliacaoPendente({ mentorada }: { mentorada: Mentorada }) {
  const [dados, avaliacoes] = await Promise.all([
    sessoesPorCiclo(mentorada).catch(() => null),
    avaliacoesDaMentorada(mentorada.id).catch(() => new Map<string, Avaliacao>()),
  ]);

  const pendente = (dados?.sessoes ?? [])
    .filter((s) => s.realizada && s.data && !avaliacoes.has(normalizarId(s.id)))
    .sort((a, b) => (b.data ?? '').localeCompare(a.data ?? ''))[0];
  if (!pendente) return null;

  const quem = pendente.tutoras.length ? pendente.tutoras.join(' e ') : 'a Fernanda';
  const oQue = pendente.tipo?.toLowerCase().includes('tutoria') ? 'tutoria' : 'sessão';

  // Uma faixa, não um cartão: é uma pergunta de uma linha, e com a altura de
  // um quadro ela empurrava para baixo tudo o que ela veio ver.
  return (
    <AvaliarSessao
      mentoradaId={mentorada.id}
      sessaoId={pendente.id}
      nota={0}
      comentario=""
      realce
      cabecalho={
        <>
          <p className="text-[15px]">
            Como foi a sua {oQue} com {quem}?
          </p>
          <p className="text-xs text-texto-suave">
            {[pendente.sessao || pendente.tipo, diaEMes(pendente.data)].filter(Boolean).join(' · ')}
          </p>
        </>
      }
    />
  );
}

const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/**
 * As sessões realizadas do ciclo, agrupadas por mês e por tutora. Só os meses
 * que têm alguma coisa, do mais antigo para o mais recente.
 */
export function realizadasPorMes(
  sessoes: { ciclo: string; realizada: boolean; dataRealizada: string | null; tutoras: string[] }[],
  ciclo: string,
  fatias: { rotulo: string; cor: string }[],
) {
  const cor = new Map(fatias.map((f) => [f.rotulo, f.cor]));
  const porMes = new Map<string, Map<string, number>>();

  for (const s of sessoes) {
    if (s.ciclo !== ciclo || !s.realizada || !s.dataRealizada) continue;
    const mes = s.dataRealizada.slice(0, 7);
    const tutoras = s.tutoras.length ? s.tutoras : [SEM_TUTORA];
    const doMes = porMes.get(mes) ?? new Map<string, number>();
    for (const t of tutoras) doMes.set(t, (doMes.get(t) ?? 0) + 1);
    porMes.set(mes, doMes);
  }

  return [...porMes.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([mes, tutoras]) => ({
      rotulo: `${MESES_CURTOS[Number(mes.slice(5, 7)) - 1]}/${mes.slice(2, 4)}`,
      porTutora: [...tutoras.entries()]
        .map(([tutora, total]) => ({ rotulo: tutora, total, cor: cor.get(tutora) ?? 'var(--serie-sem)' }))
        .sort((a, b) => b.total - a.total || a.rotulo.localeCompare(b.rotulo)),
    }));
}

/**
 * Os ciclos que viram botão: só os que estão marcados no Notion nas sessões
 * dela. Ciclo que ninguém marcou ainda não aparece — o botão abriria uma tela
 * vazia.
 */
export async function ciclos(mentorada: Mentorada): Promise<{
  todos: string[];
  dela: string[];
  rotulo: (ciclo: string) => string;
  /** O ano do ciclo, quando dá para saber: é por ele que o resto da área filtra. */
  ano: (ciclo: string) => number | null;
}> {
  const dados = await sessoesPorCiclo(mentorada).catch(() => null);
  const dela = ordenarCiclos(dados?.ciclos ?? []);

  // O botão mostra o ano, não o número do ciclo: é assim que ela se lembra do
  // que viveu. Ciclo sem data nenhuma para se apoiar continua pelo nome, que é
  // menos útil mas nunca é mentira.
  const anos = anosDosCiclos(dados?.sessoes ?? [], dela);

  return {
    todos: dela,
    dela,
    rotulo: (ciclo) => String(anos.get(ciclo) ?? ciclo),
    ano: (ciclo) => anos.get(ciclo) ?? null,
  };
}

/**
 * O ciclo aberto: o pedido no endereço; senão o mais recente em que ela TEM
 * sessão — abrir no último ciclo criado mostraria uma tela vazia para quem
 * ainda está no ciclo anterior.
 */
export function cicloEscolhido(todos: string[], dela: string[], pedido?: string): string {
  if (pedido && todos.includes(pedido)) return pedido;
  return dela[0] ?? todos[0] ?? '';
}

export async function SecaoPlanejamento({
  mentorada,
  detalhar,
  ano,
}: {
  mentorada: Mentorada;
  detalhar: boolean;
  /** O ano aberto na área: quando vem, é ele que manda, e não os botões da tabela. */
  ano?: number | null;
}) {
  // O cenário atual saiu daqui: desde o modelo de 2027 ele é escrito área por
  // área, dentro do Mapa da cliente, e repetir um cartão de cenário solto
  // criava duas versões da mesma leitura.
  const plano = await planejamento(mentorada).catch((e) => e as Error);

  return (
    <Bloco icone={Target} titulo="Planejamento estratégico">
      <div className="rounded-xl bg-marca-suave/60 p-3 sm:p-4">
        <p className="mb-3 flex items-center gap-2 px-1 text-sm font-medium text-marca">
          <Flag aria-hidden size={14} />
          Objetivos | cenário desejado
        </p>
        {plano instanceof Error ? (
          <AvisoNotion erro={plano} detalhar={detalhar} />
        ) : plano === null ? (
          <p className="rounded-xl border border-dashed border-borda bg-superficie px-4 py-6 text-center text-sm text-texto-suave">
            Os objetivos ainda não estão ligados à área desta mentorada.
          </p>
        ) : (
          <ObjetivosPorAno objetivos={plano} fixo={ano} />
        )}
      </div>
    </Bloco>
  );
}

/**
 * Os projetos da mentorada e quanto cada um já andou.
 *
 * O progresso vem das tutorias: cada sessão aponta para o projeto a que
 * pertence, e o que não aponta para nenhum é tutoria pontual, que não entra
 * em projeto nenhum.
 */





export async function SecaoProjetos({ mentorada }: { mentorada: Mentorada }) {
  const [projetos, dados, tutoras, areas] = await Promise.all([
    projetosDaMentorada(mentorada.id).catch(() => []),
    sessoesPorCiclo(mentorada).catch(() => null),
    nomesDasTutoras().catch(() => new Map<string, string>()),
    // Só para a etiqueta da área sair na cor do mapa; a leitura é guardada.
    mapaDoNegocio(mentorada.id).catch(() => []),
  ]);

  if (projetos.length === 0) return null;

  const sessoes = dados?.sessoes ?? [];
  const naTela = projetos.map((p) => ({
    id: p.id,
    nome: p.nome,
    area: p.area,
    status: p.status,
    corStatus: p.corStatus,
    tutoras: tutorasDoProjeto(tutoras, p.tutoraIds),
    realizadas: sessoes.filter(
      (s) => normalizarId(s.projetoId ?? '') === normalizarId(p.id) && s.status === TUTORIA_REALIZADA,
    ).length,
    planejadas: p.planejadas,
  }));

  return (
    <Bloco icone={FolderKanban} titulo="Projetos" descricao="O que está sendo construído, e quanto já andou.">
      <Projetos projetos={naTela} areas={areas} />
    </Bloco>
  );
}

/**
 * As tutoras de um projeto, com id e nome, sem repetir ninguém.
 *
 * O id vem junto porque é ele que busca a foto do HUB; sem foto a etiqueta
 * seria só um nome solto, e o cartão do projeto vive de reconhecimento.
 */
export function tutorasDoProjeto(
  nomes: Map<string, string>,
  tutoraIds: string[],
): { id: string; nome: string }[] {
  const vistos = new Set<string>();
  return tutoraIds
    .map((id) => ({ id, nome: nomesDaLista(nomes, id) }))
    .filter((t) => {
      if (!t.nome || vistos.has(t.nome)) return false;
      vistos.add(t.nome);
      return true;
    });
}

/** O nome de uma tutora pelo id, tolerando o hífen que o Notion ora põe ora não. */
export function nomesDaLista(nomes: Map<string, string>, id: string): string {
  return (nomes.get(id) ?? nomes.get(normalizarId(id)) ?? '').trim();
}


export async function SecaoTarefas({
  mentoradaId,
  semMoldura = false,
  soPendentes = false,
  ano,
  palavra = 'mentoria',
}: {
  mentoradaId: string;
  /** "mentoria" ou "consultoria", conforme o produto dela. */
  palavra?: 'consultoria' | 'mentoria';
  /** Na tela inicial as tarefas já vêm dentro de um cartão, sem outro em volta. */
  semMoldura?: boolean;
  /** Na tela inicial só interessa o que falta fazer; o histórico fica na página. */
  soPendentes?: boolean;
  /** O ano aberto na área. Tarefa sem prazo aparece em qualquer ano. */
  ano?: number | null;
}) {
  const [todasAsTarefas, todosOsProjetos] = await Promise.all([
    tarefasDaMentorada(mentoradaId).catch(() => null),
    projetosDaMentorada(mentoradaId).catch(() => []),
  ]);

  // O ano escolhido manda aqui também: a tarefa entra pelo prazo e o projeto
  // pelo período. Sem prazo ou sem período, continua aparecendo — o que falta
  // preencher no controle não pode sumir da tela da mentorada.
  const tarefas = ano && todasAsTarefas
    ? todasAsTarefas.filter((t) => noAno(ano, t.prazo, t.prazo))
    : todasAsTarefas;
  const projetos = ano ? todosOsProjetos.filter((p) => noAno(ano, p.inicio, p.fim)) : todosOsProjetos;

  const moldura = (dentro: React.ReactNode) =>
    semMoldura ? dentro : (
      <Bloco icone={ListChecks} titulo={`Tarefas da ${palavra}`}>
        {dentro}
      </Bloco>
    );

  if (!tarefas) {
    return moldura(
      <p className="py-6 text-center text-sm text-texto-suave">Não foi possível carregar as tarefas agora.</p>,
    );
  }

  const visiveis = soPendentes ? tarefas.filter((t) => !t.feita) : tarefas;

  const paraTela = (t: (typeof tarefas)[number]) => ({
    id: t.id,
    tarefa: t.tarefa,
    prazo: t.prazo ? t.prazo.slice(0, 10).split('-').reverse().join('/') : '',
    observacoes: t.observacoes,
    feita: t.feita,
  });

  // Um bloco por projeto, na ordem dos projetos, e no fim o que não pertence a
  // nenhum. Sem projeto cadastrado, a lista fica como sempre foi.
  // Na tela inicial a lista é curta e direta: sem agrupar por projeto, que é
  // uma leitura de organização, não de "o que eu faço hoje".
  if (soPendentes) {
    return moldura(
      visiveis.length === 0 ? (
        <p className="py-4 text-sm text-texto-suave">Nenhuma tarefa pendente.</p>
      ) : (
        <Tarefas mentoradaId={mentoradaId} tarefas={visiveis.map(paraTela)} resumo />
      ),
    );
  }

  const comProjeto = projetos
    .map((p) => ({ projeto: p, lista: tarefas.filter((t) => normalizarId(t.projetoId ?? '') === normalizarId(p.id)) }))
    .filter(({ lista }) => lista.length > 0);

  const soltas = tarefas.filter((t) => !comProjeto.some(({ lista }) => lista.includes(t)));

  if (comProjeto.length === 0) {
    return moldura(<Tarefas mentoradaId={mentoradaId} tarefas={tarefas.map(paraTela)} />);
  }

  return moldura(
    <div className="space-y-6">
        {comProjeto.map(({ projeto, lista }) => (
          <div key={projeto.id}>
            <div className="mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h4 className="text-sm font-medium">{projeto.nome}</h4>
              {projeto.status ? <EtiquetaNotion texto={projeto.status} cor={projeto.corStatus} /> : null}
              {projeto.inicio ? (
                <span className="text-xs text-texto-suave">
                  {periodo(projeto.inicio, projeto.fim)}
                </span>
              ) : null}
            </div>
            <Tarefas mentoradaId={mentoradaId} tarefas={lista.map(paraTela)} semBotaoAdicionar />
          </div>
        ))}

        {soltas.length > 0 ? (
          <div>
            <h4 className="mb-2 text-sm font-medium text-texto-suave">Sem projeto</h4>
            <Tarefas mentoradaId={mentoradaId} tarefas={soltas.map(paraTela)} />
          </div>
        ) : null}
    </div>,
  );
}

/**
 * "01/11 a 20/12", ou só o começo quando o projeto não tem fim marcado.
 *
 * Com `comAno`, "01/11/26 a 20/12/26": na área da tutora o projeto pode ser de
 * um ciclo antigo, e dia e mês sozinhos não dizem de quando ele é. O ano vai
 * em dois dígitos porque a linha é pequena e ninguém lê "2026" como outro
 * século.
 */
export function periodo(inicio: string, fim: string | null, comAno = false): string {
  const curto = (d: string) => {
    const [ano, mes, dia] = d.slice(0, 10).split('-');
    return comAno ? `${dia}/${mes}/${ano.slice(2)}` : `${dia}/${mes}`;
  };
  return fim ? `${curto(inicio)} a ${curto(fim)}` : `a partir de ${curto(inicio)}`;
}

export async function SecaoDashboard({
  mentoradaId,
  anoPedido,
  comResultados = true,
}: {
  mentoradaId: string;
  anoPedido?: string;
  /**
   * Os números do negócio entram?
   *
   * Na consultoria não: faturamento e lucro do negócio inteiro não são o que
   * ela contratou, e o quadro vinha vazio. Os marcos ficam, que esses existem
   * em qualquer combinado.
   */
  comResultados?: boolean;
}) {
  // Falhar aqui só apaga os gráficos; o resto da página continua de pé.
  const [gestao, daBaseUnica] = await Promise.all([
    gestaoDeResultados(mentoradaId).catch(() => null),
    marcosDaMentorada(mentoradaId).catch(() => []),
  ]);

  // A base única manda; a antiga, dentro da página da mentorada, atende quem
  // ainda não migrou. Mesma regra das tarefas.
  const marcos = daBaseUnica.length > 0 ? daBaseUnica : (gestao?.marcos ?? []);

  return (
    <>
      {/* Um cartão só, como os Resultados: o título do assunto já é o do
          quadro, e "Linha do tempo" por dentro era moldura em cima de moldura. */}
      <div id="marcos" className="scroll-mt-6">
        <Bloco icone={Flag} titulo="Marcos & Conquistas">
          <LinhaDoTempo marcos={marcos} />
        </Bloco>
      </div>

      {!comResultados ? null : gestao ? (
        <DashboardFinanceiro gestao={gestao} mentoradaId={mentoradaId} anoPedido={anoPedido} />
      ) : (
        <DashboardVazio ano={String(new Date().getFullYear())} />
      )}
    </>
  );
}

/** Os resultados financeiros, lidos das mesmas bases da Gestão de resultados. */
export function DashboardFinanceiro({
  gestao,
  mentoradaId,
  anoPedido,
}: {
  gestao: GestaoDeResultados;
  mentoradaId: string;
  anoPedido?: string;
}) {
  const ano = anoSelecionado(gestao, anoPedido);

  return (
    <div id="faturamento" className="mt-6 scroll-mt-6">
      <Resultados
        dados={resultadosDoAno(gestao, ano)}
        mentoradaId={mentoradaId}
        detalheHref={`/mentoradas/${mentoradaId}/gestao-de-resultados`}
        // O histórico financeiro é ano a ano por natureza, como as sessões:
        // aqui os botões ficam. Com um ano só não há o que escolher, e o
        // `Resultados` escreve o ano no lugar deles.
        seletorDeAno={
          anosDisponiveis(gestao).length > 1 ? (
            <SeletorDeAno
              anos={anosDisponiveis(gestao)}
              selecionado={ano}
              caminho={`/mentoradas/${mentoradaId}/mapa`}
              ancora="faturamento"
            />
          ) : undefined
        }
      />
    </div>
  );
}

/**
 * Os números do ano em forma de gráfico.
 *
 * O lucro do mês é o "com investimento": é o que sobra de verdade depois de
 * tudo que saiu, e é esse que conversa com o lucro do trimestre e do ano.
 */
export function resultadosDoAno(gestao: GestaoDeResultados, ano: string): DadosDeResultados {
  // Os gráficos olham para o negócio; o pessoal fica na Gestão de resultados.
  const negocio = gestao.meses.filter((m) => m.ano === ano && m.categoria.toLowerCase() === 'negócio');

  const meses = MESES.map((rotulo, i) => {
    const m = negocio.find((x) => x.ordem === i + 1);
    return {
      rotulo,
      faturamento: m?.faturamento ?? null,
      lucro: m?.lucroComInvestimento ?? null,
      // O que a tabela deixa digitar; sem a linha no controle, não dá.
      id: m?.id,
      despesas: m?.despesas ?? null,
      investimento: m?.investimento ?? null,
    };
  });

  const trimestres = TRIMESTRES.map((rotulo, i) => {
    const t = gestao.trimestres.find((x) => x.ano === ano && x.numero === i + 1);
    return { rotulo, faturamento: t?.faturamento ?? null, lucro: t?.lucro ?? null };
  });

  const anos = gestao.anos.map((a) => ({ rotulo: a.ano, faturamento: a.faturamento, lucro: a.lucro }));

  const doAno = gestao.anos.find((a) => a.ano === ano) ?? null;
  const cheios = meses
    .map((m) => (m.faturamento === null ? null : { rotulo: m.rotulo, valor: m.faturamento }))
    .filter((m): m is { rotulo: string; valor: number } => m !== null);
  const melhor = cheios.length > 0 ? cheios.reduce((a, b) => (b.valor > a.valor ? b : a)) : null;

  return {
    ano,
    meses,
    trimestres,
    anos: anos.length > 0 ? anos : [{ rotulo: ano, faturamento: null, lucro: null }],
    resumo: {
      faturamento: doAno?.faturamento ?? null,
      lucro: doAno?.lucro ?? null,
      margem: doAno?.percentualLucro ?? null,
      melhorMes: melhor,
    },
  };
}

/** Mentorada sem números lançados: a mesma moldura, vazia. */
export function DashboardVazio({ ano }: { ano: string }) {
  return (
    <div id="faturamento" className="mt-6 scroll-mt-6">
      <Resultados
        dados={{
          ano,
          meses: MESES.map((rotulo) => ({ rotulo, faturamento: null, lucro: null })),
          trimestres: TRIMESTRES.map((rotulo) => ({ rotulo, faturamento: null, lucro: null })),
          anos: [{ rotulo: ano, faturamento: null, lucro: null }],
          resumo: { faturamento: null, lucro: null, margem: null, melhorMes: null },
        }}
      />
    </div>
  );
}


/**
 * O topo da tela inicial: a saudação já veio com a página, aqui vêm os três
 * medidores.
 *
 * Separado do resto de propósito. Ele responde com três leituras rápidas, sem
 * o mapa do negócio, que é a mais cara da tela: assim os números aparecem em
 * vez de esperar pelo bloco mais lento.
 */
export async function SecaoMedidores({ mentorada }: { mentorada: Mentorada }) {
  const { todos, dela, ano: anoDoCiclo } = await ciclos(mentorada);
  const ciclo = cicloEscolhido(todos, dela);
  const ano = anoDoCiclo(ciclo);

  const [banco, dados, tarefas] = await Promise.all([
    bancoDeHoras(mentorada, ciclo).catch(() => null),
    sessoesPorCiclo(mentorada).catch(() => null),
    tarefasDaMentorada(mentorada.id).catch(() => null),
  ]);

  // As tutorias do ciclo: as com a Fernanda têm banco próprio e não entram.
  const tutoriasDoCiclo = (dados?.sessoes ?? []).filter((s) => s.ciclo === ciclo && !ehDoAdvisor(s));
  const doAno = (tarefas ?? []).filter((t) => !ano || noAno(ano, t.prazo, t.prazo));

  return (
    <Medidores
      mentoradaId={mentorada.id}
      tutorias={{
        feitas: tutoriasDoCiclo.filter((s) => s.status === TUTORIA_REALIZADA).length,
        total: tutoriasDoCiclo.length,
      }}
      horas={medidorDaFernanda(banco)}
      tarefas={{ total: doAno.length, feitas: doAno.filter((t) => t.feita).length }}
      comTutorias={banco ? temHub(banco.produto) : true}
      palavra={comoSeChama(banco?.produto ?? 'outro')}
    />
  );
}

/**
 * O resto da tela inicial: próximos encontros, tarefas, o mapa em miniatura e
 * os projetos.
 *
 * Tudo aqui depende do mapa do negócio, de um jeito ou de outro — até o nome
 * da área de cada encontro sai dele —, então vale a pena esperar junto, com os
 * números já na tela.
 */
export async function SecaoResumo({ mentorada }: { mentorada: Mentorada }) {
  // Estas quatro não dependem do ciclo, e o mapa é a leitura mais cara da
  // tela: saem na frente, enquanto o ciclo ainda está sendo descoberto.
  const oMapa = mapaDoNegocio(mentorada.id).catch(() => []);
  const osProjetos = projetosDaMentorada(mentorada.id).catch(() => []);
  const oAdvisor = advisorDoHub().catch(() => null);
  const asTutoras = nomesDasTutoras().catch(() => new Map<string, string>());
  // O produto decide se o cartão lá embaixo é atalho para o HUB dela ou
  // convite para conhecer o nosso.
  const oProduto = produtoDaMentorada(mentorada.mentoria, mentorada.produtoIds).catch(
    () => 'outro' as const,
  );

  const { todos, dela, ano: anoDoCiclo } = await ciclos(mentorada);
  const ciclo = cicloEscolhido(todos, dela);
  const ano = anoDoCiclo(ciclo);

  const [dados, projetos, areas, advisor, tutoras, produto] = await Promise.all([
    sessoesPorCiclo(mentorada).catch(() => null),
    osProjetos,
    oMapa,
    oAdvisor,
    asTutoras,
    oProduto,
  ]);

  const hoje = new Date().toISOString().slice(0, 10);

  const encontros = (dados?.sessoes ?? [])
    .filter((s) => s.status !== TUTORIA_REALIZADA && s.dataPrevista && s.dataPrevista.slice(0, 10) >= hoje)
    .sort((a, b) => (a.dataPrevista ?? '').localeCompare(b.dataPrevista ?? ''))
    .slice(0, 4)
    .map((s) => ({
      id: s.id,
      tipo: assuntoDoEncontro(s, areas),
      data: s.dataPrevista,
      // Quem conduz. Sem ninguém na relação e sendo encontro com a Fernanda, é
      // ela: a sessão dela nem sempre tem tutora marcada.
      pessoas:
        s.equipe.length > 0
          ? s.equipe.map((t) => ({ id: t.id, nome: t.nome.split(' ')[0] }))
          : ehDoAdvisor(s)
            ? [advisor ?? { id: null, nome: ADVISOR }]
            : [],
    }));

  // Os mesmos cartões da página de projetos: na tela inicial ela reconhece o
  // projeto pela área e por quem está nele, não só pelo nome.
  const doCiclo = (dados?.sessoes ?? []).filter((s) => s.ciclo === ciclo);

  const emAndamento = (ano ? projetos.filter((p) => noAno(ano, p.inicio, p.fim)) : projetos).map((p) => ({
    id: p.id,
    nome: p.nome,
    area: p.area,
    status: p.status,
    corStatus: p.corStatus,
    tutoras: tutorasDoProjeto(tutoras, p.tutoraIds),
    realizadas: doCiclo.filter(
      (s) => normalizarId(s.projetoId ?? '') === normalizarId(p.id) && s.status === TUTORIA_REALIZADA,
    ).length,
    planejadas: p.planejadas,
  }));

  return (
    <RestoDaTelaInicial
      mentoradaId={mentorada.id}
      encontros={encontros}
      // O mosaico do mapa segue a página do mapa: na consultoria, só o
      // dinheiro. A lista inteira continua valendo acima, para dar nome à
      // área de cada encontro.
      areas={soODinheiro(produto) ? apenasODinheiro(areas) : areas}
      projetos={emAndamento}
      tarefas={
        <SecaoTarefas
          mentoradaId={mentorada.id}
          semMoldura
          soPendentes
          ano={ano}
          palavra={comoSeChama(produto)}
        />
      }
      comHub={temHub(produto)}
    />
  );
}
