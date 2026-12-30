import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { supabaseServer } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';

export const COOKIE_VER_COMO = 'ver_como';
/** O mesmo "ver como", do outro lado: a área de membros pelos olhos da cliente. */
export const COOKIE_VER_COMO_MENTORADA = 'ver_como_mentorada';

export type Tutora = {
  id: string;
  email: string;
  nome: string;
  notion_tutora_page_id: string;
  ativa: boolean;
  is_admin: boolean;
  /** Retrato de quem não tem página na base Tutoras; quem tem puxa a foto de lá. */
  foto: string | null;
};

export type Sessao = {
  /** A tutora cujos dados estão sendo exibidos. */
  tutora: Tutora;
  /** Quem está de fato logada. Igual a `tutora`, exceto durante um "ver como". */
  real: Tutora;
  verComo: boolean;
};

function segredo(): string {
  const s = process.env.PREVIEW_COOKIE_SECRET;
  if (!s) throw new Error('PREVIEW_COOKIE_SECRET não configurado.');
  return s;
}

function assinar(valor: string): string {
  return createHmac('sha256', segredo()).update(valor).digest('hex');
}

export function assinarPreview(tutoraId: string): string {
  return `${tutoraId}.${assinar(tutoraId)}`;
}

/** Devolve o ID só se a assinatura confere — um cookie forjado não passa. */
function lerPreview(cookie: string | undefined): string | null {
  if (!cookie) return null;
  const corte = cookie.lastIndexOf('.');
  if (corte < 1) return null;

  const id = cookie.slice(0, corte);
  const mac = cookie.slice(corte + 1);
  const esperado = assinar(id);

  if (mac.length !== esperado.length) return null;
  if (!timingSafeEqual(Buffer.from(mac), Buffer.from(esperado))) return null;
  return id;
}

/**
 * Sessão da requisição. É o único ponto do app que decide "quem é você".
 *
 * O cookie de "ver como" nunca é confiado sozinho: além da assinatura, o
 * servidor reconfirma no banco que quem está logada é admin. Perder o admin
 * derruba o preview na hora.
 */
export function supabaseConfigurado(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
      process.env.SUPABASE_SERVICE_ROLE_KEY,
  );
}

/**
 * Uma falha de rede não é um "você não tem acesso".
 *
 * Confundir as duas coisas derrubava quem já estava logada: o banco piscava, a
 * consulta voltava vazia e o app mandava a pessoa para a tela de login como se
 * ela nunca tivesse entrado. Agora tenta de novo e, se ainda falhar, estoura
 * um erro de verdade, que vira uma tela dizendo o que houve.
 */
async function lerDoBanco<T>(
  consulta: () => PromiseLike<{ data: T | null; error: { message: string } | null }>,
): Promise<T | null> {
  for (let tentativa = 0; tentativa < 2; tentativa++) {
    const { data, error } = await consulta();
    if (!error) return data;

    console.error('[session] leitura falhou:', error.message);
    if (tentativa === 0) await new Promise((r) => setTimeout(r, 300));
  }

  throw new Error('NAO_CONSEGUI_CONFERIR_O_ACESSO');
}

export async function getSessao(): Promise<Sessao | null> {
  // Sem credenciais não há sessão possível — a tela de login diz o que falta
  // em vez de estourar um stack trace.
  if (!supabaseConfigurado()) return null;

  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.email) return null;

  const db = supabaseAdmin();
  const real = await lerDoBanco<Tutora>(() =>
    db.from('tutoras').select('*').eq('email', user.email!.toLowerCase()).maybeSingle<Tutora>(),
  );

  if (!real || !real.ativa) return null;

  const preview = lerPreview((await cookies()).get(COOKIE_VER_COMO)?.value);
  if (preview && real.is_admin && preview !== real.id) {
    const { data: alvo } = await db
      .from('tutoras')
      .select('*')
      .eq('id', preview)
      .maybeSingle<Tutora>();

    if (alvo) return { tutora: alvo, real, verComo: true };
  }

  return { tutora: real, real, verComo: false };
}

/**
 * Acesso de uma mentorada à área de membros. Não é tutora: entra com o próprio
 * e-mail e só enxerga a própria página.
 */
export type AcessoMentorada = {
  id: string;
  email: string;
  nome: string;
  notion_page_id: string;
  ativa: boolean;
};

export async function getAcessoMentorada(): Promise<AcessoMentorada | null> {
  if (!supabaseConfigurado()) return null;

  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return null;

  const data = await lerDoBanco<AcessoMentorada>(() =>
    supabaseAdmin()
      .from('mentoradas_acesso')
      .select('*')
      .eq('email', user.email!.toLowerCase())
      .maybeSingle<AcessoMentorada>(),
  );

  return data?.ativa ? data : null;
}

/**
 * Quem está vendo a área das mentoradas: o administrativo (vê todas) ou uma
 * mentorada (vê só a própria página).
 */
export type Visitante = {
  nome: string;
  admin: boolean;
  /** Está vendo a área como uma mentorada, sem ser ela. */
  verComo?: boolean;
  /** Preenchido só quando quem entrou é a própria mentorada. */
  mentoradaId: string | null;
};

export async function getVisitante(): Promise<Visitante | null> {
  const sessao = await getSessao();
  if (sessao) {
    // Tutora que também é cliente: ela entra pelo app do time e tem área
    // própria aqui. Sem isto, a porta ficava fechada justamente para quem já
    // está logada, e a área dela só abriria saindo da conta.
    if (!sessao.real.is_admin) {
      const dela = await getAcessoMentorada();
      return dela ? { nome: dela.nome, admin: false, mentoradaId: dela.notion_page_id } : null;
    }

    // "Ver como" uma cliente: a tela inteira passa a ser a dela, inclusive o
    // que ela não vê. A assinatura do cookie é conferida como a das tutoras.
    const preview = lerPreview((await cookies()).get(COOKIE_VER_COMO_MENTORADA)?.value);
    if (preview) {
      const { data: alvo } = await supabaseAdmin()
        .from('mentoradas_acesso')
        .select('nome, notion_page_id')
        .eq('notion_page_id', preview)
        // Uma cliente pode ter vários e-mails de acesso (sócios, por exemplo),
        // e aí são várias linhas apontando para a mesma página. Sem o limite,
        // a busca falha por achar mais de uma e o "ver como" não abre. A
        // primeira basta: todas trazem o mesmo nome e a mesma página.
        .order('created_at')
        .limit(1)
        .maybeSingle<{ nome: string; notion_page_id: string }>();

      if (alvo) return { nome: alvo.nome, admin: false, mentoradaId: alvo.notion_page_id, verComo: true };
    }

    return { nome: sessao.real.nome, admin: true, mentoradaId: null };
  }

  const acesso = await getAcessoMentorada();
  return acesso ? { nome: acesso.nome, admin: false, mentoradaId: acesso.notion_page_id } : null;
}

/** Porta da área das mentoradas: admin ou mentorada com acesso. */
export async function exigirVisitante(): Promise<Visitante> {
  const visitante = await getVisitante();
  if (!visitante) redirect((await getSessao()) ? '/painel' : '/login');
  return visitante;
}

/** A mesma porta, para uma mentorada específica: a própria mentorada ou o admin. */
export async function exigirAcessoAMentorada(mentoradaId: string): Promise<Visitante> {
  const visitante = await exigirVisitante();
  const { normalizarId } = await import('@/lib/notion/carteira');
  if (!visitante.admin && normalizarId(visitante.mentoradaId ?? '') !== normalizarId(mentoradaId)) {
    redirect(`/mentoradas/${visitante.mentoradaId}`);
  }
  return visitante;
}

/** Para onde mandar quem acabou de entrar. */
export async function destinoDepoisDoLogin(): Promise<string> {
  const sessao = await getSessao();
  // Quem administra abre na área inicial, que é a dela; a tutora abre no painel.
  if (sessao) return sessao.real.is_admin ? '/admin' : '/painel';
  const acesso = await getAcessoMentorada();
  return acesso ? `/mentoradas/${acesso.notion_page_id}` : '/painel';
}

/** Igual a `getSessao`, mas manda para o login em vez de devolver null. */
export async function exigirSessao(): Promise<Sessao> {
  const sessao = await getSessao();
  if (!sessao) redirect('/login');
  return sessao;
}

export async function exigirAdmin(): Promise<Sessao> {
  const sessao = await exigirSessao();
  if (!sessao.real.is_admin) redirect('/painel');
  return sessao;
}
