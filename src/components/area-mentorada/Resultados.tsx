'use client';

import { useState } from 'react';
import Link from 'next/link';
import { TrendingUp } from 'lucide-react';
import { percentual, reais } from '@/lib/formato';
import { reaisCompacto } from '@/lib/formato';
import { escala } from './escala';
import { CelulaValor } from './VisaoMensal';
import type { CampoEditavelDoMes } from '@/lib/notion/gestao';

/**
 * Os resultados financeiros num bloco só.
 *
 * Antes eram seis cartões: faturamento mensal, trimestral e anual, e os mesmos
 * três do lucro. O mesmo número três vezes, em três molduras, debaixo de um
 * título que repetia a palavra ("Faturamento > Faturamento mensal").
 *
 * Aqui o recorte é um botão, não um cartão. As duas séries convivem no mesmo
 * gráfico porque as duas são em reais — misturar unidades no mesmo eixo é o
 * erro clássico deste tipo de painel, e por isso a margem fica de fora, como
 * número.
 *
 * O gráfico tem proporção fixa: a altura acompanha a largura. Sem isso ele
 * vira uma tira comprida e vazia em tela grande, que foi o que motivou a
 * mudança.
 */
export type PontoDoPeriodo = {
  rotulo: string;
  faturamento: number | null;
  lucro: number | null;
  /**
   * Só nos meses: a linha do controle e os dois números que são digitados lá.
   * O lucro não entra porque é conta — faturamento menos despesas menos
   * investimento —, e deixar editar os dois lados criaria duas verdades.
   */
  id?: string;
  despesas?: number | null;
  investimento?: number | null;
};

export type DadosDeResultados = {
  /** O ano em foco, só para o rótulo. */
  ano: string;
  meses: PontoDoPeriodo[];
  trimestres: PontoDoPeriodo[];
  anos: PontoDoPeriodo[];
  resumo: {
    faturamento: number | null;
    lucro: number | null;
    /** Fração: 0,25 = 25%. */
    margem: number | null;
    melhorMes: { rotulo: string; valor: number } | null;
  };
};

const RECORTES = [
  { chave: 'meses', rotulo: 'Mês' },
  { chave: 'trimestres', rotulo: 'Trimestre' },
  { chave: 'anos', rotulo: 'Ano' },
] as const;

type Recorte = (typeof RECORTES)[number]['chave'];

const SERIES = [
  { chave: 'faturamento', rotulo: 'Faturamento', cor: 'var(--serie-faturamento)' },
  { chave: 'lucro', rotulo: 'Lucro', cor: 'var(--serie-lucro)' },
] as const;

export function Resultados({
  dados,
  seletorDeAno,
  mentoradaId,
  detalheHref,
}: {
  dados: DadosDeResultados;
  /** Os botões de ano, no cabeçalho do bloco. Sem eles fica só o ano escrito. */
  seletorDeAno?: React.ReactNode;
  /**
   * Com o id, a tabela dos meses aceita digitar: faturamento, despesas e
   * investimento vão para o controle, e lucro, trimestre e ano se refazem lá,
   * como já se refaziam antes do app existir. Sem id, é só leitura.
   */
  mentoradaId?: string;
  /** Para onde vai quem quer o mês inteiro: resgate, caixa, pessoal e negócio. */
  detalheHref?: string;
}) {
  const [recorte, setRecorte] = useState<Recorte>('meses');
  const [tabela, setTabela] = useState(false);

  const pontos = dados[recorte];
  // Só o mês é digitado. Trimestre e ano são somas dele, e um número somado
  // não se edita: muda-se a parcela.
  const editavel = Boolean(mentoradaId) && recorte === 'meses';

  return (
    <section className="min-w-0 rounded-2xl border border-borda bg-superficie p-5 sm:p-6">
      <div className="mb-4 flex min-h-9 flex-wrap items-center justify-between gap-3">
        <h3 className="display flex items-center gap-2 text-xl leading-snug italic text-marca">
          <TrendingUp aria-hidden size={17} strokeWidth={1.8} className="shrink-0" />
          Resultados
        </h3>
        {/* Na visão por ano os botões sairiam sobrando: ali os anos são o
            próprio gráfico, e escolher um não mudaria nada. */}
        {recorte === 'anos'
          ? null
          : (seletorDeAno ?? <span className="text-xs text-texto-suave tabular-nums">{dados.ano}</span>)}
      </div>

      <Resumo resumo={dados.resumo} />

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        {/* Os filtros numa linha só, acima do gráfico. */}
        <div role="tablist" aria-label="Período" className="flex gap-1">
          {RECORTES.map((r) => (
            <button
              key={r.chave}
              type="button"
              role="tab"
              aria-selected={r.chave === recorte}
              onClick={() => setRecorte(r.chave)}
              className={`rounded-lg px-3 py-1.5 text-xs transition ${
                r.chave === recorte
                  ? 'bg-marca font-medium text-marca-contraste'
                  : 'border border-borda text-texto-suave hover:bg-fundo hover:text-texto'
              }`}
            >
              {r.rotulo}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-4">
          {/* Com duas séries a legenda é obrigatória: cor sozinha não identifica. */}
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-texto-suave">
            {SERIES.map((s) => (
              <li key={s.chave} className="flex items-center gap-1.5">
                <span aria-hidden className="size-2.5 rounded-[3px]" style={{ background: s.cor }} />
                {s.rotulo}
              </li>
            ))}
          </ul>

          {detalheHref ? (
            <Link href={detalheHref} className="text-[12px] text-texto-suave underline transition hover:text-marca">
              ver em detalhe
            </Link>
          ) : null}

          <button
            type="button"
            onClick={() => setTabela((t) => !t)}
            aria-pressed={tabela}
            className="text-[12px] text-texto-suave underline transition hover:text-marca"
          >
            {tabela ? 'ver o gráfico' : editavel ? 'editar os números' : 'ver os números'}
          </button>
        </div>
      </div>

      <div className="mt-4">
        {tabela ? (
          <Tabela pontos={pontos} mentoradaId={editavel ? mentoradaId : undefined} />
        ) : (
          <Grafico pontos={pontos} />
        )}
      </div>
    </section>
  );
}

/**
 * A linha de números do ano.
 *
 * Para "quanto foi" um número lê melhor que uma barra: o gráfico responde
 * "como variou", que é outra pergunta.
 */
function Resumo({ resumo }: { resumo: DadosDeResultados['resumo'] }) {
  const itens = [
    { rotulo: 'Faturamento no ano', valor: resumo.faturamento === null ? null : reais(resumo.faturamento) },
    { rotulo: 'Lucro no ano', valor: resumo.lucro === null ? null : reais(resumo.lucro) },
    { rotulo: 'Margem', valor: resumo.margem === null ? null : percentual(resumo.margem) },
    {
      rotulo: 'Melhor mês',
      valor: resumo.melhorMes ? resumo.melhorMes.rotulo : null,
      nota: resumo.melhorMes ? reais(resumo.melhorMes.valor) : undefined,
    },
  ];

  return (
    <ul className="grid gap-3 border-t border-borda pt-4 sm:grid-cols-2 lg:grid-cols-4">
      {itens.map((i) => (
        <li key={i.rotulo}>
          <p className="text-[11px] tracking-[0.1em] text-texto-suave uppercase">{i.rotulo}</p>
          <p className="display mt-1 text-2xl leading-none text-marca tabular-nums">
            {i.valor ?? <span className="text-base text-texto-suave">sem dados</span>}
          </p>
          {i.nota ? <p className="mt-1 text-[12px] text-texto-suave tabular-nums">{i.nota}</p> : null}
        </li>
      ))}
    </ul>
  );
}

/**
 * Barras agrupadas, duas por período.
 *
 * Faturamento e lucro são os dois em reais, então dividem o mesmo eixo. Um
 * segundo eixo faria o lucro parecer do tamanho do faturamento, que é a
 * mentira mais comum destes painéis.
 */
function Grafico({ pontos }: { pontos: PontoDoPeriodo[] }) {
  const [emFoco, setEmFoco] = useState<number | null>(null);

  const valores = pontos.flatMap((p) => [p.faturamento, p.lucro]);
  const temAlgo = valores.some((v) => v !== null && v !== 0);
  const { min, max, marcas } = escala(valores);
  const faixa = max - min || 1;
  const altura = (v: number) => (Math.abs(v) / faixa) * 100;
  // Poucos períodos, barras mais largas: quatro fitas finas perdidas num
  // cartão largo leem pior do que quatro colunas.
  const largura = pontos.length > 8 ? 'max-w-5' : pontos.length > 4 ? 'max-w-8' : 'max-w-14';
  const base = ((0 - min) / faixa) * 100;

  if (!temAlgo) {
    return (
      <div className="flex aspect-[16/6] min-h-44 items-center justify-center rounded-xl border border-dashed border-borda">
        <span className="rounded-full border border-borda bg-superficie px-3 py-1 text-xs text-texto-suave">
          Sem dados ainda
        </span>
      </div>
    );
  }

  return (
    <div className="flex gap-3">
      {/* Rótulo curto ("R$ 75 mil"): o valor cheio não cabe e quebraria em
          duas linhas em cima da marca. */}
      <ul className="relative aspect-[2/6] min-h-44 w-[4.5rem] shrink-0 text-right text-[10px] whitespace-nowrap text-texto-suave tabular-nums">
        {marcas.map((m) => (
          <li
            key={m}
            className="absolute right-0 -translate-y-1/2"
            style={{ top: `${100 - ((m - min) / faixa) * 100}%` }}
          >
            {reaisCompacto(m)}
          </li>
        ))}
      </ul>

      <div className="min-w-0 flex-1">
        {/* A proporção é fixa: em tela larga o gráfico cresce em altura junto
            com a largura, em vez de virar uma tira. */}
        <div className="relative aspect-[16/6] min-h-44">
          {marcas.map((m) => (
            <span
              key={m}
              aria-hidden
              className="absolute inset-x-0 border-t border-borda/70"
              style={{ top: `${100 - ((m - min) / faixa) * 100}%` }}
            />
          ))}

          <ul className="absolute inset-0 flex items-stretch">
            {pontos.map((p, i) => (
              <li
                key={p.rotulo}
                className="relative flex flex-1 items-end justify-center gap-[2px] px-[2px]"
                onMouseEnter={() => setEmFoco(i)}
                onMouseLeave={() => setEmFoco(null)}
                onFocus={() => setEmFoco(i)}
                onBlur={() => setEmFoco(null)}
                tabIndex={0}
                aria-label={`${p.rotulo}: faturamento ${reais(p.faturamento) || 'sem dados'}, lucro ${reais(p.lucro) || 'sem dados'}`}
              >
                {emFoco === i ? (
                  <span aria-hidden className="absolute inset-0 rounded-md bg-marca/5" />
                ) : null}

                {SERIES.map((s) => {
                  const v = p[s.chave];
                  if (v === null) return <span key={s.chave} className={`w-full ${largura}`} />;
                  const negativo = v < 0;
                  return (
                    <span
                      key={s.chave}
                      aria-hidden
                      className={`relative w-full ${largura} ${negativo ? 'rounded-b-[4px]' : 'rounded-t-[4px]'}`}
                      style={{
                        background: s.cor,
                        height: `${altura(v)}%`,
                        marginBottom: negativo ? `calc(${base}% - ${altura(v)}%)` : `${base}%`,
                      }}
                    >
                      {/* O valor escrito em cima da barra. Em tinta de texto,
                          nunca na cor da série: cor é da marca, número é
                          número. Compacto porque o eixo já diz que é real. */}
                      <span
                        className={`absolute inset-x-0 text-center text-[9.5px] leading-none whitespace-nowrap text-texto-suave tabular-nums ${
                          negativo ? 'top-full mt-1' : 'bottom-full mb-1'
                        }`}
                      >
                        {curto(v)}
                      </span>
                    </span>
                  );
                })}

                {emFoco === i ? <Dica ponto={p} /> : null}
              </li>
            ))}
          </ul>
        </div>

        <ul className="mt-2 flex">
          {pontos.map((p) => (
            <li key={p.rotulo} className="flex-1 truncate text-center text-[10.5px] text-texto-suave">
              {p.rotulo}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** "38 mil", "1,2 mi", "940": o número sem o "R$", que o eixo já diz. */
function curto(v: number): string {
  const a = Math.abs(v);
  const n = (x: number) => x.toLocaleString('pt-BR', { maximumFractionDigits: a >= 1_000_000 ? 1 : 0 });
  if (a >= 1_000_000) return `${n(v / 1_000_000)} mi`;
  if (a >= 1_000) return `${n(v / 1_000)} mil`;
  return n(v);
}

/** O balão de valores do período sob o cursor. */
function Dica({ ponto }: { ponto: PontoDoPeriodo }) {
  return (
    <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 -translate-x-1/2 rounded-lg border border-borda bg-superficie px-3 py-2 text-left shadow-[var(--sombra)]">
      <span className="block text-[11px] font-medium whitespace-nowrap">{ponto.rotulo}</span>
      {SERIES.map((s) => (
        <span key={s.chave} className="mt-1 flex items-center gap-1.5 text-[11px] whitespace-nowrap text-texto-suave">
          <span aria-hidden className="size-2 rounded-[2px]" style={{ background: s.cor }} />
          {s.rotulo}
          <span className="ml-auto pl-3 text-texto tabular-nums">{reais(ponto[s.chave]) || '—'}</span>
        </span>
      ))}
    </span>
  );
}

/**
 * Os mesmos números em tabela: para conferir, para quem lê com leitor de tela
 * e, nos meses, para digitar.
 *
 * Com `mentoradaId`, as três colunas que o controle recebe digitadas viram
 * campos; o lucro fica cinza ao lado, porque quem o escreve é a conta.
 */
function Tabela({ pontos, mentoradaId }: { pontos: PontoDoPeriodo[]; mentoradaId?: string }) {
  const colunas: { chave: CampoEditavelDoMes; rotulo: string; valor: (p: PontoDoPeriodo) => number | null }[] = [
    { chave: 'faturamento', rotulo: 'Faturamento', valor: (p) => p.faturamento },
    { chave: 'despesas', rotulo: 'Despesas', valor: (p) => p.despesas ?? null },
    { chave: 'investimento', rotulo: 'Investimento', valor: (p) => p.investimento ?? null },
  ];

  return (
    <div className="overflow-x-auto rounded-xl border border-borda">
      {mentoradaId ? (
        <p className="border-b border-borda px-4 py-2 text-[12px] text-texto-suave">
          Clique num número para editar. O lucro, o trimestre e o ano se refazem sozinhos.
        </p>
      ) : null}

      <table className="w-full text-[13px]">
        <thead>
          <tr className="border-b border-borda text-left">
            <th className="rotulo px-4 py-2.5 text-[11px] font-normal text-texto-suave">Período</th>
            {(mentoradaId ? colunas.map((c) => c.rotulo) : SERIES.map((s) => s.rotulo)).map((r) => (
              <th key={r} className="rotulo px-4 py-2.5 text-right text-[11px] font-normal text-texto-suave">
                {r}
              </th>
            ))}
            <th className="rotulo px-4 py-2.5 text-right text-[11px] font-normal text-texto-suave">
              {mentoradaId ? 'Lucro (calculado)' : ''}
            </th>
          </tr>
        </thead>
        <tbody>
          {pontos.map((p) => (
            <tr key={p.rotulo} className="border-b border-borda/60 last:border-0">
              <td className="px-4 py-2">{p.rotulo}</td>

              {mentoradaId && p.id
                ? colunas.map((c) => (
                    <td key={c.chave} className="px-4 py-1.5 text-right">
                      <CelulaValor
                        mentoradaId={mentoradaId}
                        mesId={p.id!}
                        campo={c.chave}
                        valor={c.valor(p)}
                        rotulo={`${c.rotulo} de ${p.rotulo}`}
                      />
                    </td>
                  ))
                : null}

              {mentoradaId && !p.id
                ? colunas.map((c) => (
                    <td key={c.chave} className="px-4 py-2 text-right text-texto-suave">
                      —
                    </td>
                  ))
                : null}

              {mentoradaId
                ? null
                : SERIES.map((s) => (
                    <td key={s.chave} className="px-4 py-2 text-right tabular-nums">
                      {reais(p[s.chave]) || '—'}
                    </td>
                  ))}

              <td className="px-4 py-2 text-right tabular-nums text-texto-suave">
                {mentoradaId ? reais(p.lucro) || '—' : ''}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
