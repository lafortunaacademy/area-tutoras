import 'server-only';
import { unstable_cache } from 'next/cache';

/**
 * Guarda por alguns segundos as leituras do Notion que se repetem em toda tela.
 *
 * O `cache` do React só vale dentro de uma requisição: a cada clique o app
 * buscava de novo a lista de mentoradas, as tutoras e os ciclos — e cada ida ao
 * Notion custa segundos. Aqui essas listas ficam guardadas por pouco tempo,
 * então a navegação fica instantânea e o conteúdo continua vindo do Notion.
 *
 * Vale só para dado de catálogo (listas que mudam de vez em quando). O conteúdo
 * de cada mentorada — sessões, tarefas, respostas — continua sendo lido na hora,
 * porque é ele que precisa refletir o Notion no mesmo segundo.
 */

/** Listas que mudam pouco: nomes, fotos, ciclos, o HUB. */
export const CATALOGO = 5 * 60;

/**
 * As listas de sessões do controle inteiro.
 *
 * Elas alimentam contadores e a agenda, e custam caro: a base passou de mil
 * linhas, e o Notion entrega cem por vez, então são doze idas em fila, quase
 * seis segundos. Guardar por dois minutos é o que separa a navegação
 * instantânea da espera a cada clique; em troca, uma sessão fechada agora pode
 * demorar até dois minutos para mudar o contador. O conteúdo de cada mentorada
 * continua lido na hora.
 */
export const SESSOES = 2 * 60;

/** @deprecated Era um minuto para tudo; use CATALOGO ou SESSOES. */
export const MINUTO = 60;

export function guardado<T>(
  chave: string,
  fn: () => Promise<T>,
  segundos: number = CATALOGO,
): () => Promise<T> {
  return unstable_cache(fn, [chave], {
    revalidate: segundos,
    tags: ['notion'],
  });
}

/**
 * O mesmo, para leitura que muda de mentorada para mentorada.
 *
 * A chave leva o id junto, senão uma cliente veria o conteúdo da outra. O
 * invólucro é montado a cada chamada, e isso não custa nada: quem guarda é a
 * chave, não o objeto.
 */
export function guardadoPor<T>(
  chave: string,
  fn: (id: string) => Promise<T>,
  segundos: number = CATALOGO,
): (id: string) => Promise<T> {
  return (id) =>
    unstable_cache(() => fn(id), [chave, id], { revalidate: segundos, tags: ['notion'] })();
}
