import 'server-only';
import { cache } from 'react';
import { guardado, SESSOES } from './cache';
import { getUser, queryDatabase, type NotionPage } from './client';
import { resolverDatabaseId } from './resolver';
import { TUTORIA, TUTORIA_AGENDADA, TUTORIA_REALIZADA } from './config';
import { corDaOpcao, data, relationIds, texto } from './props';

/**
 * As tutorias dadas, da base "Acompanhamento de clientes".
 *
 * É o controle de verdade — mais de mil sessões, contra os poucos hands-off, que
 * são o diário da sessão e não o registro dela. Só `Realizada` conta.
 *
 * Quem deu a sessão sai da relation `Tutoras`, que aponta para a página dela na
 * base Tutoras — é o mesmo recorte das visualizações do Notion. A coluna
 * `Tutora`, de pessoa, não entra: sessões antigas têm só a relation preenchida,
 * e misturar as duas contava sessão a mais para umas e a menos para outras.
 */

export type Tutoria = {
  id: string;
  sessao: string;
  data: string | null;
  mentoradaIds: string[];
  /** Quem deu a tutoria. Mais de uma quando a sessão é a quatro mãos. */
  tutoraIds: string[];
  /** Tema pela fórmula "Tutoria" ("Produto", "Conteúdo"…). */
  tema: string;
  /** Mentoria da mentorada, pelo rollup da própria linha. */
  mentoria: string;
};

/** Sessão que ainda vai acontecer, da mesma base. */
export type TutoriaAgendada = {
  id: string;
  sessao: string;
  status: string;
  corStatus: string;
  data: string | null;
  mentoradaIds: string[];
  /** Quem vai dar a tutoria. */
  tutoraIds: string[];
  tema: string;
  mentoria: string;
};

/** Todas as sessões realizadas, cruas. Uma consulta por requisição. */
const todasRealizadas = cache(async (): Promise<NotionPage[]> => {
  const dbId = await resolverDatabaseId('tutorias');
  return queryDatabase(dbId, {
    filter: { property: TUTORIA.status, status: { equals: TUTORIA_REALIZADA } },
    limite: 2000,
  });
});

/** e-mail (minúsculo) -> id do usuário do Notion, entre quem deu tutoria. */
const usuariosPorEmail = cache(async (): Promise<Map<string, string>> => {
  const linhas = await todasRealizadas();

  const ids = new Set<string>();
  for (const linha of linhas) {
    const prop = linha.properties?.[TUTORIA.tutora];
    if (prop?.type !== 'people') continue;
    for (const u of (prop.people as { id: string }[]) ?? []) ids.add(u.id);
  }

  const mapa = new Map<string, string>();
  await Promise.all(
    [...ids].map(async (id) => {
      const u = await getUser(id).catch(() => null);
      const email = u?.person?.email?.toLowerCase();
      if (email) mapa.set(email, id);
    }),
  );
  return mapa;
});

/**
 * Em que mentoria cada mentorada está, por ID.
 *
 * Antes a sessão trazia isso num rollup próprio, que saiu no remodelamento de
 * nov/2026. Quem sabe o produto é a mentorada, então a resposta vem dela. A
 * carteira é cacheada por requisição, então isto não custa uma ida a mais ao
 * Notion.
 */
const semTracos = (id: string) => id.replace(/-/g, '');

async function mentoriaPorMentorada(): Promise<Map<string, string>> {
  const { carteiraDaTutora } = await import('./carteira');
  const carteira = await carteiraDaTutora().catch(() => []);
  return new Map(carteira.map((m) => [semTracos(m.id), m.mentoria]));
}

/** A mentoria da primeira mentorada ligada à sessão. */
function mentoriaDa(p: NotionPage, mapa: Map<string, string>): string {
  for (const id of relationIds(p, TUTORIA.mentorada)) {
    const achada = mapa.get(semTracos(id));
    if (achada) return achada;
  }
  return '';
}

/**
 * Todas as realizadas, já reduzidas ao que a área usa, guardadas por um minuto.
 *
 * São quase mil linhas, e o Notion devolve de cem em cem: eram nove idas e uns
 * quatro segundos e meio em TODA tela, antes de desenhar qualquer coisa, e o
 * recorte por tutora é feito aqui na memória de qualquer jeito. O que fica
 * guardado é a lista enxuta, não a página crua do Notion, que é grande demais
 * para caber no cache.
 */
function enxugarRealizadas(linhas: NotionPage[], mentorias: Map<string, string>): Tutoria[] {
  return linhas
    .map((p) => ({
      id: p.id,
      sessao: texto(p, TUTORIA.sessao),
      // A data que vale é a da sessão realizada; a prevista é plano.
      data: data(p, TUTORIA.dataRealizada) ?? data(p, TUTORIA.dataPrevista),
      mentoradaIds: relationIds(p, TUTORIA.mentorada),
      tutoraIds: relationIds(p, TUTORIA.tutoras),
      tema: texto(p, TUTORIA.tema),
      mentoria: mentoriaDa(p, mentorias),
    }))
    .sort((a, b) => (b.data ?? '').localeCompare(a.data ?? ''));
}

const realizadasGuardadas = guardado(
  'tutorias-realizadas',
  async (): Promise<Tutoria[]> => {
    const [linhas, mentorias] = await Promise.all([todasRealizadas(), mentoriaPorMentorada()]);
    return enxugarRealizadas(linhas, mentorias);
  },
  SESSOES,
);

/**
 * As realizadas de uma tutora só, recortadas no próprio controle.
 *
 * Trazer as novecentas linhas para filtrar aqui custava nove idas e cinco
 * segundos antes de desenhar qualquer coisa. O controle sabe fazer esse
 * recorte: para a maioria das tutoras sobra menos de uma página, uma ida só.
 */
const realizadasDaTutora = (tutoraPageId: string) =>
  guardado(
    `tutorias-realizadas:${tutoraPageId}`,
    async (): Promise<Tutoria[]> => {
      const dbId = await resolverDatabaseId('tutorias');
      const [linhas, mentorias] = await Promise.all([
        queryDatabase(dbId, {
          filter: {
            and: [
              {
                property: TUTORIA.status,
                status: { equals: TUTORIA_REALIZADA },
              },
              {
                property: TUTORIA.tutoras,
                relation: { contains: tutoraPageId },
              },
            ],
          },
          limite: 2000,
        }),
        mentoriaPorMentorada(),
      ]);
      return enxugarRealizadas(linhas, mentorias);
    },
    SESSOES,
  )();

/** As sessões realizadas dela, pela relation `Tutoras`. */
export async function tutoriasDaTutora(tutoraPageId: string | null): Promise<Tutoria[]> {
  // Sem página na base Tutoras não há recorte possível: quem administra e não
  // dá tutoria vê o controle inteiro, que é o que ela precisa acompanhar.
  if (tutoraPageId === null) return realizadasGuardadas();
  return realizadasDaTutora(tutoraPageId);
}

/** A tutora logada tem usuário do Notion reconhecido? */
export async function temUsuarioNoNotion(email: string): Promise<boolean> {
  const usuarios = await usuariosPorEmail();
  return usuarios.has(email.trim().toLowerCase());
}

/** Todas as sessões com encontro marcado, cruas. Uma consulta por requisição. */
const todasAgendadas = cache(async (): Promise<NotionPage[]> => {
  const dbId = await resolverDatabaseId('tutorias');
  return queryDatabase(dbId, {
    filter: { property: TUTORIA.status, status: { equals: TUTORIA_AGENDADA } },
    limite: 2000,
  });
});

/**
 * As sessões agendadas da tutora, da mais próxima para a mais distante. Só o
 * que tem encontro marcado: o que ainda falta agendar não entra.
 */
const agendadasGuardadas = guardado(
  'tutorias-a-realizar',
  async (): Promise<TutoriaAgendada[]> => {
    const [linhas, mentorias] = await Promise.all([todasAgendadas(), mentoriaPorMentorada()]);
    return linhas
      .map((p) => ({
        id: p.id,
        sessao: texto(p, TUTORIA.sessao),
        status: texto(p, TUTORIA.status),
        corStatus: corDaOpcao(p, TUTORIA.status),
        data: data(p, TUTORIA.dataPrevista),
        mentoradaIds: relationIds(p, TUTORIA.mentorada),
        tutoraIds: relationIds(p, TUTORIA.tutoras),
        tema: texto(p, TUTORIA.tema),
        mentoria: mentoriaDa(p, mentorias),
      }))
      .sort((a, b) => (a.data ?? '9999').localeCompare(b.data ?? '9999'));
  },
  SESSOES,
);

export async function proximasDaTutora(tutoraPageId: string | null): Promise<TutoriaAgendada[]> {
  const todas = await agendadasGuardadas();
  if (tutoraPageId === null) return todas;
  return todas.filter((t) => t.tutoraIds.includes(tutoraPageId));
}
