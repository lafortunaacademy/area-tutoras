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

/**
 * Várias linhas num bloco só, sem ponto final em nenhuma, são uma lista de
 * tópicos: cada uma ganha o marcador. Frases terminadas em ponto ficam como
 * estão, e a linha que termina em ":" é a chamada da lista.
 */
function emTopicos(partes: string[]): string {
  const limpas = partes.map((p) => p.trim()).filter(Boolean);
  if (limpas.length < 2 || limpas.some((p) => /[.!?]$/.test(p))) return limpas.join('\n');
  return limpas.map((p) => (p.endsWith(':') ? p : `• ${p.replace(/^[-•*]\s*/, '')}`)).join('\n');
}

/** Tabela e base de dentro da página têm nome, mas não têm texto para mostrar aqui. */
const SEM_TEXTO = new Set(['table', 'child_database', 'child_page']);

/** O texto de um bloco e de tudo que há dentro dele, um parágrafo por linha. */
function linhas(b: BlocoSimples): string[] {
  if (SEM_TEXTO.has(b.tipo)) return [];
  const item = b.tipo === 'bulleted_list_item' || b.tipo === 'numbered_list_item';
  const texto = item ? b.texto.trim() : emTopicos(b.texto.split('\n'));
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

export type ItemDoCardapio = {
  nome: string;
  detalhes: { titulo: string; texto: string }[];
  /** Os nomes das colunas de marcar que estão com "sim". */
  etiquetas: string[];
};

export type Secao = { titulo: string; texto: string; cardapio?: ItemDoCardapio[] };

/**
 * As linhas de uma tabela do cardápio. A primeira linha é o cabeçalho e a
 * primeira coluna é o nome; "sim" vira etiqueta, "não" e célula vazia somem.
 */
function itensDaTabela(tabela: BlocoSimples): ItemDoCardapio[] {
  const [cabecalho, ...linhasDaTabela] = tabela.filhos;
  const colunas = cabecalho?.celulas ?? [];
  return linhasDaTabela.flatMap((l) => {
    const [nome = '', ...resto] = (l.celulas ?? []).map((c) => c.trim());
    if (!nome) return [];
    const item: ItemDoCardapio = { nome, detalhes: [], etiquetas: [] };
    resto.forEach((valor, i) => {
      const coluna = (colunas[i + 1] ?? '').trim();
      if (valor === 'sim') item.etiquetas.push(coluna);
      else if (valor && valor !== 'não') item.detalhes.push({ titulo: coluna, texto: emTopicos(valor.split('\n')) });
    });
    return [item];
  });
}

const tabelas = (blocos: BlocoSimples[]): BlocoSimples[] =>
  blocos.flatMap((b) => (b.tipo === 'table' ? [b] : tabelas(b.filhos)));

function caixas(blocos: BlocoSimples[]): Secao[] {
  return blocos.flatMap((b) => {
    // Tabela fora de qualquer caixa: é o cardápio solto na página.
    if (b.tipo === 'table') {
      const cardapio = itensDaTabela(b);
      return cardapio.length ? [{ titulo: 'Cardápio', texto: '', cardapio }] : [];
    }
    if (b.tipo !== 'callout' || b.filhos.some((f) => f.tipo === 'callout')) return caixas(b.filhos);
    const [titulo = '', ...resto] = b.texto.split('\n');
    const texto = [emTopicos(resto), ...b.filhos.flatMap(linhas)].filter(Boolean).join('\n\n');
    const cardapio = tabelas(b.filhos).flatMap(itensDaTabela);
    if (!titulo.trim() || (!texto && !cardapio.length)) return [];
    const secao: Secao = { titulo: titulo.trim().replace(/:$/, ''), texto };
    return [cardapio.length ? { ...secao, cardapio } : secao];
  });
}

/**
 * As caixas da página da tutora, na ordem em que a web as mostra ("Visão", "O
 * que não é", "Cardápio"…). As internas já saíram em `tutoraDoHub`.
 */
export function secoesDaTutora(blocos: BlocoSimples[]): Secao[] {
  const achadas = caixas(blocos);
  const visao = textoDaVisao(blocos);
  // A Visão escrita como cabeçalho solto não é caixa, mas entra do mesmo jeito.
  return visao && !achadas.some((s) => semAcento(s.titulo) === 'visao')
    ? [{ titulo: 'Visão', texto: visao }, ...achadas]
    : achadas;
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
