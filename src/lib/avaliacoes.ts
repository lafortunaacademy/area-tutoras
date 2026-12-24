import 'server-only';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { normalizarId } from '@/lib/notion/carteira';

/**
 * A nota que a cliente dá a uma sessão que já aconteceu: de uma a cinco
 * estrelas e, se ela quiser, um comentário.
 *
 * Uma por sessão: avaliar de novo troca a nota anterior, porque ela pode mudar
 * de ideia e não faz sentido guardar duas opiniões da mesma pessoa sobre a
 * mesma tarde.
 *
 * Quem chama já conferiu que a visitante pode mexer nesta mentorada.
 */

export type Avaliacao = {
  sessaoId: string;
  nota: number;
  comentario: string;
  avaliadaEm: string;
};

export const NOTA_MINIMA = 1;
export const NOTA_MAXIMA = 5;

type Linha = { sessao_id: string; nota: number; comentario: string | null; atualizada_em: string };

const paraAvaliacao = (l: Linha): Avaliacao => ({
  sessaoId: l.sessao_id,
  nota: l.nota,
  comentario: l.comentario ?? '',
  avaliadaEm: l.atualizada_em,
});

/** As avaliações da mentorada, por id de sessão. */
export async function avaliacoesDaMentorada(mentoradaId: string): Promise<Map<string, Avaliacao>> {
  const { data, error } = await supabaseAdmin()
    .from('tutoria_avaliacoes')
    .select('sessao_id, nota, comentario, atualizada_em')
    .eq('mentorada_id', normalizarId(mentoradaId));
  if (error) throw new Error(error.message);
  return new Map((data ?? []).map((l) => [normalizarId(l.sessao_id), paraAvaliacao(l as Linha)]));
}

/** Uma avaliação com a mentorada junto: para a lista de quem administra. */
export type AvaliacaoDeAlguem = Avaliacao & { mentoradaId: string };

/**
 * Todas as avaliações, de todas as mentoradas, da mais nova para a mais
 * velha.
 *
 * Quem chama confere que a visitante administra: esta lista atravessa as
 * clientes, e nenhuma delas pode ver a opinião da outra.
 */
export async function todasAsAvaliacoes(): Promise<AvaliacaoDeAlguem[]> {
  const { data, error } = await supabaseAdmin()
    .from('tutoria_avaliacoes')
    .select('mentorada_id, sessao_id, nota, comentario, atualizada_em')
    .order('atualizada_em', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map((l) => ({
    ...paraAvaliacao(l as Linha),
    mentoradaId: normalizarId((l as { mentorada_id: string }).mentorada_id),
  }));
}

/**
 * Grava a nota. Devolve false se a nota não for de uma a cinco — a tela já
 * impede, mas a ação de servidor é a porta de verdade.
 */
export async function avaliar(
  mentoradaId: string,
  sessaoId: string,
  nota: number,
  comentario: string,
): Promise<boolean> {
  if (!Number.isInteger(nota) || nota < NOTA_MINIMA || nota > NOTA_MAXIMA) return false;
  if (!sessaoId) return false;

  const { error } = await supabaseAdmin()
    .from('tutoria_avaliacoes')
    .upsert(
      {
        mentorada_id: normalizarId(mentoradaId),
        sessao_id: normalizarId(sessaoId),
        nota,
        // Comentário em branco vira vazio, não uma linha de espaços.
        comentario: comentario.trim() || null,
        atualizada_em: new Date().toISOString(),
      },
      { onConflict: 'mentorada_id,sessao_id' },
    );
  if (error) throw new Error(error.message);
  return true;
}
