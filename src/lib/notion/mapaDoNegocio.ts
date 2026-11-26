import 'server-only';
import { cache } from 'react';
import { getBlockChildren, type NotionBlock } from './client';
import { primeiraPalavra } from '@/lib/coresDasAreas';
import { normalizarId } from './carteira';

/**
 * O mapa da cliente.
 *
 * Desde o modelo de 2027 ele não é mais uma base: mora dentro da página da
 * própria cliente, em "Planejamento estratégico > Mapa da cliente". Cada área
 * é um toggle, e dentro dele sempre as mesmas partes — cenário atual, gargalo,
 * objetivos, projetos e próximas ações.
 *
 * A leitura é por blocos, e não por consulta: é mais lenta do que ler uma
 * base, mas é onde a equipe escreve. Um mapa que mora no lugar onde se
 * trabalha é um mapa que fica atualizado.
 *
 * A ordem e a largura vêm do próprio Notion: Líder sozinha na linha de cima,
 * as outras seis em duas fileiras de três. Mudou lá, muda aqui.
 */
export type AreaDoMapa = {
  /** O id do bloco do título: serve de chave, nada mais. */
  id: string;
  nome: string;
  /** Como ela foi posta na página: sozinha na linha, ou uma de três. */
  largura: 'cheia' | 'terco';
  /** Cada parte vem em linhas, do jeito que foi escrita. */
  cenario: string[];
  gargalo: string[];
  objetivos: string[];
  acoes: string[];
};

/** Mantido para o resto do app continuar chamando a área de "área do negócio". */
export type AreaDoNegocio = AreaDoMapa;

const semAcento = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase();

function texto(bloco: NotionBlock): string {
  const corpo = bloco[bloco.type] as { rich_text?: { plain_text?: string }[] } | undefined;
  return (corpo?.rich_text ?? [])
    .map((t) => t.plain_text ?? '')
    .join('')
    .trim();
}

/** Os rótulos que separam as partes dentro de uma área. */
type Chave = 'cenario' | 'gargalo' | 'objetivos' | 'projetos' | 'acoes';

const PARTES: { chave: Chave; rotulos: string[] }[] = [
  { chave: 'cenario', rotulos: ['cenario atual', 'cenario'] },
  { chave: 'gargalo', rotulos: ['gargalo', 'gargalos', 'gargalo identificado'] },
  { chave: 'objetivos', rotulos: ['objetivos', 'objetivo'] },
  { chave: 'projetos', rotulos: ['projetos', 'projeto'] },
  { chave: 'acoes', rotulos: ['proximas acoes'] },
];

function qualParte(linha: string): Chave | null {
  const limpo = semAcento(linha);
  if (!limpo) return null;
  return PARTES.find((p) => p.rotulos.includes(limpo))?.chave ?? null;
}

/**
 * O conteúdo de uma área, repartido pelos rótulos.
 *
 * O Notion não agrupa: os rótulos e o texto deles são todos irmãos. Então a
 * leitura é sequencial — ao encontrar um rótulo, o que vier depois pertence a
 * ele, até o próximo.
 */
async function partesDaArea(headingId: string) {
  const filhos = await getBlockChildren(headingId);
  const partes: Record<Chave, string[]> = {
    cenario: [],
    gargalo: [],
    objetivos: [],
    projetos: [],
    acoes: [],
  };

  let atual: Chave | null = null;
  for (const b of filhos) {
    // A base embutida de projetos é uma visualização: a API não lê as linhas
    // dela, e os projetos vêm da base central.
    if (b.type === 'child_database' || b.type === 'unsupported') continue;

    const linha = texto(b);
    const rotulo = qualParte(linha);
    if (rotulo) {
      atual = rotulo;
      continue;
    }
    if (atual && linha) partes[atual].push(linha);
  }

  return partes;
}

/** A área de um toggle, com o nome e o conteúdo. */
async function areaDoToggle(heading: NotionBlock, largura: AreaDoMapa['largura']): Promise<AreaDoMapa | null> {
  const nome = texto(heading);
  if (!nome) return null;

  const partes = heading.has_children
    ? await partesDaArea(heading.id)
    : { cenario: [], gargalo: [], objetivos: [], projetos: [], acoes: [] };

  return {
    id: heading.id,
    nome,
    largura,
    cenario: partes.cenario,
    gargalo: partes.gargalo,
    objetivos: partes.objetivos,
    acoes: partes.acoes,
  };
}

/** Dentro de uma caixa há um título de área; é ele que interessa. */
async function tituloDaCaixa(caixa: NotionBlock): Promise<NotionBlock | null> {
  if (!caixa.has_children) return null;
  const filhos = await getBlockChildren(caixa.id);
  return filhos.find((f) => f.type.startsWith('heading_')) ?? null;
}

/** A caixa do mapa: o bloco logo abaixo de "Planejamento estratégico". */
async function caixaDoMapa(mentoradaId: string): Promise<NotionBlock | null> {
  const topo = await getBlockChildren(normalizarId(mentoradaId));

  for (let i = 0; i < topo.length; i++) {
    const b = topo[i];
    if (b.type !== 'callout' || !b.has_children) continue;
    const filhos = await getBlockChildren(b.id);
    if (filhos.some((f) => f.type.startsWith('heading_') && semAcento(texto(f)) === 'mapa da cliente')) {
      return b;
    }
  }

  return null;
}

export const mapaDoNegocio = cache(async (mentoradaId: string): Promise<AreaDoMapa[]> => {
  const caixa = await caixaDoMapa(mentoradaId);
  if (!caixa) return [];

  const dentro = await getBlockChildren(caixa.id);
  const areas: AreaDoMapa[] = [];

  for (const b of dentro) {
    // Uma caixa solta é uma área de linha inteira (a Líder).
    if (b.type === 'callout') {
      const titulo = await tituloDaCaixa(b);
      if (titulo) {
        const area = await areaDoToggle(titulo, 'cheia');
        if (area) areas.push(area);
      }
      continue;
    }

    // Uma fileira de colunas são três áreas lado a lado.
    if (b.type === 'column_list') {
      const colunas = await getBlockChildren(b.id);
      const daFileira = await Promise.all(
        colunas.map(async (coluna) => {
          const [caixaDaColuna] = await getBlockChildren(coluna.id);
          if (!caixaDaColuna) return null;
          const titulo =
            caixaDaColuna.type === 'callout'
              ? await tituloDaCaixa(caixaDaColuna)
              : caixaDaColuna.type.startsWith('heading_')
                ? caixaDaColuna
                : null;
          return titulo ? areaDoToggle(titulo, 'terco') : null;
        }),
      );
      areas.push(...daFileira.filter((a): a is AreaDoMapa => a !== null));
    }
  }

  return areas;
});

/** Os nomes dos projetos de cada área, pelo id dela. */
export function projetosPorArea(
  areas: AreaDoMapa[],
  projetos: { id: string; nome: string; area: string }[],
): Record<string, string[]> {
  const porArea: Record<string, string[]> = {};

  for (const area of areas) {
    const ligados = projetos.filter(
      (p) => p.area.trim() !== '' && primeiraPalavra(p.area) === primeiraPalavra(area.nome),
    );
    if (ligados.length > 0) porArea[area.id] = ligados.map((p) => p.nome);
  }

  return porArea;
}
