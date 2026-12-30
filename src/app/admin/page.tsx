import Link from 'next/link';
import { MapPinned, Users } from 'lucide-react';
import { exigirAdmin, type Tutora } from '@/lib/session';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { Cabecalho } from '@/components/Cabecalho';
import { tutorasDoHub } from '@/lib/notion/hub';
import { mentoradasDoModeloNovo } from '@/lib/notion/modelo';
import { respostasSoltas } from '@/lib/notion/mapas';
import { carteiraDaTutora, normalizarId } from '@/lib/notion/carteira';
import { cadastrosGuardados } from '@/lib/notion/clientes';
import { CRM_ATIVAS, CRM_EQUIPE } from '@/lib/notion/config';
import { produtoDaMentorada } from '@/lib/notion/produtoDaCliente';
import { coresDosCiclos } from '@/lib/notion/sessoesDaMentorada';
import { NOME_DO_PROGRAMA } from '@/lib/produto';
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
export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ clientes?: string }>;
}) {
  const sessao = await exigirAdmin();
  const { clientes: filtroPedido } = await searchParams;
  const filtro = filtroPedido === 'inativas' || filtroPedido === 'todas' ? filtroPedido : 'ativas';

  const [
    { data: tutoras },
    { data: clientes },
    doHub,
    mentoradas,
    carteira,
    semDono,
    cadastros,
    coresDeCiclo,
  ] = await Promise.all([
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
    // A etiqueta do ciclo com a cor que ele tem no controle, a mesma da lista
    // de sessões.
    coresDosCiclos().catch(() => ({}) as Record<string, string>),
  ]);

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
  // O CRM é quem sabe quem é cliente, em que status está e em que ciclo. Cada
  // cadastro vira uma linha, tenha acesso ou não: quem já entra traz o
  // interruptor, quem não entra traz o botão de liberar com o e-mail que o
  // cadastro já carrega. No fim entram as liberações que não têm cadastro
  // nenhum — um e-mail digitado à mão, um teste —, que existem e precisam
  // aparecer em qualquer filtro.
  const porEmail = new Map((clientes ?? []).map((c) => [c.email.trim().toLowerCase(), c]));
  const porArea = new Map((mentoradas ?? []).map((m) => [normalizarId(m.id), m]));

  // Ativa é quem está em andamento E já tem área ligada no cadastro. Sem a
  // área não há o que liberar nem o que abrir: a linha seria um nome com
  // cinco traços.
  //
  // Inativa é pelo status, só. A cliente em andamento que ainda não foi
  // ligada a uma área não é inativa coisa nenhuma — ela fica fora dos dois
  // recortes e aparece em Todas, que é onde se procura alguém que sumiu.
  const ativa = (c: { status: string; areaId: string | null }) =>
    CRM_ATIVAS.includes(c.status) && Boolean(c.areaId);
  const inativa = (c: { status: string }) => !CRM_ATIVAS.includes(c.status);
  // A mesma base guarda a equipe, com status que só fazem sentido para ela.
  const todosOsCadastros = (cadastros ?? []).filter((c) => !CRM_EQUIPE.includes(c.status));
  const escolhidos = todosOsCadastros.filter((c) =>
    filtro === 'todas' ? true : filtro === 'ativas' ? ativa(c) : inativa(c),
  );

  const comCadastro: Pessoa[] = (
    await Promise.all(
      escolhidos.map(async (c) => {
        const acesso = porEmail.get(c.email);
        const naArea = c.areaId ? porArea.get(normalizarId(c.areaId)) : undefined;
        const produto = naArea
          ? await produtoDaMentorada(naArea.mentoria, naArea.produtoIds).catch(() => null)
          : null;
        const programa = produto ? NOME_DO_PROGRAMA[produto] : '';

        return {
          id: acesso?.id ?? c.id,
          nome: naArea?.nome || c.nome,
          email: c.email,
          ativa: acesso?.ativa ?? false,
          foto: naArea?.foto ?? null,
          mentoradaId: c.areaId ?? undefined,
          cadastroId: c.id,
          /*
           * Sem produto ligado, não se libera.
           *
           * É o produto que decide o que a área mostra — o HUB, as calls, o
           * mapa inteiro ou só o do dinheiro. Sem ele a área abriria tudo para
           * todo mundo, que é o contrário do combinado. Então a cliente
           * continua na lista, para dar para ver o que falta, mas no lugar do
           * botão aparece o motivo.
           */
          area: !c.areaId
            ? 'sem-area'
            : estadoDaArea(c.areaId) === 'pronta' && (!produto || produto === 'outro')
              ? 'sem-produto'
              : estadoDaArea(c.areaId),
          ciclo: c.ciclo,
          corCiclo: c.ciclo ? (coresDeCiclo[c.ciclo] ?? 'default') : undefined,
          status: c.status,
          programa,
          aLiberar: !acesso,
        } satisfies Pessoa;
      }),
    )
  ).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

  const noCadastro = new Set(todosOsCadastros.map((c) => c.email));
  const soNoBanco: Pessoa[] = (clientes ?? [])
    .filter((c) => !noCadastro.has(c.email.trim().toLowerCase()))
    .map((c) => ({
      ...c,
      mentoradaId: c.notion_page_id,
      area: estadoDaArea(c.notion_page_id),
      status: 'fora do cadastro',
      ciclo: null,
    }));

  const daCasa: Pessoa[] = [...comCadastro, ...soNoBanco];
  const quantas = {
    ativas: todosOsCadastros.filter(ativa).length,
    inativas: todosOsCadastros.filter(inativa).length,
    todas: todosOsCadastros.length,
  };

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
                <div className="flex flex-wrap items-center gap-1">
                  <h3 className="mr-2 text-sm font-medium">Clientes</h3>
                  {/* O cadastro inteiro são duzentas linhas, e quase todas são
                      histórico. A lista abre em quem ainda é cliente da casa —
                      com as que estão em onboarding junto, que são justamente
                      as que faltam montar. */}
                  {(
                    [
                      ['ativas', 'Ativas', quantas.ativas],
                      ['inativas', 'Inativas', quantas.inativas],
                      ['todas', 'Todas', quantas.todas],
                    ] as const
                  ).map(([chave, rotulo, quantidade]) => (
                    <Link
                      key={chave}
                      href={chave === 'ativas' ? '/admin' : `/admin?clientes=${chave}`}
                      scroll={false}
                      aria-current={filtro === chave ? 'true' : undefined}
                      className={`rounded-lg px-2.5 py-1 text-[12px] transition ${
                        filtro === chave
                          ? 'bg-marca text-superficie'
                          : 'text-texto-suave hover:bg-borda/40'
                      }`}
                    >
                      {rotulo} {quantidade}
                    </Link>
                  ))}
                </div>
                <p className="text-xs text-texto-suave">
                  {cadastros === null
                    ? 'o controle não respondeu agora'
                    : `${daCasa.filter((p) => p.ativa).length} com acesso · ${daCasa.length} na lista`}
                </p>
              </div>
              <ListaDeAcessos tabela="mentoradas_acesso" pessoas={daCasa} removivel />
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
