import 'server-only';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getDatabase, queryDatabase, updatePage } from './client';
import { resolverDatabaseId } from './resolver';
import { CRM, ordenarCiclos } from './config';
import { mentoradasDoModeloNovo } from './modelo';
import { normalizarId } from './carteira';
import { relationIds, texto, titulo } from './props';
import { hojeEmSaoPaulo } from '@/lib/hoje';
import { CATALOGO, guardado } from './cache';

/**
 * Antes desta data nenhuma cliente é liberada sozinha.
 *
 * Decisão do alinhamento de 22/12/2026: as áreas são migradas até o dia 30, mas
 * nada chega às clientes antes de 4 de janeiro, quando sai a mensagem de
 * boas-vindas com o mapa e o PDF. A equipe está em recesso até lá, e cliente
 * que entrasse agora encontraria a área pela metade, sem ninguém para
 * responder.
 *
 * A trava é só da liberação automática: o Administrativo continua liberando à
 * mão quem precisar, uma a uma, como foi com a Camila.
 *
 * Passado o dia 4, esta constante não faz mais nada e pode sair.
 */
const LIBERAR_SOZINHO_A_PARTIR_DE = '2027-01-04';

const aindaEmRecesso = () => hojeEmSaoPaulo() < LIBERAR_SOZINHO_A_PARTIR_DE;

/**
 * O cadastro das clientes, na base "CRM clientes" do Notion.
 *
 * É lá que o e-mail da cliente é preenchido quando ela entra, e é de lá que sai
 * o vínculo com a área de membros dela. Com os dois, o app libera o acesso
 * sozinho: ninguém precisa recadastrar e-mail no administrativo.
 */

export type Cadastro = {
  id: string;
  nome: string;
  email: string;
  /** Página da área de membros dela; vazio quando o cadastro ainda não foi ligado. */
  areaId: string | null;
  /** Como está no CRM: Em andamento, Onboarding, Finalizada… */
  status: string;
  /**
   * O ciclo de agora.
   *
   * No cadastro ficam todos os ciclos por que ela passou, sem ordem; o de
   * agora é o de maior número. Vem daqui, e não das sessões: a relação está
   * preenchida em todas as clientes com área, e o campo Ciclo das sessões,
   * em seis.
   */
  ciclo: string | null;
};

export async function cadastrosDasClientes(): Promise<Cadastro[]> {
  const dbId = await resolverDatabaseId('crm');
  const [linhas, ciclos] = await Promise.all([
    queryDatabase(dbId, { limite: 500 }),
    nomesDosCiclos().catch(() => ({}) as Record<string, string>),
  ]);

  return linhas.map((p) => {
    const dela = relationIds(p, CRM.ciclos)
      .map((id) => ciclos[normalizarId(id)])
      .filter((n): n is string => Boolean(n));

    return {
      id: p.id,
      nome: texto(p, CRM.nome) || titulo(p),
      email: texto(p, CRM.email).trim().toLowerCase(),
      areaId: relationIds(p, CRM.areaDeMembros).map(normalizarId)[0] ?? null,
      status: texto(p, CRM.status),
      ciclo: ordenarCiclos(dela)[0] ?? null,
    };
  });
}

/**
 * Os ciclos pelo nome, por id. Uma leitura só.
 *
 * A base dos ciclos sai do próprio esquema do CRM, pela coluna que aponta
 * para ela: ninguém precisa guardar mais um id em lugar nenhum.
 */
const nomesDosCiclos = guardado(
  'ciclos-das-clientes',
  async (): Promise<Record<string, string>> => {
    const crm = await resolverDatabaseId('crm');
    const esquema = await getDatabase(crm);
    const coluna = esquema.properties?.[CRM.ciclos] as { relation?: { database_id?: string } } | undefined;
    const dbId = coluna?.relation?.database_id;
    if (!dbId) return {};

    const linhas = await queryDatabase(dbId, { limite: 300 });
    const porId: Record<string, string> = {};
    for (const p of linhas) porId[normalizarId(p.id)] = titulo(p);
    return porId;
  },
  CATALOGO,
);

/**
 * Corrige o e-mail de um cadastro, lá no controle.
 *
 * O cadastro é a origem: é dele que sai o e-mail que libera o acesso, e é
 * nele que o erro de digitação precisa sumir. Corrigir só aqui no app seria
 * criar um segundo e-mail da mesma pessoa, e na próxima leitura o errado
 * voltaria.
 */
export async function trocarEmailDoCadastro(cadastroId: string, email: string): Promise<void> {
  await updatePage(cadastroId, { [CRM.email]: { email } });
}

/**
 * O mesmo cadastro, guardado por alguns minutos.
 *
 * São duzentas linhas, e três idas ao controle para trazê-las. A tela de
 * acessos é a única que precisa da lista inteira, e ela não muda de minuto a
 * minuto: cadastro novo aparece na próxima leitura.
 */
export const cadastrosGuardados = guardado('cadastros-das-clientes', cadastrosDasClientes, CATALOGO);

/**
 * O usuário de login da cliente.
 *
 * Autorizar e conseguir entrar são duas coisas: a linha em `mentoradas_acesso`
 * diz de quem é a área, e o usuário do Supabase é o que permite pedir o
 * código. Ninguém se cadastra sozinho na porta de entrada, então quem libera
 * cria os dois. Sem isso, a cliente que vem pela automação do CRM fica
 * autorizada e mesmo assim ouve que o link não pôde ser enviado.
 *
 * Já existir não é erro: é só uma cliente que já tinha login.
 */
async function criarLogin(email: string): Promise<void> {
  const { error } = await supabaseAdmin().auth.admin.createUser({ email, email_confirm: true });
  if (error && !/already|exists|registered/i.test(error.message)) {
    console.error('[clientes] não criei o login de', email, error.message);
  }
}

export type AcessoLiberado = { email: string; nome: string; mentoradaId: string };

export type ResultadoDosAcessos = {
  /** Acessos criados agora. */
  liberados: AcessoLiberado[];
  /** Quem trocou de e-mail no cadastro: o antigo deixou de valer. */
  trocados: { de: string; para: string; nome: string }[];
  /** Acessos tirados porque o cadastro não tem mais e-mail (ou a cliente saiu). */
  removidos: string[];
  /** Cadastro com e-mail, mas sem área de membros ligada: o app não sabe de quem é. */
  semArea: Cadastro[];
};

/**
 * Deixa os acessos do app iguais ao cadastro do Notion.
 *
 * O e-mail do cadastro é a fonte: criar lá cria aqui, trocar lá troca aqui
 * (o antigo para de valer) e apagar lá tira o acesso. Só mexe nos acessos que
 * vieram do cadastro — os liberados à mão no Administrativo ficam como estão.
 */
export async function liberarAcessosDoCadastro(): Promise<ResultadoDosAcessos> {
  const cadastros = await cadastrosDasClientes();

  // No recesso a varredura só olha: nada é criado, trocado nem tirado. A lista
  // de "sem área" continua saindo, que é o que serve para preparar a virada.
  if (aindaEmRecesso()) {
    return { liberados: [], trocados: [], removidos: [], semArea: cadastros.filter((c) => c.email && !c.areaId) };
  }
  const doCadastro = cadastros.filter((c) => c.email && c.areaId);

  // Só entra quem já está no modelo novo da área de membros.
  //
  // O cadastro tem cliente de 2024 em diante, e nove delas continuam com a
  // área ligada. Sem este corte, todas ganhariam acesso de uma vez na primeira
  // vez que a automação rodasse. O modelo da área é o sinal certo: ele diz que
  // a área está pronta para ser aberta, e não só que a linha existe.
  //
  // Falhou a leitura do modelo? Ninguém é liberado. Numa lista vazia por erro,
  // abrir para todo mundo seria o pior dos dois enganos.
  const novas = await mentoradasDoModeloNovo().catch(() => null);
  const podeEntrar = novas && new Set(novas.map((m) => normalizarId(m.id)));

  const db = supabaseAdmin();
  const { data: atuais } = await db
    .from('mentoradas_acesso')
    .select('id, email, notion_page_id, origem')
    .eq('origem', 'cadastro');

  const existentes = (atuais ?? []).map((a) => ({
    id: String(a.id),
    email: String(a.email).trim().toLowerCase(),
    mentoradaId: normalizarId(String(a.notion_page_id)),
  }));

  const liberados: AcessoLiberado[] = [];
  const trocados: { de: string; para: string; nome: string }[] = [];

  for (const c of doCadastro) {
    const daMentorada = existentes.find((a) => a.mentoradaId === c.areaId);

    if (!daMentorada) {
      // Área ainda no modelo antigo: nada a fazer. Quando ela for migrada, a
      // próxima passada libera sozinha.
      if (!podeEntrar?.has(c.areaId!)) continue;

      // Pode já existir um acesso manual com esse mesmo e-mail: aí não há o que fazer.
      const { data: mesmoEmail } = await db.from('mentoradas_acesso').select('id').eq('email', c.email).maybeSingle();
      if (mesmoEmail) continue;

      await db
        .from('mentoradas_acesso')
        .insert({ email: c.email, nome: c.nome, notion_page_id: c.areaId, ativa: true, origem: 'cadastro' });
      await criarLogin(c.email);
      liberados.push({ email: c.email, nome: c.nome, mentoradaId: c.areaId! });
      continue;
    }

    if (daMentorada.email !== c.email) {
      await db.from('mentoradas_acesso').update({ email: c.email, nome: c.nome }).eq('id', daMentorada.id);
      await criarLogin(c.email);
      trocados.push({ de: daMentorada.email, para: c.email, nome: c.nome });
    }
  }

  // Cadastro sem e-mail (ou cliente que saiu da base): o acesso dela sai junto.
  const vivos = new Set(doCadastro.map((c) => `${c.areaId}|${c.email}`));
  const sobrando = existentes.filter((a) => !vivos.has(`${a.mentoradaId}|${a.email}`));
  const removidos: string[] = [];
  for (const a of sobrando) {
    const trocou = trocados.some((t) => t.de === a.email);
    if (trocou) continue;
    await db.from('mentoradas_acesso').delete().eq('id', a.id);
    removidos.push(a.email);
  }

  return {
    liberados,
    trocados,
    removidos,
    // A lista de "sem área" continua sendo a do cadastro inteiro: ela existe
    // para você enxergar o que falta ligar, e não para decidir quem entra.
    semArea: cadastros.filter((c) => c.email && !c.areaId),
  };
}

/**
 * Libera uma cliente só, pelo e-mail que ela digitou na porta de entrada.
 *
 * O agendamento passa uma vez por dia e varre o cadastro inteiro; este caminho
 * é para o minuto em que ela tenta entrar. Entre preencher o formulário e
 * querer ver a área costuma haver bem menos tempo do que isso, e esperar a
 * próxima passada é a diferença entre "já está lá" e "tenta amanhã".
 *
 * As travas são as mesmas da varredura: e-mail no cadastro, área de membros
 * ligada e área já no modelo novo. Quem não passa nas três continua de fora,
 * e a porta responde a mesma coisa para todo mundo.
 *
 * Devolve `true` quando a cliente passou a ter acesso agora.
 */
export async function liberarAcessoDoEmail(email: string): Promise<boolean> {
  const alvo = email.trim().toLowerCase();
  if (!alvo || aindaEmRecesso()) return false;

  const dbId = await resolverDatabaseId('crm');
  const linhas = await queryDatabase(dbId, {
    filter: { property: CRM.email, email: { equals: alvo } },
    limite: 5,
  }).catch(() => []);

  const cadastro = linhas
    .map((p) => ({
      nome: texto(p, CRM.nome) || titulo(p),
      areaId: relationIds(p, CRM.areaDeMembros).map(normalizarId)[0] ?? null,
    }))
    .find((c) => c.areaId);

  if (!cadastro?.areaId) return false;

  const novas = await mentoradasDoModeloNovo().catch(() => null);
  if (!novas?.some((m) => normalizarId(m.id) === cadastro.areaId)) return false;

  const db = supabaseAdmin();
  // Já ter acesso não é motivo para criar outro: pode ser um acesso manual com
  // esse e-mail, e nesse caso quem manda é o que já está lá.
  const { data: existente } = await db.from('mentoradas_acesso').select('id').eq('email', alvo).maybeSingle();
  if (existente) return false;

  const { error } = await db
    .from('mentoradas_acesso')
    .insert({ email: alvo, nome: cadastro.nome, notion_page_id: cadastro.areaId, ativa: true, origem: 'cadastro' });
  if (error) {
    console.error('[clientes] não liberei', alvo, error.message);
    return false;
  }

  await criarLogin(alvo);
  return true;
}
