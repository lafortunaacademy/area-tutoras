import Link from 'next/link';
import { MapaEmMiniatura } from '@/components/area-mentorada/MapaDoNegocio';
import { Projetos, type ProjetoNaTela } from '@/components/area-mentorada/Projetos';
import type { AreaDoNegocio } from '@/lib/notion/mapaDoNegocio';
import { FotoDaTutora } from '@/components/area-mentorada/FotoDaTutora';
import { Cartao, Convite, DiaDoMes, Medidor, Rotulo } from './Pecas';
import { NomeDaCliente } from './MeusDados';

/**
 * A tela inicial da mentorada, inteira.
 *
 * Recebe tudo pronto: assim dá para montar uma prévia com dados de exemplo e
 * olhar o desenho sem entrar na área de ninguém, que é como esta tela foi
 * ajustada.
 */
export type DadosDaTelaInicial = {
  mentoradaId: string;
  /** O nome inteiro. A saudação mostra só o primeiro; o campo de editar, todo. */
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
  avaliacao,
  editavel = false,
  demonstracao = false,
}: {
  dados: DadosDaTelaInicial;
  /** O lápis ao lado do nome. */
  editavel?: boolean;
  /** Na prévia nada é gravado. */
  demonstracao?: boolean;
  /**
   * O convite a avaliar a última sessão, quando há uma sem nota. Entra aqui,
   * entre os números e o resto: é a única coisa da tela que pede algo dela.
   */
  avaliacao?: React.ReactNode;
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
  return (
    <div className="space-y-4">
      {/* A frase à esquerda, fora de qualquer caixa, e o resumo à direita.
          O texto não precisa de moldura; os números precisam. */}
      <div className={PRIMEIRA_FILEIRA}>
        <Saudacao
          mentoradaId={dados.mentoradaId}
          nome={dados.nome}
          contrato={dados.contrato}
          editavel={editavel}
          demonstracao={demonstracao}
        />
        <Medidores
          mentoradaId={dados.mentoradaId}
          tutorias={dados.tutorias}
          horas={dados.horas}
          tarefas={{ total: dados.tarefas.length, feitas: dados.tarefas.filter((t) => t.feita).length }}
          seletor={seletor}
        />
      </div>

      {avaliacao}

      <RestoDaTelaInicial
        mentoradaId={dados.mentoradaId}
        encontros={dados.encontros}
        areas={dados.areas}
        projetos={dados.projetos}
        tarefasDeExemplo={dados.tarefas}
        tarefas={tarefas}
      />
    </div>
  );
}

/**
 * Os três anéis do topo: tutorias do ciclo, encontros com a Fernanda e
 * tarefas.
 *
 * Peça própria porque é a parte que a área consegue responder depressa, sem
 * esperar o mapa do negócio, que é a leitura mais cara da tela.
 */
export function Medidores({
  mentoradaId,
  tutorias,
  horas,
  tarefas,
  seletor,
  comTutorias = true,
  palavra = 'mentoria',
}: {
  mentoradaId: string;
  tutorias: DadosDaTelaInicial['tutorias'];
  /**
   * O produto dela tem HUB? Sem tutoria, o anel ficaria em 0/0 dizendo que
   * falta alguma coisa que nunca foi combinada, então ele sai e os outros dois
   * dividem a largura.
   */
  comTutorias?: boolean;
  /** "mentoria" ou "consultoria", conforme o produto dela. */
  palavra?: 'consultoria' | 'mentoria';
  horas: DadosDaTelaInicial['horas'];
  /** Quantas tarefas são e quantas já estão feitas. */
  tarefas: { total: number; feitas: number };
  seletor?: React.ReactNode;
}) {
  const aFazer = Math.max(tarefas.total - tarefas.feitas, 0);

  return (
    <Cartao className="flex flex-col justify-center gap-4">
      {seletor ? <div className="flex justify-end">{seletor}</div> : null}
      <ul className={`grid w-full gap-5 ${comTutorias ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
        {comTutorias ? (
          <li>
            <Medidor
              preenchido={tutorias.total > 0 ? (tutorias.feitas / tutorias.total) * 100 : 0}
              dentro={`${tutorias.feitas}/${tutorias.total}`}
              rotulo="Tutorias do ciclo"
              legenda={[
                `${tutorias.feitas} realizadas`,
                `${Math.max(tutorias.total - tutorias.feitas, 0)} a realizar`,
              ]}
              href={`/mentoradas/${mentoradaId}/processo#sessoes`}
            />
          </li>
        ) : null}
        <li>
          <Medidor
            preenchido={horas.usado}
            dentro={horas.dentro}
            rotulo={horas.rotulo}
            legenda={horas.legenda}
            href={`/mentoradas/${mentoradaId}/processo#horas`}
          />
        </li>
        <li>
          <Medidor
            preenchido={tarefas.total > 0 ? (tarefas.feitas / tarefas.total) * 100 : 0}
            dentro={`${tarefas.feitas}/${tarefas.total}`}
            rotulo={`Tarefas da ${palavra}`}
            legenda={[`${tarefas.feitas} ${tarefas.feitas === 1 ? 'feita' : 'feitas'}`, `${aFazer} a fazer`]}
            href="#tarefas"
          />
        </li>
      </ul>
    </Cartao>
  );
}

/** O que vem depois do topo: encontros, tarefas, mapa e projetos. */
export function RestoDaTelaInicial({
  mentoradaId,
  encontros,
  areas,
  projetos,
  tarefasDeExemplo,
  tarefas,
  comHub = true,
}: {
  mentoradaId: string;
  /** O HUB faz parte do produto dela? Muda o convite lá embaixo. */
  comHub?: boolean;
  encontros: DadosDaTelaInicial['encontros'];
  areas: DadosDaTelaInicial['areas'];
  projetos: DadosDaTelaInicial['projetos'];
  /** Só a prévia usa: a lista de verdade vem em `tarefas`. */
  tarefasDeExemplo?: DadosDaTelaInicial['tarefas'];
  tarefas?: React.ReactNode;
}) {
  const exemplo = tarefasDeExemplo ?? [];
  const pendentes = exemplo.filter((t) => !t.feita).length;

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-2">
        <Cartao>
          <Rotulo>Próximos encontros</Rotulo>
          {encontros.length === 0 ? (
            <p className="py-4 text-sm text-texto-suave">Nada marcado por enquanto.</p>
          ) : (
            <ul className="divide-y divide-borda/60">
              {encontros.map((e) => (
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
              {exemplo.filter((t) => !t.feita).map((t) => (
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

      {areas.length > 0 ? (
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

          <MapaEmMiniatura areas={areas} href={`/mentoradas/${mentoradaId}/mapa`} />
        </Cartao>
      ) : null}

      {projetos.length > 0 ? (
        <Cartao>
          <div className="mb-3">
            <Rotulo>Projetos em andamento</Rotulo>
          </div>
          <Projetos projetos={projetos} areas={areas} />
        </Cartao>
      ) : null}

      <Convite hubHref={`/mentoradas/${mentoradaId}/tutorias`} comHub={comHub} />
    </>
  );
}

/** A fileira de cima: a frase à esquerda, os medidores à direita. */
export const PRIMEIRA_FILEIRA = 'grid gap-5 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.85fr)] lg:items-stretch';

/**
 * A saudação: o nome dela, a frase da marca e o período da mentoria.
 *
 * É a única parte da tela inicial que não depende do controle — tudo isto já
 * veio junto com a mentorada. Por isso é peça separada: enquanto o resto
 * carrega, ela já aparece.
 */
export function Saudacao({
  mentoradaId,
  nome,
  contrato,
  editavel = false,
  demonstracao = false,
}: {
  mentoradaId: string;
  /** O nome inteiro: a saudação mostra só o primeiro, o campo traz todo. */
  nome: string;
  contrato: DadosDaTelaInicial['contrato'];
  /** O lápis ao lado do nome. */
  editavel?: boolean;
  /** Na prévia o campo abre e fecha, mas não grava. */
  demonstracao?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col justify-center">
      <NomeDaCliente
        mentoradaId={mentoradaId}
        nome={nome}
        editavel={editavel}
        demonstracao={demonstracao}
      />
      <p className="mt-3 border-l-2 border-destaque pl-3 text-sm text-texto-suave">
        Aqui, dinheiro, negócio e líder caminham juntos.
      </p>

      {/* O período da mentoria, discreto: não é o que ela veio ler, mas é
          a pergunta que aparece sozinha no meio do ano. */}
      <PeriodoDoContrato contrato={contrato} />
    </div>
  );
}

/** O cinza das peças que ainda não chegaram. */
const VAZIO = 'animate-pulse rounded-lg bg-superficie-2/70';

/**
 * Os medidores enquanto o controle responde.
 *
 * Tem a forma dos anéis de verdade. Antes a tela inteira era um retângulo
 * cinza, e aquilo não parecia espera: parecia defeito.
 */
export function MedidoresCarregando() {
  return (
    // `Cartao` não repassa atributos soltos, então quem avisa a espera aqui é
    // o texto escondido lá embaixo, e não um aria-busy que se perderia.
    <Cartao className="flex flex-col justify-center gap-4">
      <ul className="grid w-full gap-5 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <li key={i} className="flex items-center gap-3">
            <span aria-hidden className="size-[5rem] shrink-0 animate-pulse rounded-full bg-superficie-2/70" />
            <span className="block min-w-0 flex-1 space-y-2">
              <span aria-hidden className={`block h-3 w-full ${VAZIO}`} />
              <span aria-hidden className={`block h-2.5 w-4/5 ${VAZIO}`} />
              <span aria-hidden className={`block h-2.5 w-3/5 ${VAZIO}`} />
            </span>
          </li>
        ))}
      </ul>
      <span className="sr-only">Carregando os seus números…</span>
    </Cartao>
  );
}

/** Os cartões de baixo enquanto o controle responde. */
export function RestoCarregando() {
  return (
    <div className="space-y-4" aria-busy="true">
      <div className="grid gap-4 lg:grid-cols-2">
        {['Próximos encontros', 'Suas tarefas'].map((titulo) => (
          <Cartao key={titulo}>
            <Rotulo>{titulo}</Rotulo>
            <ul className="mt-3 space-y-3">
              {[0, 1, 2].map((i) => (
                <li key={i} aria-hidden className={`h-11 ${VAZIO}`} />
              ))}
            </ul>
          </Cartao>
        ))}
      </div>

      <Cartao>
        <Rotulo>Seu mapa do negócio</Rotulo>
        <div aria-hidden className={`mt-3 h-40 ${VAZIO}`} />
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
