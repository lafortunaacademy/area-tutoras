/**
 * O que as telas do app mostram, montado a partir das mesmas leituras da web —
 * sem dependências pesadas, para poder ser testado sozinho. As contas repetem
 * as de `mentoradas/[mentoradaId]/secoes.tsx`.
 */
import { anoSelecionado, anosDisponiveis } from '@/components/area-mentorada/financeiro';
import { MESES, TRIMESTRES } from '@/components/area-mentorada/eixos';
import type { BlocoSimples } from '@/lib/notion/blocks';
import type { GestaoDeResultados } from '@/lib/notion/gestao';

const semAcento = (t: string) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase();

const TITULOS = new Set(['heading_1', 'heading_2', 'heading_3', 'callout']);

/** O texto de um bloco e de tudo que há dentro dele, um parágrafo por linha. */
function linhas(b: BlocoSimples): string[] {
  const item = b.tipo === 'bulleted_list_item' || b.tipo === 'numbered_list_item';
  const texto = b.texto.trim();
  return [...(texto ? [item ? `• ${texto}` : texto] : []), ...b.filhos.flatMap(linhas)];
}

/**
 * A caixa "Visão" da página da tutora. Vazio quando a página não tem.
 * O título pode ser o de uma caixa (o conteúdo vem dentro dela) ou um
 * cabeçalho solto (o conteúdo vem logo depois, até o próximo título).
 */
export function textoDaVisao(blocos: BlocoSimples[]): string {
  for (const [i, b] of blocos.entries()) {
    const [primeira = '', ...resto] = b.texto.split('\n');
    if (TITULOS.has(b.tipo) && semAcento(primeira).replace(/:$/, '') === 'visao') {
      const dentro = [...resto.map((l) => l.trim()).filter(Boolean), ...b.filhos.flatMap(linhas)];
      if (dentro.length) return dentro.join('\n\n');
      const depois = blocos.slice(i + 1);
      const fim = depois.findIndex((d) => TITULOS.has(d.tipo) || d.tipo === 'divider');
      return depois.slice(0, fim < 0 ? depois.length : fim).flatMap(linhas).join('\n\n');
    }
    const achado = textoDaVisao(b.filhos);
    if (achado) return achado;
  }
  return '';
}

/** O ciclo aberto: o pedido, se for dela; senão o mais recente dela (a lista já vem do maior para o menor). */
export function cicloDoApp(ciclos: string[], pedido?: string): string | undefined {
  return pedido && ciclos.includes(pedido) ? pedido : ciclos[0];
}

/** O card Resultados: os números do negócio no ano pedido (ou no que a web abriria). */
export function resultadosDoApp(gestao: GestaoDeResultados, pedido?: string) {
  const ano = anoSelecionado(gestao, pedido);
  const negocio = gestao.meses.filter((m) => m.ano === ano && m.categoria.toLowerCase() === 'negócio');

  const meses = MESES.map((rotulo, i) => {
    const m = negocio.find((x) => x.ordem === i + 1);
    return { rotulo, faturamento: m?.faturamento ?? null, lucro: m?.lucroComInvestimento ?? null };
  });
  const trimestres = TRIMESTRES.map((rotulo, i) => {
    const t = gestao.trimestres.find((x) => x.ano === ano && x.numero === i + 1);
    return { rotulo, faturamento: t?.faturamento ?? null, lucro: t?.lucro ?? null };
  });
  const porAno = gestao.anos.map((a) => ({ rotulo: a.ano, faturamento: a.faturamento, lucro: a.lucro }));
  const doAno = gestao.anos.find((a) => a.ano === ano);
  const melhorMes = meses.reduce<{ rotulo: string; valor: number } | null>(
    (melhor, m) =>
      m.faturamento !== null && (!melhor || m.faturamento > melhor.valor)
        ? { rotulo: m.rotulo, valor: m.faturamento }
        : melhor,
    null,
  );

  return {
    ano,
    anos: anosDisponiveis(gestao),
    resumo: {
      faturamento: doAno?.faturamento ?? null,
      lucro: doAno?.lucro ?? null,
      /** Fração: 0,25 = 25%. */
      margem: doAno?.percentualLucro ?? null,
      melhorMes,
    },
    meses,
    trimestres,
    porAno,
  };
}
