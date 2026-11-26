import 'server-only';
import { queryDatabase } from './client';
import { CARDAPIO } from './config';
import { numero, relationIds, texto, titulo } from './props';
import { resolverDatabaseId } from './resolver';
import { tutorasDoHub } from './hub';

/**
 * O cardápio do HUB: o que cada tutora entrega, e em que formato.
 *
 * "Áreas/Especialidades" diz o assunto; isto diz a entrega. A mentorada que
 * pensa em começar um projeto precisa saber o que sai da sessão, se dá para
 * fazer online e se o time dela participa.
 */
export type EntregaDoCardapio = {
  id: string;
  nome: string;
  categorias: string[];
  online: boolean;
  presencial: boolean;
  comAMentorada: boolean;
  comOTime: boolean;
  /** Estimativa, quando a tutora deu uma. */
  horas: number | null;
};

export type TutoraComCardapio = {
  id: string;
  nome: string;
  foto: string | null;
  especialidades: string[];
  entregas: EntregaDoCardapio[];
};

const sim = (p: Parameters<typeof texto>[0], nome: string) =>
  (p.properties?.[nome] as { checkbox?: boolean } | undefined)?.checkbox === true;

/**
 * O cardápio inteiro, agrupado por tutora.
 *
 * Todas as tutoras ativas entram, inclusive as que ainda não cadastraram
 * entrega nenhuma. Esconder quem está vazia deixava a lista de cá menor que a
 * galeria de lá, sem nada na tela explicando a diferença.
 */
export async function cardapioDoHub(): Promise<TutoraComCardapio[]> {
  const [dbId, tutoras] = await Promise.all([resolverDatabaseId('cardapio'), tutorasDoHub().catch(() => [])]);
  const linhas = await queryDatabase(dbId, { limite: 500 });

  const porTutora = new Map<string, EntregaDoCardapio[]>();
  for (const p of linhas) {
    const entrega: EntregaDoCardapio = {
      id: p.id,
      nome: texto(p, CARDAPIO.entrega) || titulo(p),
      // multi_select vem como "a, b, c": aqui ele volta a ser lista.
      categorias: texto(p, CARDAPIO.categoria).split(',').map((c) => c.trim()).filter(Boolean),
      online: sim(p, CARDAPIO.online),
      presencial: sim(p, CARDAPIO.presencial),
      comAMentorada: sim(p, CARDAPIO.comAMentorada),
      comOTime: sim(p, CARDAPIO.comOTime),
      horas: numero(p, CARDAPIO.horas),
    };
    if (!entrega.nome) continue;

    for (const id of relationIds(p, CARDAPIO.tutora)) {
      porTutora.set(id.replace(/-/g, ''), [...(porTutora.get(id.replace(/-/g, '')) ?? []), entrega]);
    }
  }

  return tutoras
    .map((t) => ({
      id: t.id,
      nome: t.nome,
      foto: t.foto ?? t.fotoDeReserva,
      especialidades: t.especialidades,
      entregas: (porTutora.get(t.id.replace(/-/g, '')) ?? []).sort((a, b) =>
        a.nome.localeCompare(b.nome, 'pt-BR'),
      ),
    }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}
