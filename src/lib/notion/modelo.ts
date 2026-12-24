import 'server-only';
import { cache } from 'react';
import { guardado } from './cache';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getBlockChildren, type NotionBlock } from './client';
import { carteiraDaTutora, type Mentorada } from './carteira';
import { AREA_DE_MEMBROS } from './config';

/**
 * Quem já está no modelo novo da área de membros.
 *
 * "Área clientes" não tem campo que diga isso, então o sinal é a própria página:
 * o modelo novo começa com o callout "Área de membros". Olhar é uma chamada por
 * mentorada, e são dezenas — por isso a resposta fica anotada em
 * `notion_resolved_ids` (só a marca "novo"/"antigo", nenhum conteúdo).
 *
 * "Novo" vale para sempre: ninguém volta para o modelo antigo. "Antigo" é
 * conferido de novo depois de algumas horas, para quem migrar aparecer sem
 * ninguém precisar fazer nada.
 */

const RECONFERIR_ANTIGO_MS = 6 * 60 * 60 * 1000;
/** A API do Notion aguenta ~3 requisições por segundo; acima disso vira fila de 429. */
const EM_PARALELO = 3;

const chave = (mentoradaId: string) => `modelo:${mentoradaId}`;

export const mentoradasDoModeloNovo = cache(
  guardado('modelo-novo', async (): Promise<Mentorada[]> => {
  const todas = await carteiraDaTutora();
  const db = supabaseAdmin();

  const { data: marcas } = await db
    .from('notion_resolved_ids')
    .select('section_key, notion_id, resolved_at')
    .like('section_key', 'modelo:%');

  const conhecidas = new Map(
    (marcas ?? []).map((m) => [
      m.section_key.slice('modelo:'.length),
      { novo: m.notion_id === 'novo', em: new Date(m.resolved_at).getTime() },
    ]),
  );

  const agora = Date.now();
  // Quem nunca foi conferida entra inteira: é cliente nova, e esperar a
  // próxima rodada seria deixá-la fora da área sem motivo.
  const nunca = todas.filter((m) => !conhecidas.get(m.id));

  // As marcadas como "antigo" são outra conversa. Elas voltam para a fila a
  // cada seis horas, e hoje são dezenas: conferir todas de uma vez custava
  // mais de doze segundos de Notion dentro da requisição de quem está
  // esperando a tela — tempo suficiente para a função estourar e a lista
  // voltar vazia. Vazia, a tela de Acessos oferecia o "ver como ela vê" de
  // quem não tem área nova, e o clique caía num 404.
  //
  // Agora só as mais antigas da fila entram por rodada. Quem migrar aparece
  // em algumas rodadas em vez de na primeira, e nenhuma tela trava por isso.
  const RECONFERIR_POR_RODADA = 3;
  const reconferir = todas
    .filter((m) => {
      const k = conhecidas.get(m.id);
      return k && !k.novo && agora - k.em > RECONFERIR_ANTIGO_MS;
    })
    .sort((a, b) => (conhecidas.get(a.id)?.em ?? 0) - (conhecidas.get(b.id)?.em ?? 0))
    .slice(0, RECONFERIR_POR_RODADA);

  const pendentes = [...nunca, ...reconferir];

  await emLotes(pendentes, EM_PARALELO, async (m) => {
    // Se o Notion falhar, a mentorada fica de fora só desta vez — sem anotar
    // nada, para a próxima visita tentar de novo.
    const novo = await temAreaDeMembros(m.id).catch(() => null);
    if (novo === null) return;
    conhecidas.set(m.id, { novo, em: agora });
    await db.from('notion_resolved_ids').upsert({
      section_key: chave(m.id),
      notion_id: novo ? 'novo' : 'antigo',
      resolved_at: new Date(agora).toISOString(),
    });
  });

  return todas.filter((m) => conhecidas.get(m.id)?.novo);
  }),
);

/**
 * As caixas que só existem no modelo novo.
 *
 * São três porque o modelo mudou duas vezes e as páginas antigas não foram
 * refeitas: "Área de membros" é de 2026, "Progresso da mentoria" apareceu
 * depois e "Sessões e tutorias da cliente" veio com o de 2027. Basta uma.
 *
 * "Mapa da cliente" parece servir e não serve: ele também aparece em página
 * antiga, debaixo de "Informações para a área da tutora". Um sinal só vale
 * quando falta no modelo velho, não quando sobra no novo.
 */
const SINAIS = [
  AREA_DE_MEMBROS.callout,
  AREA_DE_MEMBROS.calloutProgresso,
  AREA_DE_MEMBROS.calloutSessoes,
].map((s) => s.toLowerCase());

const textoDoCallout = (b: NotionBlock) =>
  ((b.callout as { rich_text?: { plain_text?: string }[] })?.rich_text ?? [])
    .map((t) => t.plain_text ?? '')
    .join('')
    .trim()
    .toLowerCase();

const temSinal = (blocos: NotionBlock[]) =>
  blocos.some((b) => b.type === 'callout' && SINAIS.includes(textoDoCallout(b)));

/**
 * A página já está no modelo novo?
 *
 * Olha o primeiro nível e, se não achar nada, entra nas fileiras de colunas.
 * No modelo de 2027 as caixas de cima vêm lado a lado, e uma fileira de
 * colunas esconde o que está dentro dela de quem só lê o primeiro nível: foi
 * assim que uma cliente criada no modelo novo não apareceu no app.
 */
async function temAreaDeMembros(mentoradaId: string): Promise<boolean> {
  const blocos = await getBlockChildren(mentoradaId);
  if (temSinal(blocos)) return true;

  const fileiras = blocos.filter((b) => b.type === 'column_list' && b.has_children);
  for (const fileira of fileiras) {
    const colunas = await getBlockChildren(fileira.id).catch(() => []);
    const dentro = await Promise.all(colunas.map((c) => getBlockChildren(c.id).catch(() => [])));
    if (dentro.some(temSinal)) return true;
  }

  return false;
}

async function emLotes<T>(itens: T[], tamanho: number, fn: (item: T) => Promise<void>): Promise<void> {
  for (let i = 0; i < itens.length; i += tamanho) {
    await Promise.all(itens.slice(i, i + tamanho).map(fn));
  }
}
