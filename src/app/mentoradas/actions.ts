'use server';

import { revalidatePath, updateTag } from 'next/cache';
import { exigirAcessoAMentorada } from '@/lib/session';
import { exigirMentoradaDoModeloNovo } from '@/lib/notion/guard';
import { marcarTarefa } from '@/lib/notion/tarefas';
import { atualizarValorDoMes, CAMPOS_EDITAVEIS_DO_MES, type CampoEditavelDoMes } from '@/lib/notion/gestao';
import { avaliar, NOTA_MAXIMA, NOTA_MINIMA } from '@/lib/avaliacoes';
import { sessoesPorCiclo } from '@/lib/notion/sessoesDaMentorada';
import { normalizarId } from '@/lib/notion/carteira';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { renomearCliente, trocarRetratoDaCliente } from '@/lib/notion/perfilDaCliente';
import { FOTO_MAXIMA_BYTES, nomeValido, NOME_MAXIMO } from '@/lib/perfil';

export async function alternarTarefa(form: FormData): Promise<void> {
  const mentoradaId = String(form.get('mentoradaId') ?? '');
  await exigirAcessoAMentorada(mentoradaId);
  const mentorada = await exigirMentoradaDoModeloNovo(mentoradaId);
  const tarefaId = String(form.get('tarefaId') ?? '');
  if (!tarefaId) return;

  // Se falhar (tarefa apagada no Notion no meio do caminho, Notion fora do ar),
  // a lista só é recarregada: ela mostra o estado real, sem derrubar a página.
  await marcarTarefa(mentorada.id, tarefaId, form.get('feita') === 'true').catch(() => false);
  revalidatePath(`/mentoradas/${mentorada.id}`);
}

export type ResultadoValor = { ok: true } | { ok: false; erro: string };

/** Um número da visão mensal financeira (faturamento, despesas…), gravado no mês dela no Notion. */
export async function salvarValorDoMes(
  mentoradaId: string,
  mesId: string,
  campo: CampoEditavelDoMes,
  valor: number | null,
): Promise<ResultadoValor> {
  await exigirAcessoAMentorada(mentoradaId);
  const mentorada = await exigirMentoradaDoModeloNovo(mentoradaId);

  if (!CAMPOS_EDITAVEIS_DO_MES.includes(campo)) return { ok: false, erro: 'Campo não editável.' };
  if (valor !== null && (!Number.isFinite(valor) || Math.abs(valor) > 1e12)) {
    return { ok: false, erro: 'Valor inválido.' };
  }

  try {
    const ok = await atualizarValorDoMes(mentorada.id, mesId, campo, valor);
    if (!ok) return { ok: false, erro: 'Esse mês não é desta mentorada.' };
  } catch {
    return { ok: false, erro: 'Não foi possível salvar agora.' };
  }

  revalidatePath(`/mentoradas/${mentorada.id}/gestao-de-resultados`);
  revalidatePath(`/mentoradas/${mentorada.id}`);
  return { ok: true };
}

export type ResultadoAvaliacao = { ok: true } | { ok: false; erro: string };

/**
 * A nota que a cliente dá a uma sessão realizada.
 *
 * A sessão é conferida contra as sessões dela antes de gravar: o id vem do
 * navegador, e sem essa conferência daria para avaliar a sessão de outra
 * pessoa mandando outro id. Sessão que ainda não aconteceu também não entra —
 * não há o que avaliar.
 */
export async function avaliarSessao(
  mentoradaId: string,
  sessaoId: string,
  nota: number,
  comentario: string,
): Promise<ResultadoAvaliacao> {
  // Fora do try de propósito: aqui dentro pode haver um redirecionamento, e
  // redirecionamento é coisa que o Next precisa receber, não engolir.
  await exigirAcessoAMentorada(mentoradaId);

  if (!Number.isInteger(nota) || nota < NOTA_MINIMA || nota > NOTA_MAXIMA) {
    return { ok: false, erro: 'Escolha de uma a cinco estrelas.' };
  }
  if (comentario.length > 2000) return { ok: false, erro: 'Comentário muito longo.' };

  // Clicar numa estrela nunca pode derrubar a página.
  //
  // Antes a ação usava o guarda da área, que chama `notFound()` quando não
  // acha a cliente, e lia o controle sem rede embaixo: qualquer tropeço de um
  // lado ou do outro — o controle fora do ar por um segundo, a lista ainda
  // fria — virava a tela de "alguma coisa não carregou", no lugar de uma
  // sessão que simplesmente não foi avaliada. Uma nota que não gravou é um
  // recado, não um desastre.
  try {
    const { mentoradasDoModeloNovo } = await import('@/lib/notion/modelo');
    const mentorada = (await mentoradasDoModeloNovo()).find(
      (m) => normalizarId(m.id) === normalizarId(mentoradaId),
    );
    if (!mentorada) return { ok: false, erro: 'Não foi possível salvar agora.' };

    const dados = await sessoesPorCiclo(mentorada).catch(() => null);
    const dela = dados?.sessoes.find((s) => normalizarId(s.id) === normalizarId(sessaoId));
    if (!dela) return { ok: false, erro: 'Essa sessão não é desta área.' };
    if (!dela.realizada) return { ok: false, erro: 'Essa sessão ainda não aconteceu.' };

    const ok = await avaliar(mentorada.id, sessaoId, nota, comentario);
    if (!ok) return { ok: false, erro: 'Não foi possível salvar agora.' };

    revalidatePath(`/mentoradas/${mentorada.id}`);
    revalidatePath(`/mentoradas/${mentorada.id}/processo`);
    return { ok: true };
  } catch (erro) {
    // O motivo fica no registro do servidor, onde dá para ir ver; na tela
    // dela, só o recado.
    console.error('[avaliarSessao]', erro);
    return { ok: false, erro: 'Não foi possível salvar agora.' };
  }
}

/* ------------------------------------------------------------------ *
 * O nome e a foto que a cliente escreve sobre si mesma.
 *
 * Decidido na reunião de 22/12/2026: ela edita os dois na própria área, e a
 * mudança vale no controle também — um nome só para a mesma pessoa, aqui e
 * lá. O motivo é prosaico e real: o cadastro não tem critério de nome e
 * sobrenome, e cada uma quer ser chamada de um jeito.
 * ------------------------------------------------------------------ */

export type ResultadoDoPerfil = { ok?: true; erro?: string };

/** O estado de partida dos dois formulários: nada salvo, nada errado. */
export const PERFIL_PARADO: ResultadoDoPerfil = {};

/**
 * Depois de escrever no controle, o que estava guardado vira mentira.
 *
 * `updateTag` e não `revalidateTag`: ela precisa ver o próprio nome agora, e
 * não a versão antiga enquanto a nova carrega atrás.
 */
function limparOGuardado(mentoradaId: string): void {
  updateTag('notion');
  revalidatePath('/mentoradas', 'layout');
  revalidatePath(`/mentoradas/${mentoradaId}`);
}

export async function salvarNomeDaCliente(
  _anterior: ResultadoDoPerfil,
  form: FormData,
): Promise<ResultadoDoPerfil> {
  const mentoradaId = String(form.get('mentoradaId') ?? '');
  await exigirAcessoAMentorada(mentoradaId);
  const mentorada = await exigirMentoradaDoModeloNovo(mentoradaId);

  const nome = nomeValido(String(form.get('nome') ?? ''));
  if (!nome) return { erro: `Escreva o nome com 2 a ${NOME_MAXIMO} letras.` };
  if (nome === mentorada.nome) return { ok: true };

  try {
    await renomearCliente(mentorada.id, nome);
  } catch {
    return { erro: 'O controle não aceitou o nome agora. Tente de novo em instantes.' };
  }

  // Todas as linhas da mesma página: uma cliente pode ter mais de um e-mail de
  // acesso (sócias), e o nome é o dela, não o do e-mail. É daqui que sai o
  // nome no pé do menu — sem isto ela trocaria o nome e continuaria sendo
  // chamada do jeito antigo.
  await supabaseAdmin()
    .from('mentoradas_acesso')
    .update({ nome })
    .eq('notion_page_id', normalizarId(mentorada.id))
    .then(undefined, () => null);

  limparOGuardado(mentorada.id);
  return { ok: true };
}

export async function salvarFotoDaCliente(
  _anterior: ResultadoDoPerfil,
  form: FormData,
): Promise<ResultadoDoPerfil> {
  const mentoradaId = String(form.get('mentoradaId') ?? '');
  await exigirAcessoAMentorada(mentoradaId);
  const mentorada = await exigirMentoradaDoModeloNovo(mentoradaId);

  const foto = form.get('foto');
  if (!(foto instanceof File) || foto.size === 0) return { erro: 'Escolha uma imagem.' };
  if (!foto.type.startsWith('image/')) return { erro: 'Isso não é uma imagem.' };
  if (foto.size > FOTO_MAXIMA_BYTES) return { erro: 'A imagem é grande demais. Tente uma menor que 8 MB.' };

  try {
    await trocarRetratoDaCliente(mentorada.id, foto);
  } catch {
    return { erro: 'Não consegui guardar essa foto agora. Tente de novo em instantes.' };
  }

  limparOGuardado(mentorada.id);
  return { ok: true };
}
