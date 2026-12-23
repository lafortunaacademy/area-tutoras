import 'server-only';
import { cache } from 'react';
import { SEM_TUTORA, TUTORIA_A_REALIZAR, TUTORIA_REALIZADA } from './config';
import { cicloMaisRecente, sessoesPorCiclo, type SessaoDaLista } from './sessoesDaMentorada';
import type { Mentorada } from './carteira';

/**
 * A jornada da mentorada, vista por ela: o que já aconteceu e o que vem.
 *
 * Sai da mesma base de controle que conta as tutorias da tutora
 * ("Acompanhamento de clientes"), só que recortada pela relation `Mentorada`,
 * que aponta para a página da cliente em "Área clientes".
 *
 * Só conta o ciclo atual (propriedade `Ciclo`) e as sessões ainda sem ciclo;
 * sessão marcada com outro ciclo fica de fora.
 */

export type TutoriasPorTutora = { tutora: string; total: number }[];

/** Contagem pela propriedade "Sessão " (Check-in, Tutoria, Planejamento, Call SOS). */
export type SessoesPorTipo = { tipo: string; total: number }[];

/** Sessão sem o tipo preenchido no Notion. */
export const SEM_TIPO = 'Sem tipo';

export type ProgressoDaMentoria = {
  ciclo: string;
  realizadas: number;
  aRealizar: number;
  /** Quantas sessões de cada tutora, como os gráficos do Notion agrupam. */
  porTutora: { realizadas: TutoriasPorTutora; aRealizar: TutoriasPorTutora };
  /** As que faltam, agrupadas por tipo de sessão — é assim que a rosca mostra. */
  porTipo: { aRealizar: SessoesPorTipo };
  proxima: { sessao: string; data: string } | null;
};


/**
 * Guardada pela duração de uma tela só (`cache` do React): o mesmo ciclo é
 * pedido por mais de um bloco da página e uma leitura basta para todos.
 *
 * As linhas vêm da lista de sessões da mentorada, que a mesma tela já leu, e
 * o recorte do ciclo é feito aqui. Antes isto era uma segunda consulta ao
 * controle, filtrada por ciclo, à mesma base e à mesma cliente: três leituras
 * para montar a página onde duas bastavam, e cada uma custa perto de meio
 * segundo.
 */
export const progressoDaMentoria = cache(async (
  mentorada: Mentorada,
  /** Ciclo mostrado ("Ciclo 3"); sem ele, o mais recente. */
  cicloPedido?: string,
): Promise<ProgressoDaMentoria> => {
  const ciclo = cicloPedido ?? (await cicloMaisRecente());
  const vazio: ProgressoDaMentoria = {
    ciclo,
    realizadas: 0,
    aRealizar: 0,
    porTutora: { realizadas: [], aRealizar: [] },
    porTipo: { aRealizar: [] },
    proxima: null,
  };
  if (mentorada.areaDaClienteIds.length === 0) return vazio;

  const dados = await sessoesPorCiclo(mentorada).catch(() => null);
  if (!dados) return vazio;
  const linhas = dados.sessoes.filter((s) => s.ciclo === ciclo);

  const realizadas: SessaoDaLista[] = [];
  const futuras: SessaoDaLista[] = [];
  for (const s of linhas) {
    if (s.status === TUTORIA_REALIZADA) realizadas.push(s);
    else if (TUTORIA_A_REALIZAR.includes(s.status)) futuras.push(s);
  }

  const hoje = new Date().toISOString().slice(0, 10);
  const proxima = futuras
    .filter((s): s is SessaoDaLista & { dataPrevista: string } =>
      Boolean(s.dataPrevista && s.dataPrevista >= hoje),
    )
    .sort((a, b) => a.dataPrevista.localeCompare(b.dataPrevista))[0];

  return {
    ciclo,
    realizadas: realizadas.length,
    aRealizar: futuras.length,
    porTutora: {
      realizadas: contarPorTutora(realizadas),
      aRealizar: contarPorTutora(futuras),
    },
    porTipo: { aRealizar: contarPorTipo(futuras) },
    proxima: proxima ? { sessao: proxima.sessao, data: diaMesAno(proxima.dataPrevista) } : null,
  };
})

/**
 * Agrupa pela relation `Tutoras` (a base de tutoras), não pelo campo de pessoa
 * `Tutora`: é assim que os gráficos do Notion agrupam, e o nome sai como está
 * cadastrado lá ("Bela Mestriner", não o nome da conta). Sessão com duas
 * tutoras conta para as duas.
 */
function contarPorTutora(linhas: SessaoDaLista[]): TutoriasPorTutora {
  const contagem = new Map<string, number>();
  for (const s of linhas) {
    const nomes = s.tutoras;
    for (const nome of nomes.length > 0 ? nomes : [SEM_TUTORA]) {
      contagem.set(nome, (contagem.get(nome) ?? 0) + 1);
    }
  }
  return [...contagem.entries()]
    .map(([tutora, total]) => ({ tutora, total }))
    .sort((a, b) => b.total - a.total || a.tutora.localeCompare(b.tutora));
}

/** As sessões que faltam, contadas por tipo ("Sessão "), da maior para a menor. */
function contarPorTipo(linhas: SessaoDaLista[]): SessoesPorTipo {
  const contagem = new Map<string, number>();
  for (const s of linhas) {
    const tipo = s.tipo.trim() || SEM_TIPO;
    contagem.set(tipo, (contagem.get(tipo) ?? 0) + 1);
  }
  return [...contagem.entries()]
    .map(([tipo, total]) => ({ tipo, total }))
    .sort((a, b) => b.total - a.total || a.tipo.localeCompare(b.tipo));
}

/**
 * "2026-02-20" -> "20/02/2026", sem passar por Date: uma data sem hora vira
 * meia-noite UTC, e no fuso do Brasil isso cai no dia anterior.
 */
function diaMesAno(iso: string): string {
  const [a, m, d] = iso.slice(0, 10).split('-');
  return a && m && d ? `${d}/${m}/${a}` : iso;
}
