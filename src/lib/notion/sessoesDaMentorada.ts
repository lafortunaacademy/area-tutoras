import 'server-only';
import { cache } from 'react';
import {
  appendChildren,
  deleteBlock,
  enviarArquivo,
  getBlock,
  getDatabase,
  getPage,
  queryDatabase,
  updatePage,
  type NotionPage,
  type Pai,
} from './client';
import { normalizarId, type Mentorada } from './carteira';
import { resolverDatabaseId } from './resolver';
import { TEMAS_DE_TUTORIA, TUTORIA, ordenarCiclos } from './config';
import { corDaOpcao, data, numero, relationIds, texto, titulo } from './props';
import { nomesDasTutoras } from './tutora';
import { lerBlocos, type BlocoSimples } from './blocks';
import { especialidadesDasTutoras } from './hub';
import { comAsBasesDeDentro } from './pilares';
import { guardado, guardadoPor, SESSOES } from './cache';

/**
 * As sessões da mentorada, da base "Acompanhamento de clientes" — a mesma do
 * progresso da mentoria, com o mesmo recorte (ciclo atual e sessões sem ciclo).
 * Somente leitura.
 *
 * O conteúdo de cada sessão segue o modelo do Notion: callouts "Resumo da
 * sessão", "Anotações", um toggle "Transcrição da sessão", "Tarefas" e
 * "Gravação" (bloco de vídeo). É lido só quando a sessão é aberta.
 */

export type SessaoDaLista = {
  id: string;
  sessao: string;
  status: string;
  /** Cor da opção de Status no Notion, para a etiqueta sair igual. */
  corStatus: string;
  /** "2026-09-20": a realizada, se houver; senão a prevista. */
  data: string | null;
  realizada: boolean;
  tutoras: string[];
  tutoraIds: string[];
  /** Cada tutora com o id, para a foto (`/api/fotos/tutoras/<id>`). */
  equipe: { id: string; nome: string }[];
  ciclo: string;
  /** A propriedade "Sessão " do Notion: Check-in, Tutoria, Planejamento, Call SOS. */
  tipo: string;
  /** Qual etiqueta da marca o tipo usa: o nome do par de cores ("etiqueta-3"). */
  corTipo: string;
  /** Tema pela fórmula "Tutoria" ("Produto", "Conteúdo"…). */
  tema: string;
  mesPrevisto: string;
  dataPrevista: string | null;
  dataRealizada: string | null;
  /** "1h", "1h30", "30 min": a duração prevista, como está escrita no controle. */
  tempoPrevisto: string;
  /** O que a sessão durou de verdade, lançado pela equipe depois do encontro. */
  horasRealizadas: number | null;
  /** O projeto a que a tutoria pertence; `null` quando é pontual. */
  projetoId: string | null;
};

export type ConteudoDaSessao = {
  resumo: BlocoSimples[];
  anotacoes: BlocoSimples[];
  transcricao: BlocoSimples[];
  gravacao: string | null;
  /**
   * Partes que dá para editar no app: as que existem na página e só têm texto
   * simples (uma imagem ou tabela lá dentro se perderia ao regravar).
   */
  editaveis: ParteDaSessao[];
};

export type ParteDaSessao = 'resumo' | 'anotacoes' | 'transcricao' | 'gravacao';

/**
 * Maior vídeo que dá para enviar pelo app: o pedido passa pelo servidor, que
 * na hospedagem aceita até 4,5 MB. Gravação de sessão inteira fica no Drive ou
 * no YouTube, com o link aqui.
 */
export const LIMITE_DO_VIDEO = 4 * 1024 * 1024;

/**
 * Em que ano cada ciclo aconteceu.
 *
 * "Ciclo 2" não diz nada para a mentorada: ela sabe o ano em que viveu aquilo,
 * não o número que a equipe deu. O ano sai das datas das sessões do ciclo, pelo
 * ano que mais aparece — uma sessão remarcada para janeiro não muda o ano de um
 * ciclo inteiro.
 *
 * Um ciclo onde ninguém preencheu data nenhuma ainda assim ganha ano: um ciclo
 * é um ano, então ele é contado a partir do ciclo datado mais próximo. Sem
 * nenhuma data em lugar nenhum não há o que inventar, e o ciclo fica de fora —
 * quem chama é que decide o que mostrar no lugar.
 */
export function anosDosCiclos(
  sessoes: { ciclo: string; data: string | null }[],
  ciclos: string[],
): Map<string, number> {
  const numero = (c: string) => Number(c.match(/\d+/)?.[0] ?? 0);

  const medido = new Map<string, number>();
  for (const c of ciclos) {
    const porAno = new Map<number, number>();
    for (const s of sessoes) {
      if (s.ciclo !== c) continue;
      const ano = Number(s.data?.slice(0, 4));
      if (ano) porAno.set(ano, (porAno.get(ano) ?? 0) + 1);
    }
    const mais = [...porAno.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0];
    if (mais) medido.set(c, mais[0]);
  }

  const ancoras = ciclos.filter((c) => medido.has(c) && numero(c));
  if (ancoras.length === 0) return medido;

  const anos = new Map(medido);
  for (const c of ciclos) {
    if (anos.has(c) || !numero(c)) continue;
    const perto = ancoras.reduce((a, b) =>
      Math.abs(numero(b) - numero(c)) < Math.abs(numero(a) - numero(c)) ? b : a,
    );
    anos.set(c, medido.get(perto)! + (numero(c) - numero(perto)));
  }
  return anos;
}

/**
 * Todas as sessões da mentorada, de todos os ciclos, com os anos em que ela
 * teve sessões (o mais recente primeiro). Sessão sem ciclo conta no ciclo
 * atual, como no progresso da mentoria.
 */
/**
 * Guardada pela duração de uma tela só (`cache` do React).
 *
 * A mesma leitura era pedida várias vezes ao montar uma página — cada bloco
 * pedia a sua —, e cada ida ao controle custa de meio a um segundo. Agora a
 * primeira vale para todas as outras daquela tela. Nada fica guardado entre
 * cliques: o conteúdo continua sendo lido do controle a cada visita.
 */
export const sessoesPorCiclo = cache(async (mentorada: Mentorada): Promise<{ ciclos: string[]; sessoes: SessaoDaLista[] }> => {
  const dbId = await resolverDatabaseId('tutorias');
  const [linhas, nomes] = await Promise.all([
    queryDatabase(dbId, {
      filter: {
        or: mentorada.areaDaClienteIds.map((id) => ({ property: TUTORIA.mentorada, relation: { contains: id } })),
      },
      limite: 1000,
    }),
    nomesDasTutoras(),
  ]);

  const cores = await coresDosTipos();
  const sessoes = ordenar(linhas.map((p) => paraSessao(p, nomes, cores)));
  const ciclos = ordenarCiclos([...new Set(sessoes.map((s) => s.ciclo).filter(Boolean))]);
  return { ciclos, sessoes };
});

/**
 * As sessões de todas as mentoradas de uma vez, por mentorada.
 *
 * A base de tutorias inteira numa leitura só, em vez de uma consulta filtrada
 * por mentorada. São mais de mil linhas, que vêm em doze idas ao controle;
 * perguntar de uma em uma era uma ida por mentorada, e o controle atende umas
 * três por segundo. Numa tela que lê a carteira toda, a diferença é de dezenas
 * de segundos.
 *
 * Guardada por dois minutos, como as outras leituras de sessão.
 */
const sessoesPorAreaGuardadas = guardado(
  'tutorias-por-area',
  async (): Promise<Record<string, SessaoDaLista[]>> => {
    const dbId = await resolverDatabaseId('tutorias');
    const [linhas, nomes] = await Promise.all([
      queryDatabase(dbId, { limite: 2000 }),
      nomesDasTutoras(),
    ]);
    const cores = await coresDosTipos();

    // Objeto, e não Map: o que o `guardado` guarda vai e volta como JSON, e um
    // Map voltaria vazio.
    const porArea: Record<string, SessaoDaLista[]> = {};
    for (const p of linhas) {
      const sessao = paraSessao(p, nomes, cores);
      for (const area of relationIds(p, TUTORIA.mentorada)) {
        const k = normalizarId(area);
        (porArea[k] ??= []).push(sessao);
      }
    }
    return porArea;
  },
  SESSOES,
);

export async function sessoesDeTodas(
  mentoradas: Mentorada[],
): Promise<Map<string, { ciclos: string[]; sessoes: SessaoDaLista[] }>> {
  const porArea = await sessoesPorAreaGuardadas();

  const porMentorada = new Map<string, { ciclos: string[]; sessoes: SessaoDaLista[] }>();
  for (const m of mentoradas) {
    const dela = m.areaDaClienteIds.flatMap((id) => porArea[normalizarId(id)] ?? []);
    const sessoes = ordenar(dela);
    porMentorada.set(m.id, {
      ciclos: ordenarCiclos([...new Set(sessoes.map((s) => s.ciclo).filter(Boolean))]),
      sessoes,
    });
  }
  return porMentorada;
}

/**
 * As sessões de um ciclo (por padrão o atual) separadas por
 * pilar, pelas tutorias de cada um. A sessão entra pelo tema (fórmula
 * "Tutoria"); sem tema reconhecido, pela especialidade das tutoras dela.
 */
export async function sessoesDosPilares(
  mentorada: Mentorada,
  pilares: { id: string; tutorias: { nome: string }[] }[],
  /** Ciclo mostrado ("Ciclo 3"); sem ele, o mais recente. */
  cicloPedido?: string,
): Promise<Record<string, SessaoDaLista[]>> {
  const [{ sessoes }, especialidades] = await Promise.all([sessoesPorCiclo(mentorada), especialidadesDasTutoras()]);
  const ciclo = cicloPedido ?? (await cicloMaisRecente());
  const doCiclo = sessoes.filter((s) => s.ciclo === ciclo);

  const temasDoPilar = (p: (typeof pilares)[number]) =>
    TEMAS_DE_TUTORIA.filter((t) => p.tutorias.some((tu) => semAcento(tu.nome).includes(t.trecho)));
  const todosOsTemas = new Set(TEMAS_DE_TUTORIA.flatMap((t) => t.temas.map(semAcento)));

  const resultado: Record<string, SessaoDaLista[]> = {};
  for (const p of pilares) {
    const temas = temasDoPilar(p);
    const nomes = new Set(temas.flatMap((t) => t.temas.map(semAcento)));
    const areas = new Set(temas.flatMap((t) => t.especialidades.map(semAcento)));
    resultado[p.id] = doCiclo.filter((s) =>
      todosOsTemas.has(semAcento(s.tema))
        ? nomes.has(semAcento(s.tema))
        : s.tutoraIds.some((id) => (especialidades.get(normalizarId(id)) ?? []).some((e) => areas.has(semAcento(e)))),
    );
  }
  return resultado;
}

function semAcento(t: string): string {
  return t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
}

/**
 * As opções da propriedade `Ciclo` no controle, com a cor de cada uma.
 *
 * É a lista de ciclos que existem, venha a mentorada a ter sessão neles ou
 * não, e é de onde sai a cor que o Notion mostra em cada etiqueta.
 */
const opcoesDeCiclo = guardado('opcoes-de-ciclo', async (): Promise<{ nome: string; cor: string }[]> => {
  const schema = await resolverDatabaseId('tutorias').then(getDatabase);
  const prop = Object.values(schema.properties).find((p) => p.name === TUTORIA.ciclo) as
    | { select?: { options: { name: string; color?: string }[] } }
    | undefined;

  return (prop?.select?.options ?? []).map((o) => ({ nome: o.name, cor: o.color ?? 'default' }));
});

/**
 * Todos os ciclos do controle, pelas opções da propriedade `Ciclo` no Notion —
 * e não só aqueles em que a mentorada teve sessão. O mais recente vem primeiro.
 */
export async function ciclosDoControle(): Promise<string[]> {
  return ordenarCiclos((await opcoesDeCiclo()).map((o) => o.nome));
}

/**
 * A cor de cada ciclo, pelo nome, como está no controle.
 *
 * Serve para a etiqueta do ciclo ser a mesma cor em qualquer tela: a lista de
 * sessões e a lista de clientes mostram o mesmo "Ciclo 3" verde.
 */
export async function coresDosCiclos(): Promise<Record<string, string>> {
  const porNome: Record<string, string> = {};
  for (const o of await opcoesDeCiclo()) porNome[o.nome] = o.cor;
  return porNome;
}

/** O ciclo atual: o último criado no controle. */
export async function cicloMaisRecente(): Promise<string> {
  const ciclos = await ciclosDoControle().catch(() => []);
  return ciclos[0] ?? '';
}


/**
 * A ordem da lista, a mesma do controle: data prevista do mais antigo para o
 * mais novo, depois mês previsto, depois o nome da sessão.
 *
 * É a ordenação da view "Sessões" em "Acompanhamento de clientes", e por isso
 * é esta. A lista aqui e a lista lá são a mesma lista: se a ordem diverge, a
 * equipe passa a conferir uma coisa olhando para outra.
 *
 * Antes era o que falta em cima e o que já aconteceu embaixo. Lia-se bem numa
 * tela só, e desencontrava de todas as outras.
 *
 * Sem data, a sessão cai para depois das datadas e se resolve pelo mês —
 * data vazia não é data zero. Sem mês tampouco, vale o nome.
 */
function ordenar(sessoes: SessaoDaLista[]): SessaoDaLista[] {
  return [...sessoes].sort(compararSessoes);
}

/** A ordem do controle, para quem monta a própria lista de sessões. */
export function compararSessoes(a: SessaoDaLista, b: SessaoDaLista): number {
  return compararPrevistas(a, b) || compararMeses(a, b) || compararNomes(a.sessao, b.sessao);
}

/** Pela data prevista, antigo antes de novo; sem data por último. */
function compararPrevistas(a: SessaoDaLista, b: SessaoDaLista): number {
  const da = (a.dataPrevista ?? '').slice(0, 10);
  const db = (b.dataPrevista ?? '').slice(0, 10);
  if (!da && !db) return 0;
  if (!da) return 1;
  if (!db) return -1;
  return da.localeCompare(db);
}

/**
 * Pelo mês previsto, de janeiro a dezembro.
 *
 * As opções no controle são "1 | Janeiro" … "12 | Dezembro", e é o número que
 * manda: em ordem alfabética, agosto viria antes de abril. Sem mês vai para o
 * fim, como lá.
 */
function compararMeses(a: SessaoDaLista, b: SessaoDaLista): number {
  return ordemDoMes(a.mesPrevisto) - ordemDoMes(b.mesPrevisto);
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** "3 | Março" é 3. Escrito só por extenso, vale o nome. Vazio vai para o fim. */
function ordemDoMes(mes: string): number {
  if (!mes) return 99;
  const numero = mes.match(/\d{1,2}/);
  if (numero && Number(numero[0]) >= 1 && Number(numero[0]) <= 12) return Number(numero[0]);
  const i = MESES.findIndex((m) => semAcento(mes).includes(m));
  return i === -1 ? 98 : i + 1;
}



function compararNomes(a: string, b: string): number {
  return a.localeCompare(b, 'pt-BR', { numeric: true, sensitivity: 'base' });
}

/**
 * Conteúdo de uma sessão. `null` se o ID não for de uma sessão desta mentorada
 * (os dois IDs vêm do navegador).
 */
/**
 * Os blocos de dentro da sessão, guardados enquanto a página não mudar.
 *
 * Abrir um cartão é uma ida ao Notion para cada caixa de dentro: numa tutoria
 * cheia foram dez, e a mais lenta sozinha passou de um segundo. A chave leva o
 * `last_edited_time` da página junto do id, então, enquanto ninguém mexer na
 * sessão, abrir de novo não paga nada; qualquer edição, aqui ou no controle,
 * muda a chave e a leitura vem inteira. Os dois minutos são o teto, para o
 * caso de o Notion não carimbar a página numa edição lá dentro.
 */
const blocosGuardados = guardadoPor(
  'sessao-blocos',
  (chave: string) => lerBlocos(chave.split('@')[0], 2),
  SESSOES,
);

export async function conteudoDaSessao(
  mentoradaId: string,
  sessaoId: string,
): Promise<{ sessao: SessaoDaLista; blocos: BlocoSimples[] } | null> {
  const [pagina, nomes, cores] = await Promise.all([
    sessaoDaMentorada(mentoradaId, sessaoId),
    nomesDasTutoras(),
    coresDosTipos(),
  ]);
  if (!pagina) return null;

  // A página inteira, como ela está: cada sessão nasce de um modelo diferente
  // (Terapêutica, Investimentos, Produto…), então o app mostra o que houver lá.
  // Dois níveis bastam (callout -> resposta; as linhas da tabela vêm sempre) e
  // cada nível a mais é uma rodada de idas ao Notion — a sessão abria devagar.
  return {
    sessao: paraSessao(pagina, nomes, cores),
    blocos: await blocosGuardados(`${pagina.id}@${pagina.last_edited_time}`),
  };
}

export type Placar = { nome: string; total: number }[];

/**
 * Só o placar, sem o resto da página: é o que atualiza enquanto ela marca as
 * opções. Aqui as bases não são consultadas uma a uma — basta achar a base do
 * questionário e a base que conta.
 */
export async function placarDaPagina(mentoradaId: string, sessaoId: string, paginaId: string): Promise<Placar | null> {
  const sessao = await sessaoDaMentorada(mentoradaId, sessaoId);
  if (!sessao) return null;

  const pagina = await getPage(paginaId).catch(() => null);
  if (!pagina || !(await moraNaPagina(pagina.parent, sessao.id))) return null;

  return contar(await lerBlocos(pagina.id, 2));
}

/**
 * O resultado de um questionário, do jeito que o Notion já conta.
 *
 * As opções do teste de estilo apontam, por uma relação, para a base Estilos,
 * que soma num rollup quantas opções de cada estilo foram marcadas. É esse
 * placar que a tutora precisa ver — sem ele, ela teria de abrir o Notion.
 */
async function contar(blocos: BlocoSimples[]): Promise<Placar> {
  const bases: BlocoSimples[] = [];
  const procurar = (lista: BlocoSimples[]) => {
    for (const b of lista) {
      if (b.tipo === 'child_database') bases.push(b);
      procurar(b.filhos);
    }
  };
  procurar(blocos);

  // A base de verdade é a única que a API abre; as outras são visualizações
  // vinculadas dela. É nela que mora a relação para a base que conta.
  let ondeConta: string | undefined;
  for (const b of bases) {
    const esquema = await getDatabase(b.id).catch(() => null);
    const relacao = Object.values(esquema?.properties ?? {}).find((p) => p.type === 'relation') as
      | { relation?: { database_id?: string } }
      | undefined;
    ondeConta = relacao?.relation?.database_id;
    if (ondeConta) break;
  }
  if (!ondeConta) return [];

  const linhas = await queryDatabase(ondeConta, { limite: 50 }).catch(() => []);
  return linhas
    .map((p) => {
      const props = Object.values(p.properties);
      const conta = props.find((x) => x.type === 'rollup' || x.type === 'formula') as
        | { rollup?: { number?: number | null }; formula?: { number?: number | null } }
        | undefined;
      return { nome: titulo(p), total: conta?.rollup?.number ?? conta?.formula?.number ?? 0 };
    })
    .filter((e) => e.nome)
    .sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome, 'pt-BR'));
}

/**
 * Marca (ou desmarca) uma opção de resposta — uma linha de uma base de dentro
 * da sessão, como cada look do teste de estilo. `false` quando a linha não é
 * de lá ou não tem caixa de seleção.
 */
export async function marcarOpcaoDaSessao(
  mentoradaId: string,
  sessaoId: string,
  linhaId: string,
  marcado: boolean,
): Promise<boolean> {
  const sessao = await sessaoDaMentorada(mentoradaId, sessaoId);
  if (!sessao) return false;

  const linha = await getPage(linhaId).catch(() => null);
  if (!linha || !(await moraNaPagina(linha.parent, sessao.id))) return false;

  const caixa = Object.entries(linha.properties).find(([, p]) => p.type === 'checkbox')?.[0];
  if (caixa === undefined) return false;

  await updatePage(linha.id, { [caixa]: { checkbox: marcado } });
  return true;
}

/**
 * Divide as opções de um questionário entre as perguntas dele.
 *
 * No teste de estilo cada pergunta mostra a mesma base, numa visualização
 * vinculada filtrada por "Pergunta n°" — e a API não lê visualização vinculada
 * nem o filtro dela. Então o app faz a mesma conta: a base que respondeu fica
 * com as linhas da pergunta 1, a segunda visualização com as da 2, e assim por
 * diante, na ordem em que elas aparecem na página.
 */
function porPergunta(blocos: BlocoSimples[]): BlocoSimples[] {
  const bases: BlocoSimples[] = [];
  const procurar = (lista: BlocoSimples[]) => {
    for (const b of lista) {
      if (b.tipo === 'child_database') bases.push(b);
      procurar(b.filhos);
    }
  };
  procurar(blocos);

  const opcoes = bases.find((b) => b.itens?.some((i) => i.pergunta))?.itens;
  if (!opcoes || bases.length < 2) return blocos;

  bases.forEach((b, i) => {
    b.itens = opcoes.filter((o) => o.pergunta === i + 1);
  });
  return blocos;
}

/**
 * Um bloco de dentro da página de uma sessão desta mentorada — a conferência
 * que toda escrita faz antes de gravar. `null` quando o bloco não é de lá.
 */
export async function blocoDaSessao(mentoradaId: string, sessaoId: string, blocoId: string) {
  // Juntas: cada ida ao Notion que se espera sozinha atrasa o salvamento.
  const [pagina, bloco] = await Promise.all([
    sessaoDaMentorada(mentoradaId, sessaoId),
    getBlock(blocoId).catch(() => null),
  ]);
  if (!pagina || !bloco) return null;
  return (await moraNaPagina(bloco.parent, pagina.id)) ? bloco : null;
}

/**
 * O bloco pendura nessa página — passando por callouts, colunas, toggles e
 * também por páginas de dentro dela (a pré-sessão de uma tutoria é uma página
 * filha, e o que a mentorada escreve lá mora nela, não na sessão).
 */
async function moraNaPagina(pai: Pai | undefined, paginaId: string): Promise<boolean> {
  for (let salto = 0; pai && salto < 12; salto++) {
    // Linha de uma base de dentro da página (uma opção do teste de estilo):
    // sobe pela base até onde ela mora.
    if (pai.type === 'database_id') {
      if (!pai.database_id) return false;
      pai = (await getDatabase(pai.database_id).catch(() => null))?.parent;
      continue;
    }
    if (pai.type === 'page_id') {
      if (!pai.page_id) return false;
      if (normalizarId(pai.page_id) === normalizarId(paginaId)) return true;
      pai = (await getPage(pai.page_id).catch(() => null))?.parent;
      continue;
    }
    if (pai.type !== 'block_id' || !pai.block_id) return false;
    pai = (await getBlock(pai.block_id).catch(() => null))?.parent;
  }
  return false;
}

/**
 * Uma página de dentro da sessão (a pré-sessão, o teste de estilo…), lida só
 * quando alguém abre. `null` quando a página não é de lá.
 */
export async function paginaDaSessao(
  mentoradaId: string,
  sessaoId: string,
  paginaId: string,
): Promise<{ titulo: string; blocos: BlocoSimples[]; placar: Placar } | null> {
  const sessao = await sessaoDaMentorada(mentoradaId, sessaoId);
  if (!sessao) return null;

  const pagina = await getPage(paginaId).catch(() => null);
  if (!pagina || !(await moraNaPagina(pagina.parent, sessao.id))) return null;

  // As bases de dentro (as galerias do teste de estilo) vêm com as páginas
  // delas: a API não devolve as linhas junto com os blocos.
  const blocos = porPergunta(await comAsBasesDeDentro(await lerBlocos(pagina.id, 3), false));
  const placar = await contar(blocos);

  // O "Resultado do teste" no Notion é um título com outra visualização
  // vinculada embaixo, que a API não lê: ficaria um pedaço vazio da página, e
  // repetido, porque o placar calculado já entra no lugar dele no fim. Então
  // saem os dois: o quadro vazio e o título solto.
  const soTitulo = (b: BlocoSimples) => b.filhos.length === 0 && /^resultado\b/i.test(b.texto.trim());
  const quadroVazio = (b: BlocoSimples) =>
    b.filhos.length > 0 && b.filhos.every((f) => f.tipo === 'child_database' && !f.itens?.length);
  const semVazios = blocos.filter((b) => !(placar.length > 0 && (soTitulo(b) || quadroVazio(b))));

  return { titulo: titulo(pagina), blocos: semVazios, placar };
}

/** A página da sessão, só se ela for da base de sessões e estiver ligada a esta mentorada. */
async function sessaoDaMentorada(mentoradaId: string, sessaoId: string): Promise<NotionPage | null> {
  const [pagina, dbId] = await Promise.all([getPage(sessaoId).catch(() => null), resolverDatabaseId('tutorias')]);
  const dona = pagina?.parent?.database_id;
  if (!pagina || !dona || normalizarId(dona) !== normalizarId(dbId)) return null;
  if (!relationIds(pagina, TUTORIA.mentorada).map(normalizarId).includes(normalizarId(mentoradaId))) return null;
  return pagina;
}

/** Valor recusado na edição; a mensagem vai direto para a tela. */
export class SessaoInvalida extends Error {}

/** Distribui os blocos da página nas partes do modelo, pelo título de cada callout. */
function separar(blocos: BlocoSimples[]): ConteudoDaSessao {
  const { conteudo } = separarComAlvos(blocos);
  return conteudo;
}

/** Além do conteúdo, o bloco onde mora cada parte (o callout, ou o toggle da transcrição). */
function separarComAlvos(blocos: BlocoSimples[]): {
  conteudo: ConteudoDaSessao;
  alvos: Partial<Record<ParteDaSessao, BlocoSimples>>;
} {
  const conteudo: ConteudoDaSessao = { resumo: [], anotacoes: [], transcricao: [], gravacao: null, editaveis: [] };
  const alvos: Partial<Record<ParteDaSessao, BlocoSimples>> = {};
  const normal = (t: string) => t.trim().toLowerCase();

  for (const b of blocos) {
    const titulo = normal(b.texto);
    const toggle = b.filhos.find((f) => f.tipo === 'toggle' && normal(f.texto).startsWith('transcrição'));

    if (titulo.startsWith('resumo')) {
      conteudo.resumo = b.filhos;
      alvos.resumo = b;
    } else if (titulo.startsWith('anotações') || titulo.startsWith('anotacoes')) {
      conteudo.anotacoes = b.filhos;
      alvos.anotacoes = b;
    } else if (toggle || titulo.startsWith('transcrição')) {
      conteudo.transcricao = (toggle ?? b).filhos;
      alvos.transcricao = toggle ?? b;
    } else if (titulo.startsWith('gravação') || titulo.startsWith('gravacao')) {
      conteudo.gravacao = acharVideo(b.filhos);
      alvos.gravacao = b;
    }
  }

  // Parte que falta na página (sessão anterior ao modelo) é criada ao salvar.
  conteudo.editaveis = PARTES.filter((parte) => {
    const alvo = alvos[parte];
    return !alvo || parte === 'gravacao' || alvo.filhos.every(textoSimples);
  });
  return { conteudo, alvos };
}

const PARTES: ParteDaSessao[] = ['resumo', 'anotacoes', 'transcricao', 'gravacao'];

/** Os callouts do modelo da sessão, como estão no Notion (a transcrição é um toggle dentro do callout). */
const MODELO: Record<ParteDaSessao, { titulo: string; icone: string }> = {
  resumo: { titulo: 'Resumo da sessão', icone: 'reorder' },
  anotacoes: { titulo: 'Anotações', icone: 'drafts' },
  transcricao: { titulo: 'Transcrição da sessão', icone: 'font' },
  gravacao: { titulo: 'Gravação', icone: 'video-camera' },
};

function tituloDoModelo(texto: string) {
  return [{ type: 'text', text: { content: texto }, annotations: { bold: true, color: 'brown' } }];
}

function calloutDoModelo(parte: ParteDaSessao): unknown {
  const { titulo, icone } = MODELO[parte];
  const transcricao = parte === 'transcricao';
  return {
    object: 'block',
    type: 'callout',
    callout: {
      rich_text: transcricao ? [] : tituloDoModelo(titulo),
      icon: { type: 'external', external: { url: `https://www.notion.so/icons/${icone}_brown.svg` } },
      color: 'default_background',
      children: transcricao ? [{ object: 'block', type: 'toggle', toggle: { rich_text: tituloDoModelo(titulo) } }] : [],
    },
  };
}

/** Sessão anterior ao modelo: cria de uma vez, na ordem do modelo, as partes que faltam. */
async function completarModelo(paginaId: string, blocos: BlocoSimples[]): Promise<BlocoSimples[]> {
  const { alvos } = separarComAlvos(blocos);
  const faltam = PARTES.filter((p) => !alvos[p]);
  if (!faltam.length) return blocos;
  await appendChildren(paginaId, faltam.map(calloutDoModelo));
  return lerBlocos(paginaId, 3);
}

/** Blocos que viram linhas de texto e voltam sem perder nada além da formatação. */
const TIPOS_DE_TEXTO = new Set(['paragraph', 'bulleted_list_item', 'numbered_list_item', 'heading_1', 'heading_2', 'heading_3', 'quote', 'to_do']);
function textoSimples(b: BlocoSimples): boolean {
  return TIPOS_DE_TEXTO.has(b.tipo) && b.filhos.length === 0;
}

function paraBlocos(texto: string): unknown[] {
  return texto
    .split('\n')
    .map((l) => l.trimEnd())
    .filter((l, i, todas) => l || (i > 0 && todas[i - 1]))
    .map((linha) => {
      const topico = /^[-•]\s+/.test(linha);
      const conteudo = topico ? linha.replace(/^[-•]\s+/, '') : linha;
      // O Notion aceita até 2.000 caracteres por pedaço de texto.
      const partes = conteudo.match(/[\s\S]{1,1900}/g) ?? [];
      const tipo = topico ? 'bulleted_list_item' : 'paragraph';
      return { object: 'block', type: tipo, [tipo]: { rich_text: partes.map((c) => ({ type: 'text', text: { content: c } })) } };
    });
}

function blocoDeVideo(url: string): unknown {
  const video = /(youtube\.com|youtu\.be|vimeo\.com)|\.(mp4|mov|webm|m4v)(\?|$)/i.test(url);
  return video
    ? { object: 'block', type: 'video', video: { type: 'external', external: { url } } }
    : { object: 'block', type: 'embed', embed: { url } };
}

/**
 * Regrava uma parte da sessão na página dela. Texto: troca os blocos de dentro
 * do callout (ou do toggle da transcrição). Gravação: troca o vídeo pelo link novo
 * (vazio tira o vídeo). `null` se a sessão não for desta mentorada.
 */
export async function salvarParteDaSessao(
  mentoradaId: string,
  sessaoId: string,
  parte: ParteDaSessao,
  valor: string | File,
): Promise<ConteudoDaSessao | null> {
  const pagina = await sessaoDaMentorada(mentoradaId, sessaoId);
  if (!pagina) return null;

  const { conteudo, alvos } = separarComAlvos(await completarModelo(pagina.id, await lerBlocos(pagina.id, 3)));
  const alvo = alvos[parte];
  if (!alvo || !conteudo.editaveis.includes(parte)) throw new SessaoInvalida('Esta parte não pode ser editada por aqui.');
  if (typeof valor !== 'string' && parte !== 'gravacao') throw new SessaoInvalida('Só a gravação aceita arquivo.');
  if (typeof valor === 'string' && valor.length > 100_000) throw new SessaoInvalida('O texto está longo demais.');

  let novos: unknown[];
  let saem: BlocoSimples[];
  if (typeof valor !== 'string') {
    if (!valor.type.startsWith('video/')) throw new SessaoInvalida('Envie um arquivo de vídeo.');
    if (valor.size > LIMITE_DO_VIDEO) throw new SessaoInvalida('O vídeo passa de 4 MB. Coloque no Drive ou no YouTube e cole o link.');
    const id = await enviarArquivo(valor, valor.name || 'gravacao.mp4');
    saem = alvo.filhos.filter((b) => ['video', 'embed', 'bookmark', 'file', 'link_preview'].includes(b.tipo));
    novos = [{ object: 'block', type: 'video', video: { type: 'file_upload', file_upload: { id } } }];
  } else if (parte === 'gravacao') {
    const url = valor.trim();
    if (url && !/^https:\/\/\S+$/.test(url)) throw new SessaoInvalida('Cole um link que comece com https://');
    saem = alvo.filhos.filter((b) => ['video', 'embed', 'bookmark', 'file', 'link_preview'].includes(b.tipo));
    novos = url ? [blocoDeVideo(url)] : [];
  } else {
    saem = alvo.filhos;
    novos = paraBlocos(valor);
  }

  // Primeiro grava o novo, depois apaga o antigo: se algo falhar no meio, sobra
  // conteúdo repetido, nunca conteúdo perdido.
  for (let i = 0; i < novos.length; i += 100) await appendChildren(alvo.id, novos.slice(i, i + 100));
  for (const b of saem) await deleteBlock(b.id);

  return separar(await lerBlocos(pagina.id, 3));
}

/**
 * Põe mais um link ou arquivo dentro de um quadro da sessão — o "Links e
 * arquivos", onde a tutora guarda o que fez para a mentorada.
 *
 * O modelo do Notion vem com alguns espaços de arquivo em branco: cada anexo
 * novo ocupa um deles, e quando acabam o quadro simplesmente cresce. Devolve o
 * quadro inteiro já atualizado, ou `null` se o bloco não for desta sessão.
 */
export async function anexarNaSessao(
  mentoradaId: string,
  sessaoId: string,
  blocoId: string,
  valor: string | File,
): Promise<BlocoSimples[] | null> {
  const pagina = await sessaoDaMentorada(mentoradaId, sessaoId);
  if (!pagina) return null;

  const bloco = await getBlock(blocoId).catch(() => null);
  if (!bloco || !(await moraNaPagina(bloco.parent, pagina.id))) return null;

  let novo: unknown;
  if (typeof valor === 'string') {
    const url = valor.trim();
    if (!/^https?:\/\/\S+$/.test(url)) throw new SessaoInvalida('Cole um link que comece com https://');
    novo = { object: 'block', type: 'bookmark', bookmark: { url } };
  } else {
    if (valor.size > LIMITE_DO_VIDEO) {
      throw new SessaoInvalida('O arquivo passa de 4 MB. Suba no Drive e cole o link aqui.');
    }
    const id = await enviarArquivo(valor, valor.name || 'arquivo');
    novo = { object: 'block', type: 'file', file: { type: 'file_upload', file_upload: { id } } };
  }

  await appendChildren(bloco.id, [novo]);

  // Gasta um espaço em branco do modelo, se ainda houver: assim o quadro não
  // fica com os anexos embaixo de uma fileira de espaços vazios.
  const filhos = await lerBlocos(bloco.id, 1);
  const vazio = filhos.find((f) => (f.tipo === 'file' || f.tipo === 'embed') && !f.url);
  if (vazio) {
    await deleteBlock(vazio.id);
    return lerBlocos(bloco.id, 1);
  }
  return filhos;
}

function acharVideo(blocos: BlocoSimples[]): string | null {
  for (const b of blocos) {
    if ((b.tipo === 'video' || b.tipo === 'embed' || b.tipo === 'bookmark' || b.tipo === 'file') && b.url) return b.url;
    const dentro = acharVideo(b.filhos);
    if (dentro) return dentro;
  }
  return null;
}

/**
 * Uma cor da paleta para cada opção de "Sessão ", na ordem em que elas estão
 * no Notion: assim Check-in é sempre do mesmo tom, em toda tela.
 *
 * `unstable_cache` serializa o que guarda, e um Map viraria objeto vazio —
 * por isso aqui vai uma lista de pares.
 */
const tiposDeSessao = guardado('tipos-de-sessao', async (): Promise<[string, string][]> => {
  const schema = await resolverDatabaseId('tutorias').then(getDatabase);
  const prop = Object.values(schema.properties).find((p) => p.name === TUTORIA.tipo) as
    | { select?: { options: { name: string }[] }; multi_select?: { options: { name: string }[] } }
    | undefined;

  const opcoes = (prop?.select ?? prop?.multi_select)?.options ?? [];
  return opcoes.map((o, i) => [o.name, `etiqueta-${(i % 6) + 1}`]);
});

async function coresDosTipos(): Promise<Map<string, string>> {
  return new Map(await tiposDeSessao().catch(() => []));
}

function paraSessao(p: NotionPage, nomes: Map<string, string>, coresDoTipo?: Map<string, string>): SessaoDaLista {
  const realizada = data(p, TUTORIA.dataRealizada);
  const status = texto(p, TUTORIA.status);
  return {
    id: p.id,
    sessao: texto(p, TUTORIA.sessao) || titulo(p),
    status,
    corStatus: corDaOpcao(p, TUTORIA.status),
    data: realizada ?? data(p, TUTORIA.dataPrevista),
    realizada: status === 'Realizada',
    tutoras: relationIds(p, TUTORIA.tutoras)
      .map((id) => nomes.get(id)?.trim())
      .filter((n): n is string => Boolean(n)),
    tutoraIds: relationIds(p, TUTORIA.tutoras),
    equipe: relationIds(p, TUTORIA.tutoras)
      .map((id) => ({ id, nome: nomes.get(id)?.trim() ?? '' }))
      .filter((t) => t.nome),
    ciclo: texto(p, TUTORIA.ciclo),
    tipo: texto(p, TUTORIA.tipo),
    corTipo: coresDoTipo?.get(texto(p, TUTORIA.tipo)) ?? 'etiqueta-1',
    tema: texto(p, TUTORIA.tema),
    mesPrevisto: texto(p, TUTORIA.mesPrevisto),
    dataPrevista: data(p, TUTORIA.dataPrevista),
    dataRealizada: realizada,
    tempoPrevisto: texto(p, TUTORIA.tempoPrevisto),
    horasRealizadas: numero(p, TUTORIA.horasRealizadas),
    projetoId: relationIds(p, TUTORIA.projeto)[0] ?? null,
  };
}
