/**
 * Quem é a mentorada de um pedido do app — a regra, sem dependências pesadas
 * para poder ser testada sozinha.
 *
 * O app não usa cookie: manda o token de sessão do Supabase em
 * `Authorization: Bearer`. O servidor confirma o token com o Supabase e só
 * então procura o cadastro de acesso pelo e-mail que o token prova. O ID da
 * mentorada NUNCA vem do pedido (nem na URL, nem no corpo).
 */

export type AcessoDoApp = { email: string; nome: string; notionPageId: string };

export type Dependencias = {
  /** Devolve o e-mail provado pelo token, ou null se o token não vale. */
  emailDoToken: (jwt: string) => Promise<string | null>;
  /** O cadastro de acesso ativo para o e-mail, ou null. */
  acessoDoEmail: (email: string) => Promise<AcessoDoApp | null>;
};

/** "Bearer abc" → "abc". Qualquer outra coisa → null. */
export function tokenDoCabecalho(cabecalho: string | null | undefined): string | null {
  const m = /^Bearer\s+(\S+)$/i.exec(cabecalho?.trim() ?? '');
  return m ? m[1] : null;
}

export async function identificar(
  cabecalho: string | null | undefined,
  deps: Dependencias,
): Promise<AcessoDoApp | null> {
  const jwt = tokenDoCabecalho(cabecalho);
  if (!jwt) return null;
  const email = (await deps.emailDoToken(jwt))?.trim().toLowerCase();
  if (!email) return null;
  return deps.acessoDoEmail(email);
}
