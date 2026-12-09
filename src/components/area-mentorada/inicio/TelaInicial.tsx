import Link from 'next/link';
import { MapaEmMiniatura } from '@/components/area-mentorada/MapaDoNegocio';
import { Projetos, type ProjetoNaTela } from '@/components/area-mentorada/Projetos';
import type { AreaDoNegocio } from '@/lib/notion/mapaDoNegocio';
import { FotoDaTutora } from '@/components/area-mentorada/FotoDaTutora';
import { Cartao, Convite, DiaDoMes, Medidor, Rotulo } from './Pecas';

/**
 * A tela inicial da mentorada, inteira.
 *
 * Recebe tudo pronto: assim dá para montar uma prévia com dados de exemplo e
 * olhar o desenho sem entrar na área de ninguém, que é como esta tela foi
 * ajustada.
 */
export type DadosDaTelaInicial = {
  mentoradaId: string;
  /** Só o primeiro nome: é a saudação, não o cadastro. */
  nome: string;
  /** O período da mentoria, quando a equipe preencheu. */
  contrato: { inicio: string | null; fim: string | null };
  /** Tutorias do ciclo: as com as tutoras, sem as com a Fernanda. */
  tutorias: { feitas: number; total: number };
  /**
   * O medidor dos encontros com a Fernanda. Ele conta horas de 2027 em diante
   * e quantidade de encontros nos ciclos anteriores, então o rótulo e as duas
   * legendas vêm prontos de quem leu o ciclo.
   */
  horas: { rotulo: string; dentro: string; usado: number; legenda: [string, string] };
  encontros: {
    id: string;
    /** O tipo: Check-in, Planejamento, Criação, Tutoria. É o que ela procura. */
    tipo: string;
    data: string | null;
    /** Quem conduz, com o id da foto quando a pessoa está na base de tutoras. */
    pessoas: { id: string | null; nome: string }[];
  }[];
  tarefas: { id: string; tarefa: string; origem: string; feita: boolean }[];
  areas: AreaDoNegocio[];
  /** Os mesmos cartões da página de projetos: área, tutoras e o quanto andou. */
  projetos: ProjetoNaTela[];
};

export function TelaInicial({
  dados,
  tarefas,
  seletor,
}: {
  dados: DadosDaTelaInicial;
  /**
   * A lista de tarefas de verdade, que marca e desmarca. A prévia não passa
   * nada e cai na lista de exemplo, que é só desenho.
   */
  tarefas?: React.ReactNode;
  /**
   * Os botões de ano. Ficam junto dos medidores de propósito: é só o que eles
   * mostram que muda de ano para ano, e um botão longe do número que ele muda
   * não se explica sozinho.
   */
  seletor?: React.ReactNode;
}) {
  const { mentoradaId } = dados;
  const pendentes = dados.tarefas.filter((t) => !t.feita).length;

  return (
    <div className="space-y-4">
      {/* A frase à esquerda, fora de qualquer caixa, e o resumo à direita.
          O texto não precisa de moldura; os números precisam. */}
      <div className={PRIMEIRA_FILEIRA}>
        <Saudacao nome={dados.nome} contrato={dados.contrato} />

        <Cartao className="flex flex-col justify-center gap-4">
          {seletor ? <div className="flex justify-end">{seletor}</div> : null}
          <ul className="grid w-full gap-5 sm:grid-cols-3">
            <li>
              <Medidor
                preenchido={dados.tutorias.total > 0 ? (dados.tutorias.feitas / dados.tutorias.total) * 100 : 0}
                dentro={`${dados.tutorias.feitas}/${dados.tutorias.total}`}
                rotulo="Tutorias do ciclo"
                legenda={[
                  `${dados.tutorias.feitas} realizadas`,
                  `${Math.max(dados.tutorias.total - dados.tutorias.feitas, 0)} a realizar`,
                ]}
                href={`/mentoradas/${mentoradaId}/processo#sessoes`}
              />
            </li>
            <li>
              <Medidor
                preenchido={dados.horas.usado}
                dentro={dados.horas.dentro}
                rotulo={dados.horas.rotulo}
                legenda={dados.horas.legenda}
                href={`/mentoradas/${mentoradaId}/processo#horas`}
              />
            </li>
            <li>
              <Medidor
                preenchido={
                  dados.tarefas.length > 0
                    ? ((dados.tarefas.length - pendentes) / dados.tarefas.length) * 100
                    : 0
                }
                dentro={`${dados.tarefas.length - pendentes}/${dados.tarefas.length}`}
                rotulo="Tarefas da mentoria"
                legenda={[
                  `${dados.tarefas.length - pendentes} ${dados.tarefas.length - pendentes === 1 ? 'feita' : 'feitas'}`,
                  `${pendentes} a fazer`,
                ]}
                href="#tarefas"
              />
            </li>
          </ul>
        </Cartao>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Cartao>
          <Rotulo>Próximos encontros</Rotulo>
          {dados.encontros.length === 0 ? (
            <p className="py-4 text-sm text-texto-suave">Nada marcado por enquanto.</p>
          ) : (
            <ul className="divide-y divide-borda/60">
              {dados.encontros.map((e) => (
                <li key={e.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                  <DiaDoMes data={e.data} />
                  <span className="min-w-0">
                    <span className="block truncate text-[14px] font-medium">{e.tipo}</span>
                    {/* Só quem conduz. O projeto e o objetivo ficam para a
                        página da sessão: aqui a pergunta é "o que é e com
                        quem", não "por quê". */}
                    <span className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      {e.pessoas.map((pessoa) => (
                        <span
                          key={pessoa.nome}
                          className="flex items-center gap-2 text-[12.5px] text-texto-suave"
                        >
                          {pessoa.id ? (
                            <FotoDaTutora
                              id={pessoa.id}
                              nome={pessoa.nome}
                              tamanho="size-7 ring-1 ring-borda"
                            />
                          ) : (
                            <span
                              aria-hidden
                              className="flex size-7 shrink-0 items-center justify-center rounded-full bg-marca-suave text-[11px] font-medium text-marca ring-1 ring-borda"
                            >
                              {pessoa.nome.charAt(0)}
                            </span>
                          )}
                          {pessoa.nome}
                        </span>
                      ))}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Cartao>

        <Cartao className="scroll-mt-6">
          <div id="tarefas" className="scroll-mt-6">
            <Rotulo>Suas tarefas</Rotulo>
          </div>
          {tarefas ?? (pendentes === 0 ? (
            <p className="py-4 text-sm text-texto-suave">Nenhuma tarefa pendente.</p>
          ) : (
            <ul className="divide-y divide-borda/60">
              {dados.tarefas.filter((t) => !t.feita).map((t) => (
                <li key={t.id} className="flex items-start gap-2.5 py-2.5 first:pt-0 last:pb-0">
                  <span
                    aria-hidden
                    className={`mt-0.5 grid size-4 shrink-0 place-items-center rounded border ${
                      t.feita ? 'border-ok bg-ok text-superficie' : 'border-marca/40'
                    }`}
                  >
                    {t.feita ? (
                      <svg viewBox="0 0 10 10" className="size-2.5 fill-none stroke-current stroke-2">
                        <path d="M1.5 5.2 4 7.5 8.5 2.5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    ) : null}
                  </span>
                  <span className="min-w-0">
                    <span className={`block text-[14px] ${t.feita ? 'text-texto-suave line-through' : ''}`}>
                      {t.tarefa}
                    </span>
                    {t.origem ? <span className="block text-xs text-texto-suave">{t.origem}</span> : null}
                  </span>
                </li>
              ))}
            </ul>
          ))}
        </Cartao>
      </div>

      {dados.areas.length > 0 ? (
        <Cartao>
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <Rotulo>Seu mapa do negócio</Rotulo>
            <Link
              href={`/mentoradas/${mentoradaId}/mapa`}
              className="text-xs text-texto-suave underline transition hover:text-marca"
            >
              ver mapa completo
            </Link>
          </div>

          <MapaEmMiniatura areas={dados.areas} href={`/mentoradas/${mentoradaId}/mapa`} />
        </Cartao>
      ) : null}

      {dados.projetos.length > 0 ? (
        <Cartao>
          <div className="mb-3">
            <Rotulo>Projetos em andamento</Rotulo>
          </div>
          <Projetos projetos={dados.projetos} areas={dados.areas} />
        </Cartao>
      ) : null}

      <Convite hubHref={`/mentoradas/${mentoradaId}/tutorias`} />
    </div>
  );
}

/** A fileira de cima: a frase à esquerda, os medidores à direita. */
const PRIMEIRA_FILEIRA = 'grid gap-5 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.85fr)] lg:items-stretch';

/**
 * A saudação: o nome dela, a frase da marca e o período da mentoria.
 *
 * É a única parte da tela inicial que não depende do controle — tudo isto já
 * veio junto com a mentorada. Por isso é peça separada: enquanto o resto
 * carrega, ela já aparece.
 */
export function Saudacao({
  nome,
  contrato,
}: {
  nome: string;
  contrato: DadosDaTelaInicial['contrato'];
}) {
  return (
    <div className="flex min-w-0 flex-col justify-center">
      <h1 className="display text-2xl leading-snug sm:text-3xl">
        Seja bem-vinda, <em className="italic">{nome}</em>
      </h1>
      <p className="mt-3 border-l-2 border-destaque pl-3 text-sm text-texto-suave">
        Aqui, dinheiro, negócio e líder caminham juntos.
      </p>

      {/* O período da mentoria, discreto: não é o que ela veio ler, mas é
          a pergunta que aparece sozinha no meio do ano. */}
      <PeriodoDoContrato contrato={contrato} />
    </div>
  );
}

/**
 * A tela inicial enquanto o controle responde.
 *
 * Tem o desenho da tela de verdade, com a saudação já escrita e o lugar de
 * cada bloco marcado. Antes era um retângulo cinza do tamanho da tela inteira,
 * que não parecia espera: parecia defeito.
 */
export function TelaInicialCarregando({
  nome,
  contrato,
}: {
  nome: string;
  contrato: DadosDaTelaInicial['contrato'];
}) {
  const vazio = 'animate-pulse rounded-lg bg-superficie-2/70';

  return (
    <div className="space-y-4" aria-busy="true">
      <div className={PRIMEIRA_FILEIRA}>
        <Saudacao nome={nome} contrato={contrato} />

        <Cartao className="flex flex-col justify-center gap-4">
          <ul className="grid w-full gap-5 sm:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <li key={i} className="flex items-center gap-3">
                <span aria-hidden className={`size-[5rem] shrink-0 animate-pulse rounded-full bg-superficie-2/70`} />
                <span className="block min-w-0 flex-1 space-y-2">
                  <span aria-hidden className={`block h-3 w-full ${vazio}`} />
                  <span aria-hidden className={`block h-2.5 w-4/5 ${vazio}`} />
                  <span aria-hidden className={`block h-2.5 w-3/5 ${vazio}`} />
                </span>
              </li>
            ))}
          </ul>
        </Cartao>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {['Próximos encontros', 'Suas tarefas'].map((titulo) => (
          <Cartao key={titulo}>
            <Rotulo>{titulo}</Rotulo>
            <ul className="mt-3 space-y-3">
              {[0, 1, 2].map((i) => (
                <li key={i} aria-hidden className={`h-11 ${vazio}`} />
              ))}
            </ul>
          </Cartao>
        ))}
      </div>

      <Cartao>
        <Rotulo>Seu mapa do negócio</Rotulo>
        <div aria-hidden className={`mt-3 h-40 ${vazio}`} />
      </Cartao>

      <span className="sr-only">Carregando o seu resumo…</span>
    </div>
  );
}

/**
 * "De março de 2026 a março de 2027", em miúdo.
 *
 * Sem nenhuma das duas datas, não aparece nada: um rótulo com travessão vazio
 * diria menos do que o silêncio.
 */
function PeriodoDoContrato({ contrato }: { contrato: DadosDaTelaInicial['contrato'] }) {
  if (!contrato.inicio && !contrato.fim) return null;

  const mesEAno = (iso: string) => {
    const [ano, mes, dia] = iso.slice(0, 10).split('-').map(Number);
    return new Date(ano, mes - 1, dia).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  };

  const inicio = contrato.inicio ? mesEAno(contrato.inicio) : null;
  const fim = contrato.fim ? mesEAno(contrato.fim) : null;

  return (
    <p className="mt-3 text-[12.5px] text-texto-suave">
      <span className="rotulo text-[10.5px]">Mentoria</span>{' '}
      {inicio && fim ? `de ${inicio} a ${fim}` : inicio ? `desde ${inicio}` : `até ${fim}`}
    </p>
  );
}
