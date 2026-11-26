import 'server-only';
import { cache } from 'react';
import { guardado } from './cache';
import { getPage, queryDatabase, type NotionPage } from './client';
import { normalizarId } from './carteira';
import { resolverDatabaseId } from './resolver';
import { ADVISOR, TUTORA, TUTORAS_ATIVAS } from './config';
import { arquivoUrl, capaUrl, texto, titulo } from './props';
import { lerBlocos, type BlocoSimples } from './blocks';

/**
 * "Tutorias do HUB": a galeria das tutoras na página Tutorias da área de
 * membros. No Notion é uma visualização da base Tutoras (a mesma de todas as
 * mentoradas), só com as ativas e em ordem alfabética. Somente leitura no app.
 */

export type TutoraDoHub = {
  id: string;
  nome: string;
  /**
   * A foto já reduzida, servida do armazenamento (rápida, sem passar pelo app).
   * `null` se a tutora não tem foto.
   */
  foto: string | null;
  /** A mesma foto pela rota do app: gera e guarda a versão reduzida na primeira vez. */
  fotoDeReserva: string | null;
  especialidades: string[];
  legendaEntregaveis: string;
  topicos: string[];
};

export const tutorasDoHub = cache(
  guardado('hub-tutoras', async (): Promise<TutoraDoHub[]> => {
  const dbId = await resolverDatabaseId('tutoras');
  const linhas = await queryDatabase(dbId, {
    filter: { or: TUTORAS_ATIVAS.map((s) => ({ property: TUTORA.status, status: { equals: s } })) },
    limite: 200,
  });
  return linhas.map(paraTutora).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  }),
);

/**
 * A linha da Fernanda na base de Tutoras.
 *
 * Os encontros com ela nem sempre trazem alguém na relação de tutoras, e sem
 * isso a foto dela não apareceria ao lado do encontro. Aqui ela é procurada
 * pelo primeiro nome, como está na base.
 */
export const advisorDoHub = cache(async (): Promise<{ id: string; nome: string } | null> => {
  const tutoras = await tutorasDoHub().catch(() => []);
  const dela = tutoras.find((t) => t.nome.split(' ')[0].toLowerCase() === ADVISOR.toLowerCase());
  return dela ? { id: dela.id, nome: dela.nome.split(' ')[0] } : null;
});

/** Especialidades de todas as tutoras (ativas ou não), por ID normalizado. */
const especialidadesGuardadas = guardado('hub-especialidades', async (): Promise<[string, string[]][]> => {
  const dbId = await resolverDatabaseId('tutoras');
  const linhas = await queryDatabase(dbId, { limite: 300 });
  return linhas.map((p) => [normalizarId(p.id), multi(p, TUTORA.especialidades)]);
});

// O que fica guardado é uma lista: Mapa não sobrevive à ida e volta do cache.
export const especialidadesDasTutoras = cache(
  async (): Promise<Map<string, string[]>> => new Map(await especialidadesGuardadas()),
);

/**
 * Uma tutora com o conteúdo da página dela. `null` se o ID não for de uma
 * tutora (ele vem do navegador).
 */
export async function tutoraDoHub(id: string): Promise<{ tutora: TutoraDoHub; blocos: BlocoSimples[] } | null> {
  const [pagina, dbId] = await Promise.all([getPage(id).catch(() => null), resolverDatabaseId('tutoras')]);
  const dona = pagina?.parent?.database_id;
  if (!pagina || !dona || normalizarId(dona) !== normalizarId(dbId)) return null;
  // Nenhuma imagem entra no cartão: a foto da tutora já está no topo dele, e a
  // imagem do fim da página é só a marca da La Fortuna.
  //
  // `basesComoTabela` é o que traz o cardápio: ele mora numa base dentro da
  // página de cada tutora, e é dali que ele sai para a tela, com as mesmas
  // colunas que tem no Notion.
  const blocos = semImagens(semCaixasInternas(await lerBlocos(pagina.id, 3, { basesComoTabela: true })));
  return { tutora: paraTutora(pagina), blocos };
}

function semImagens(blocos: BlocoSimples[]): BlocoSimples[] {
  return blocos.filter((b) => b.tipo !== 'image').map((b) => ({ ...b, filhos: semImagens(b.filhos) }));
}

/**
 * As caixas da página da tutora que a mentorada não vê.
 *
 * A página serve a dois públicos: quem contrata a tutoria e quem a conduz.
 * Objetivo e entregáveis são combinação interna, escritos para a equipe, e na
 * tela da cliente só competem com o que ela foi ali procurar, que é o cardápio.
 */
const CAIXAS_INTERNAS = ['objetivo da tutoria', 'objetivo', 'entregáveis', 'entregaveis'];

const semAcento = (t: string) =>
  t.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

function semCaixasInternas(blocos: BlocoSimples[]): BlocoSimples[] {
  return blocos.filter(
    (b) => !(b.tipo === 'callout' && CAIXAS_INTERNAS.some((c) => semAcento(c) === semAcento(b.texto))),
  );
}

function multi(p: NotionPage, nome: string): string[] {
  const prop = p.properties?.[nome];
  if (prop?.type !== 'multi_select') return [];
  return ((prop.multi_select as { name: string }[]) ?? []).map((o) => o.name);
}

/** A Foto da tutora; sem ela, a capa da página. URL assinada do Notion, expira. */
function fotoOriginal(p: NotionPage): string | null {
  return arquivoUrl(p, TUTORA.foto) ?? capaUrl(p);
}

/**
 * A foto original de uma tutora, para a rota que a reduz. `null` se o ID não
 * for de uma tutora (ele vem do navegador) ou se ela não tiver foto.
 */
export async function fotoDaTutora(id: string): Promise<string | null> {
  const [pagina, dbId] = await Promise.all([getPage(id).catch(() => null), resolverDatabaseId('tutoras')]);
  const dona = pagina?.parent?.database_id;
  if (!pagina || !dona || normalizarId(dona) !== normalizarId(dbId)) return null;
  return fotoOriginal(pagina);
}

function paraTutora(p: NotionPage): TutoraDoHub {
  return {
    id: p.id,
    nome: texto(p, TUTORA.nome) || titulo(p),
    foto: fotoOriginal(p) ? fotoGuardada(p.id, p.last_edited_time) : null,
    fotoDeReserva: fotoOriginal(p) ? pelaRota(p) : null,
    especialidades: multi(p, TUTORA.especialidades),
    legendaEntregaveis: texto(p, TUTORA.legendaEntregaveis),
    topicos: multi(p, TUTORA.topicos),
  };
}

/**
 * O endereço da foto reduzida no armazenamento. Ela é criada na primeira vez
 * que alguém abre pela rota do app; até lá, o navegador cai na reserva.
 */
const pelaRota = (p: NotionPage) =>
  `/api/fotos/tutoras/${p.id}?v=${encodeURIComponent(p.last_edited_time)}`;

function fotoGuardada(tutoraId: string, versao: string): string {
  // O sufixo acompanha o formato do recorte: mudou a forma, muda o arquivo,
  // e o que estava guardado no formato antigo não é servido por engano.
  const caminho = `${normalizarId(tutoraId)}/${versao.replace(/[^\w.-]/g, '')}-card34.webp`;
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/fotos/${caminho}`;
}
