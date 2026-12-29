import { MapPinned, Users } from 'lucide-react';
import { exigirAdmin, type Tutora } from '@/lib/session';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { Cabecalho } from '@/components/Cabecalho';
import { tutorasDoHub } from '@/lib/notion/hub';
import { mentoradasDoModeloNovo } from '@/lib/notion/modelo';
import { respostasSoltas } from '@/lib/notion/mapas';
import { carteiraDaTutora, normalizarId } from '@/lib/notion/carteira';
import { cadastrosGuardados } from '@/lib/notion/clientes';
import { sessoesDeTodas } from '@/lib/notion/sessoesDaMentorada';
import { ListaDeAcessos, NovoAcesso, type EstadoDaArea, type Pessoa } from './Acessos';
import { RespostasDoMapa } from './RespostasDoMapa';

export const dynamic = 'force-dynamic';

/**
 * As configurações do app — que é tudo o que o administrativo precisa ser.
 *
 * As duas áreas agora estão no cabeçalho, então a página abre direto no que só
 * existe aqui: quem entra, as respostas de mapa que ficaram sem dona e como o
 * app está ligado ao resto.
 */
export default async function AdminPage() {
  const sessao = await exigirAdmin();

  const [{ data: tutoras }, { data: clientes }, doHub, mentoradas, carteira, semDono, cadastros] = await Promise.all([
    supabaseAdmin().from('tutoras').select('*').order('nome').returns<Tutora[]>(),
    supabaseAdmin()
      .from('mentoradas_acesso')
      .select('id, nome, email, ativa, notion_page_id')
      .order('nome')
      .returns<{ id: string; nome: string; email: string; ativa: boolean; notion_page_id: string }[]>(),
    tutorasDoHub().catch(() => []),
    // `null` quer dizer "não deu para conferir agora", que é diferente de
    // "nenhuma". A diferença é o que decide se o botão de ver como ela vê
    // aparece: oferecido quando não dá para saber, ele leva a um 404.
    mentoradasDoModeloNovo().then(
      (l) => l,
      () => null,
    ),
    carteiraDaTutora().then(
      (l) => l,
      () => null,
    ),
    respostasSoltas().catch(() => []),
    // O cadastro do CRM é a lista de verdade das clientes. A tabela de acessos
    // só diz quem já entra: quem ainda não foi liberada não tem linha lá, e
    // por isso sumia desta tela inteira.
    cadastrosGuardados().then(
      (l) => l,
      () => null,
    ),
  ]);

  // O ciclo de cada uma sai do mesmo índice de sessões que a Visão geral usa,
  // então na prática já está guardado quando esta tela abre.
  const sessoesDelas = mentoradas
    ? await sessoesDeTodas(mentoradas).catch(() => new Map<string, { ciclos: string[] }>())
    : new Map<string, { ciclos: string[] }>();

  const doTime: Pessoa[] = (tutoras ?? []).map((t) => ({
    id: t.id,
    nome: t.nome,
    email: t.email,
    ativa: t.ativa,
    admin: t.is_admin,
    fotoId: t.notion_tutora_page_id,
    foto: t.foto,
    euMesma: t.id === sessao.real.id,
  }));
  // Três coisas diferentes impedem o "ver como ela vê", e cada uma pede uma
  // frase: a página saiu do Notion, a página existe mas ainda está no modelo
  // antigo (a área nova dela não foi montada), ou o controle não respondeu e
  // não dá para saber. Antes todas viravam "sem página no Notion", e a
  // terceira nem isso: o botão aparecia e o clique caía num 404.
  const novas = mentoradas ? new Set(mentoradas.map((m) => normalizarId(m.id))) : null;
  const noNotion = carteira ? new Set(carteira.map((m) => normalizarId(m.id))) : null;

  const estadoDaArea = (pageId: string): EstadoDaArea => {
    const id = normalizarId(pageId);
    if (!novas) return 'desconhecido';
    if (novas.has(id)) return 'pronta';
    if (noNotion && !noNotion.has(id)) return 'sem-pagina';
    return 'area-antiga';
  };

  // Para as listas de escolher ("liberar acesso", "mapa sem dona") a leitura
  // que falhou é uma lista vazia mesmo: lá não há 404 a evitar.
  const paraEscolher = (mentoradas ?? []).map((m) => ({ id: m.id, nome: m.nome }));

  // A lista de clientes, montada do cadastro para fora.
  //
  // Cada cadastro do CRM que já tem área de membros ligada vira uma linha,
  // tenha acesso ou não; quem já tem acesso traz o interruptor de sempre, e
  // quem não tem traz o botão de liberar com o e-mail que o cadastro já
  // carrega. No fim entram as liberações que não têm cadastro nenhum (um
  // e-mail digitado à mão, um teste): elas existem e precisam aparecer.
  const porEmail = new Map((clientes ?? []).map((c) => [c.email.trim().toLowerCase(), c]));
  const porArea = new Map((mentoradas ?? []).map((m) => [normalizarId(m.id), m]));
  const cicloDe = (id: string): string | null => {
    const m = porArea.get(normalizarId(id));
    return m ? (sessoesDelas.get(m.id)?.ciclos[0] ?? null) : null;
  };

  const comCadastro: Pessoa[] = (cadastros ?? [])
    .filter((c) => c.areaId)
    .map((c) => {
      const acesso = porEmail.get(c.email);
      const areaId = c.areaId as string;
      const naArea = porArea.get(normalizarId(areaId));
      return {
        id: acesso?.id ?? c.id,
        nome: naArea?.nome || c.nome,
        email: c.email,
        ativa: acesso?.ativa ?? false,
        mentoradaId: areaId,
        cadastroId: c.id,
        area: estadoDaArea(areaId),
        ciclo: cicloDe(areaId),
        aLiberar: !acesso,
      };
    })
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

  const comCadastroEmail = new Set((cadastros ?? []).filter((c) => c.areaId).map((c) => c.email));
  const soNoBanco: Pessoa[] = (clientes ?? [])
    .filter((c) => !comCadastroEmail.has(c.email.trim().toLowerCase()))
    .map((c) => ({
      ...c,
      mentoradaId: c.notion_page_id,
      area: estadoDaArea(c.notion_page_id),
      ciclo: cicloDe(c.notion_page_id),
    }));

  const daCasa: Pessoa[] = [...comCadastro, ...soNoBanco];
  const semArea = (cadastros ?? []).filter((c) => !c.areaId);

  return (
    <div className="min-h-dvh">
      <div className="lg:hidden">
        <Cabecalho sessao={sessao} area="admin" />
      </div>

      {/* Largo, mas um quadro ainda. São tabelas de gente — nome, e-mail, o
          que a pessoa é, se entra —, e espremidas numa coluna de meio monitor
          as colunas brigavam entre si. De ponta a ponta da tela, porém, a
          linha fica comprida demais para o olho acompanhar. Aqui no meio
          cabem as cinco colunas e a página continua tendo margem. */}
      <div className="mx-auto w-full max-w-[84rem] px-6 py-10">
        <h1 className="display text-3xl italic">Olá, {sessao.real.nome.split(' ')[0]}.</h1>

        <section className="mt-8">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-medium">
            <Users aria-hidden size={18} className="text-marca" />
            Acessos
          </h2>

          <div className="space-y-5">
            <div className="overflow-hidden rounded-xl border border-borda bg-superficie">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-borda px-5 py-3">
                <h3 className="text-sm font-medium">Time interno</h3>
                <p className="text-xs text-texto-suave">
                  {doTime.filter((p) => p.ativa).length} com acesso · {doTime.length} no total
                </p>
              </div>
              <ListaDeAcessos tabela="tutoras" pessoas={doTime} comVerComo removivel />
              <NovoAcesso tipo="tutora" pessoas={doHub.map((t) => ({ id: t.id, nome: t.nome }))} />
            </div>

            <div className="overflow-hidden rounded-xl border border-borda bg-superficie">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-borda px-5 py-3">
                <h3 className="text-sm font-medium">Clientes</h3>
                <p className="text-xs text-texto-suave">
                  {cadastros === null
                    ? 'o controle não respondeu agora'
                    : `${daCasa.filter((p) => p.ativa).length} com acesso · ${daCasa.length} com área no cadastro`}
                </p>
              </div>
              <ListaDeAcessos tabela="mentoradas_acesso" pessoas={daCasa} removivel />
              {semArea.length > 0 ? (
                <details className="border-t border-borda px-5 py-3 text-xs text-texto-suave">
                  <summary className="cursor-pointer">
                    {semArea.length} cadastros do CRM ainda sem área de membros ligada
                  </summary>
                  <p className="mt-2">
                    Sem a área ligada no cadastro não há o que liberar: o acesso precisa saber qual área
                    abrir. Ligue a área na linha dela no controle e ela aparece aqui em cima.
                  </p>
                  <ul className="mt-2 columns-2 gap-4">
                    {semArea.map((c) => (
                      <li key={c.id} className="break-inside-avoid py-0.5">
                        {c.nome}
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
              <NovoAcesso tipo="cliente" pessoas={paraEscolher} />
            </div>
          </div>
        </section>

        <section className="mt-12">
          <h2 className="flex items-center gap-2 text-lg font-medium">
            <MapPinned aria-hidden size={18} className="text-marca" />
            Mapas sem dona
          </h2>
          <p className="mt-1 mb-4 max-w-2xl text-sm text-texto-suave">
            Respostas do formulário do Mapa da cliente que o app não conseguiu ligar a ninguém, porque o
            e-mail não está no cadastro e o nome não bateu. Escolha a mentorada e a resposta vai para a área dela.
          </p>

          <RespostasDoMapa pendentes={semDono} mentoradas={paraEscolher} />
        </section>

      </div>
    </div>
  );
}
