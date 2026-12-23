import 'server-only';
import { cache } from 'react';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { createPage, getPage, NotionError, queryDatabase, updatePage, type NotionPage } from './client';
import { normalizarId } from './carteira';
import { AREA_DE_MEMBROS, TAREFAS, TAREFAS_ICONE } from './config';
import { acharFilho, ehCallout, paginaDaAreaDeMembros } from './gestao';
import { data, relationIds, texto, titulo } from './props';
import { resolverDatabaseId } from './resolver';

/**
 * Tarefas da mentoria.
 *
 * Desde nov/2026 elas moram numa base única, ligada à cliente pela relação
 * "Cliente" e agrupadas por projeto. Antes cada mentorada tinha a própria
 * base, dentro do callout "Tarefas da mentoria" da área dela.
 *
 * As duas convivem de propósito: o app lê da central e, se a mentorada não
 * tiver nada lá, cai na base antiga dela. Assim ninguém fica sem tarefa no
 * meio da migração, e cada mentorada acende sozinha quando for movida. Quando
 * todas estiverem na central, o caminho antigo sai daqui.
 */

export type TarefaDaMentoria = {
  id: string;
  tarefa: string;
  /** "2026-09-20", ou null sem prazo. */
  prazo: string | null;
  observacoes: string;
  feita: boolean;
  /** O projeto a que ela pertence; `null` na base antiga, que não tem projeto. */
  projetoId: string | null;
};

const chave = (mentoradaId: string) => `tarefas:${mentoradaId}`;

/**
 * "Esta mentorada não tem base antiga" também é resposta, e vale guardar.
 *
 * Sem isto, toda visita refazia a procura — descer a página, achar a caixa de
 * tarefas, achar a base dentro — para cada mentorada que simplesmente não tem
 * base antiga, que hoje são quase todas. Na Visão geral isso era uma procura
 * por mentorada, a cada visita, e era o que mais atrasava a tela.
 *
 * Guardado como id vazio. Reconferido de semana em semana, porque base antiga
 * ninguém cria mais: se alguma aparecer, uma semana é espera de sobra.
 */
const SEM_BASE = '';
const RECONFERIR_SEM_BASE_MS = 7 * 24 * 60 * 60 * 1000;

const ordenar = (lista: TarefaDaMentoria[]) =>
  // Pendentes primeiro, pelo prazo mais próximo; sem prazo no fim de cada grupo.
  lista.sort(
    (a, b) =>
      Number(a.feita) - Number(b.feita) ||
      (a.prazo ?? '9999').localeCompare(b.prazo ?? '9999') ||
      a.tarefa.localeCompare(b.tarefa),
  );

/** As tarefas da base única, pela relação com a cliente. */
async function daBaseCentral(mentoradaId: string): Promise<TarefaDaMentoria[]> {
  const dbId = await resolverDatabaseId('tarefas');
  const linhas = await queryDatabase(dbId, {
    filter: { property: TAREFAS.cliente, relation: { contains: normalizarId(mentoradaId) } },
    limite: 500,
  });
  return ordenar(linhas.map(paraTarefa));
}

/**
 * As tarefas da base central de todas as clientes, agrupadas por cliente.
 *
 * Uma leitura só. Perguntar de uma em uma era uma ida ao controle por
 * mentorada, e numa tela que lê a carteira inteira isso é dezenas de idas que
 * cabem numa. Quem não aparecer aqui não tem tarefa na base central — pode ter
 * na base antiga, que continua sendo lida à parte.
 */
export const tarefasPorCliente = cache(async (): Promise<Map<string, TarefaDaMentoria[]>> => {
  const dbId = await resolverDatabaseId('tarefas');
  const linhas = await queryDatabase(dbId, { limite: 1000 });

  const porCliente = new Map<string, TarefaDaMentoria[]>();
  for (const p of linhas) {
    const tarefa = paraTarefa(p);
    for (const cliente of relationIds(p, TAREFAS.cliente)) {
      const k = normalizarId(cliente);
      porCliente.set(k, [...(porCliente.get(k) ?? []), tarefa]);
    }
  }
  for (const lista of porCliente.values()) ordenar(lista);
  return porCliente;
});

/**
 * As tarefas da base antiga dela, quando existe. Separada para quem já leu a
 * base central em bloco não ter de lê-la de novo, uma vez por mentorada.
 *
 * `semProcurar` serve às telas que olham a carteira inteira: ali vale só o que
 * já está sabido, porque procurar a base de uma cliente é descer a página dela
 * inteira, uns dez segundos, e trinta clientes por cinco minutos de espera é o
 * tipo de conta que faz a tela não abrir. Na página de cada uma a procura
 * acontece normalmente, uma vez, e fica guardada para todo mundo.
 */
export async function tarefasDaBaseAntiga(
  mentoradaId: string,
  semProcurar = false,
): Promise<TarefaDaMentoria[] | null> {
  return comBase(
    mentoradaId,
    async (baseId) => ordenar((await queryDatabase(baseId, { limite: 500 })).map(paraTarefa)),
    semProcurar,
  );
}

/**
 * Guardada pela duração de uma tela só (`cache` do React).
 *
 * A mesma leitura era pedida várias vezes ao montar uma página — cada bloco
 * pedia a sua —, e cada ida ao controle custa de meio a um segundo. Agora a
 * primeira vale para todas as outras daquela tela. Nada fica guardado entre
 * cliques: o conteúdo continua sendo lido do controle a cada visita.
 */
export const tarefasDaMentorada = cache(async (mentoradaId: string): Promise<TarefaDaMentoria[] | null> => {
  const central = await daBaseCentral(mentoradaId).catch(() => null);
  if (central && central.length > 0) return central;

  const antigas = await tarefasDaBaseAntiga(mentoradaId);

  // Sem base antiga e sem linhas na central: a mentorada simplesmente não tem
  // tarefa, que é diferente de não ter conseguido ler.
  return antigas ?? central;
});

/**
 * Onde escrever a tarefa nova: na central, se a mentorada já está lá, na base
 * antiga dela enquanto não estiver. Escrever sempre na central deixaria a
 * lista partida em duas para quem ainda não migrou.
 */
async function ondeEscrever(mentoradaId: string): Promise<{ id: string; central: boolean } | null> {
  const central = await daBaseCentral(mentoradaId).catch(() => null);
  if (central && central.length > 0) return { id: await resolverDatabaseId('tarefas'), central: true };

  const antiga = await idDaBase(mentoradaId);
  if (antiga) return { id: antiga, central: false };

  // Mentorada nova, sem base antiga: a central é a casa dela.
  return central ? { id: await resolverDatabaseId('tarefas'), central: true } : null;
}

export async function criarTarefa(
  mentoradaId: string,
  dados: { tarefa: string; prazo: string | null; observacoes: string; projetoId?: string | null },
): Promise<string | null> {
  const onde = await ondeEscrever(mentoradaId);
  if (!onde) return null;

  const criada = await (async () =>
    createPage({
      parent: { database_id: onde.id },
      // Mesmo ícone do modelo de tarefas do Notion; no app ele não aparece.
      icon: { type: 'icon', icon: TAREFAS_ICONE },
      // As observações vão também dentro do card, um parágrafo por linha.
      children: dados.observacoes
        .split(/\n+/)
        .map((linha) => linha.trim())
        .filter(Boolean)
        .map((linha) => ({
          object: 'block',
          type: 'paragraph',
          paragraph: { rich_text: [{ type: 'text', text: { content: linha.slice(0, 2000) } }] },
        })),
      properties: {
        [TAREFAS.tarefa]: { title: [{ text: { content: dados.tarefa } }] },
        [TAREFAS.prazo]: { date: dados.prazo ? { start: dados.prazo } : null },
        [TAREFAS.observacoes]: {
          rich_text: dados.observacoes ? [{ text: { content: dados.observacoes.slice(0, 2000) } }] : [],
        },
        [TAREFAS.feita]: { checkbox: false },
        ...(onde.central
          ? { [TAREFAS.cliente]: { relation: [{ id: normalizarId(mentoradaId) }] } }
          : {}),
        // Só na base central: a antiga, dentro da página da mentorada, não tem projeto.
        ...(onde.central && dados.projetoId
          ? { [TAREFAS.projeto]: { relation: [{ id: normalizarId(dados.projetoId) }] } }
          : {}),
      },
    }))();
  // O id da tarefa nova: quem chamou mostra na lista sem buscar tudo de novo.
  return criada?.id ?? null;
}

export async function marcarTarefa(mentoradaId: string, tarefaId: string, feita: boolean): Promise<boolean> {
  // O ID da tarefa veio do navegador, então nada é marcado antes de o servidor
  // confirmar que aquela tarefa é mesmo desta mentorada.
  const pagina = await getPage(tarefaId).catch(() => null);
  if (!pagina) return false;
  if ((pagina as { archived?: boolean; in_trash?: boolean }).archived || (pagina as { in_trash?: boolean }).in_trash) {
    return false;
  }

  const dona = pagina.parent?.database_id;
  if (!dona) return false;

  const central = await resolverDatabaseId('tarefas').catch(() => null);
  const naCentral = central !== null && normalizarId(dona) === normalizarId(central);

  const minha = naCentral
    ? relationIds(pagina, TAREFAS.cliente).some((id) => normalizarId(id) === normalizarId(mentoradaId))
    : normalizarId(dona) === normalizarId((await idDaBase(mentoradaId)) ?? '');

  if (!minha) return false;

  await updatePage(tarefaId, { [TAREFAS.feita]: { checkbox: feita } });
  return true;
}

function paraTarefa(p: NotionPage): TarefaDaMentoria {
  return {
    id: p.id,
    tarefa: texto(p, TAREFAS.tarefa) || titulo(p),
    prazo: data(p, TAREFAS.prazo),
    observacoes: texto(p, TAREFAS.observacoes),
    feita: texto(p, TAREFAS.feita) === 'Sim',
    projetoId: relationIds(p, TAREFAS.projeto)[0] ?? null,
  };
}

/** Roda `fn` com o ID da base; se a base sumiu no Notion, redescobre uma vez. */
async function comBase<T>(
  mentoradaId: string,
  fn: (baseId: string) => Promise<T>,
  semProcurar = false,
): Promise<T | null> {
  const baseId = await idDaBase(mentoradaId, false, semProcurar);
  if (!baseId) return null;
  try {
    return await fn(baseId);
  } catch (erro) {
    const sumiu = erro instanceof NotionError && (erro.status === 404 || erro.code === 'object_not_found');
    if (!sumiu) throw erro;
    const nova = await idDaBase(mentoradaId, true);
    return nova ? fn(nova) : null;
  }
}

async function idDaBase(
  mentoradaId: string,
  redescobrir = false,
  semProcurar = false,
): Promise<string | null> {
  const db = supabaseAdmin();
  if (!redescobrir) {
    const { data: salva } = await db
      .from('notion_resolved_ids')
      .select('notion_id, resolved_at')
      .eq('section_key', chave(mentoradaId))
      .maybeSingle();
    if (salva?.notion_id) return salva.notion_id;
    if (salva && Date.now() - new Date(salva.resolved_at).getTime() < RECONFERIR_SEM_BASE_MS) {
      return null;
    }
    if (semProcurar) return null;
  }

  const pagina = await paginaDaAreaDeMembros(mentoradaId);
  const callout = pagina ? await acharFilho(pagina, (b) => ehCallout(b, AREA_DE_MEMBROS.calloutTarefas)) : null;
  const base = callout ? await acharFilho(callout.id, (b) => b.type === 'child_database') : null;
  if (!base) {
    await db.from('notion_resolved_ids').upsert({
      section_key: chave(mentoradaId),
      notion_id: SEM_BASE,
      resolved_at: new Date().toISOString(),
    });
    return null;
  }

  await db
    .from('notion_resolved_ids')
    .upsert({ section_key: chave(mentoradaId), notion_id: base.id, resolved_at: new Date().toISOString() });
  return base.id;
}
