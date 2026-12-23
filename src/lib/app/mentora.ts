/**
 * O que o app mostra a uma mentora — a regra, sem dependências para poder ser
 * testada sozinha. Só entra o que é dela: as próximas tutorias e quem ela já
 * atendeu. Valores de pagamento ficam de fora.
 */

type SessaoFeita = { data: string | null; mentoradaIds: string[]; mentoria: string };
type Agendada = SessaoFeita & { id: string; sessao: string; status: string };

const normalizar = (id: string) => id.replace(/-/g, '').toLowerCase();

export function visaoDaMentora(
  proximas: Agendada[],
  feitas: SessaoFeita[],
  carteira: { id: string; nome: string }[],
) {
  const nomes = new Map(carteira.map((m) => [normalizar(m.id), m.nome]));
  const nomeDe = (ids: string[]) =>
    ids.map((id) => nomes.get(normalizar(id))).filter(Boolean).join(', ');

  const mentoradas = new Map<string, { id: string; nome: string; mentoria: string; sessoes: number; ultima: string | null }>();
  for (const s of feitas) {
    for (const id of s.mentoradaIds) {
      const nome = nomes.get(normalizar(id));
      if (!nome) continue;
      const atual = mentoradas.get(normalizar(id)) ?? { id, nome, mentoria: s.mentoria, sessoes: 0, ultima: null };
      atual.sessoes += 1;
      if (s.data && (!atual.ultima || s.data > atual.ultima)) {
        atual.ultima = s.data;
        atual.mentoria = s.mentoria;
      }
      mentoradas.set(normalizar(id), atual);
    }
  }

  return {
    proximas: proximas.map((p) => ({
      id: p.id,
      sessao: p.sessao,
      data: p.data,
      status: p.status,
      mentorada: nomeDe(p.mentoradaIds),
    })),
    mentoradas: [...mentoradas.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
  };
}
