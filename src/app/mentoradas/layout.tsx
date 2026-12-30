import { exigirVisitante, getSessao } from '@/lib/session';
import { mentoradasDoModeloNovo } from '@/lib/notion/modelo';
import { tutorasDoHub } from '@/lib/notion/hub';
import { noHubDaCliente } from '@/lib/foraDoHub';
import type { SecaoMenu } from '@/lib/secoesDaArea';
import { BarraDeAreas, type ItemDaBarra } from '@/components/BarraDeAreas';
import { BarraVerComo } from '@/components/BarraVerComo';
import { Cabecalho } from '@/components/Cabecalho';
import { SECOES_DA_MENTORADA } from '@/lib/secoesDaArea';
import { produtoDaMentorada } from '@/lib/notion/produtoDaCliente';
import { comoSeChama, nomeDoMapa, soODinheiro, temHub, type Produto } from '@/lib/produto';
import { RolarParaAncora } from '@/components/area-mentorada/RolarParaAncora';
import { AtalhosNoCelular } from '@/components/area-mentorada/AtalhosNoCelular';

/**
 * Área das mentoradas.
 *
 * Só aparece quem já está no modelo novo da área de membros.
 *
 * Entram o administrativo, que vê todas, e a própria mentorada, que vê só a
 * página dela.
 */
export default async function MentoradasLayout({ children }: { children: React.ReactNode }) {
  const visitante = await exigirVisitante();
  // O retrato de quem administra é o mesmo das outras áreas: sem isto, a
  // mesma pessoa aparecia de foto lá e de iniciais aqui.
  const sessao = await getSessao();
  // As duas leituras ficam guardadas entre visitas, então sair daqui custa
  // pouco: a primeira paga, as seguintes não.
  const [todas, tutoras] = await Promise.all([
    mentoradasDoModeloNovo().catch(() => []),
    tutorasDoHub().catch(() => []),
  ]);
  // A mentorada só enxerga a própria página; o administrativo, todas.
  const mentoradas = visitante.admin ? todas : todas.filter((m) => m.id === visitante.mentoradaId);

  // A volta, para quem é tutora e cliente: ela chegou aqui pelo app do time.
  const atalho =
    sessao && !sessao.real.is_admin
      ? { href: '/painel/inicio', rotulo: 'Área de tutoras', icone: 'tutoras' as const }
      : null;

  // O produto manda no nome das partes: quem não tem tutoria lê "Sessões" e
  // não "Sessões e tutorias"; na Consultoria, "mentoria" vira "consultoria".
  //
  // O HUB fica no menu de todas, inclusive de quem não o tem: ali ele é
  // convite, e a página dele é a mesma. Ler o produto saiu barato desde que o
  // catálogo inteiro vem numa leitura só, então dá para montar o menu certo de
  // cada uma — inclusive na lista de quem administra, onde o menu antes era
  // igual para todas e discordava da página aberta ao lado.
  const doHub = noHubDaCliente(tutoras).map((t) => ({
    rotulo: t.nome,
    rota: 'tutorias',
    ancora: undefined,
    busca: `tutora=${t.id}`,
  }));

  const montarSecoes = (produto: Produto): SecaoMenu[] => {
    const comHub = temHub(produto);
    const palavra = comoSeChama(produto);

    return SECOES_DA_MENTORADA.map((sec) => {
      if (sec.rota === 'tutorias') return { ...sec, filhos: doHub };
      // Na consultoria o mapa é do dinheiro, que é a única área dele que a
      // Fernanda preenche. E o menu não leva a blocos que a página dela não
      // tem: o planejamento estratégico e os números do negócio saíram de lá.
      if (sec.rota === 'mapa') {
        return {
          ...sec,
          rotulo: nomeDoMapa(produto),
          filhos: soODinheiro(produto)
            ? sec.filhos?.filter((f) => f.ancora !== 'planejamento' && f.ancora !== 'faturamento')
            : sec.filhos,
        };
      }
      if (sec.rota !== 'processo') return sec;
      return {
        ...sec,
        rotulo: comHub ? sec.rotulo : 'Sessões',
        filhos: sec.filhos?.map((f) =>
          f.ancora === 'progresso' ? { ...f, rotulo: `Progresso da ${palavra}` } : f,
        ),
      };
    });
  };

  const produtoDe = async (m: (typeof mentoradas)[number]) =>
    produtoDaMentorada(m.mentoria, m.produtoIds).catch(() => 'outro' as const);

  // A mentorada vê o menu dela; quem administra vê o de cada uma, pendurado no
  // nome na lista.
  const dela = visitante.admin ? null : mentoradas[0];
  const secoes = montarSecoes(dela ? await produtoDe(dela) : 'outro');

  const naLista = visitante.admin
    ? await Promise.all(
        mentoradas.map(async (m) => ({
          id: m.id,
          nome: m.nome,
          foto: m.foto,
          secoes: montarSecoes(await produtoDe(m)),
        })),
      )
    : [];

  return (
    <div className="flex min-h-dvh">
      {/* A barra é de todo mundo; só o bloco das áreas é de quem administra. */}
      <BarraDeAreas
        nome={dela?.nome ?? visitante.nome}
        fotoId={sessao?.real.notion_tutora_page_id}
        // A cliente nunca teve foto aqui: ela não tem página na base de
        // tutoras, e ficava de iniciais na própria área. O retrato dela é o
        // mesmo que o time vê na lista, e agora é ela quem o troca.
        foto={dela?.foto ?? sessao?.real.foto}
        comAreas={visitante.admin}
        atalho={atalho}
        secoes={
          visitante.admin
            ? ([
                // A busca e a lista vêm direto embaixo da área: um item
                // "Mentoradas" por cima repetiria o nome dela e, de quebra,
                // levava para a primeira da lista, que não é lugar nenhum.
                {
                  href: '/mentoradas',
                  base: '/mentoradas/',
                  rotulo: 'Mentoradas',
                  icone: 'mentoradas',
                  comLista: true,
                  semRotulo: true,
                },
                // O que as clientes acharam das sessões fica fora da área de
                // cada uma: é leitura do time, e é lendo tudo junto que ela
                // serve para alguma coisa.
                {
                  href: '/mentoradas/avaliacoes',
                  base: '/mentoradas/avaliacoes',
                  rotulo: 'Avaliações',
                  icone: 'avaliacoes',
                },
              ] as ItemDaBarra[])
            : // A mentorada tem uma área só: um item "Minha área" por cima das
              // partes dela era uma pasta com um andar a mais e nada dentro.
              // As partes vêm direto, como itens de primeiro nível.
              secoes.map((sec) => {
                const base = `/mentoradas/${visitante.mentoradaId}${sec.rota ? `/${sec.rota}` : ''}`;
                return {
                  href: base,
                  base,
                  rotulo: sec.rotulo,
                  icone: sec.icone ?? 'membros',
                  // O Início mora na raiz, que é começo do endereço das outras.
                  exato: !sec.rota,
                  filhos: sec.filhos,
                } satisfies ItemDaBarra;
              })
        }
        mentoradas={naLista}
        base="/mentoradas"
        secoesDaMentorada={secoes}
      />

      <div className="min-w-0 flex-1">
        {visitante.verComo ? <BarraVerComo nome={visitante.nome} /> : null}

        {/* Com a barra à esquerda o cabeçalho vira repetição; ele volta só
            onde a barra não cabe. */}
        <div className="lg:hidden">
          <Cabecalho visitante={visitante} area="mentoradas" atalho={atalho} />
        </div>

        <div className="mx-auto flex w-full max-w-6xl px-4 py-8 sm:px-6">
          <main className="min-w-0 flex-1">
            <AtalhosNoCelular base="/mentoradas" secoes={secoes} />
            {children}
          </main>
          <RolarParaAncora />
        </div>
      </div>
    </div>
  );
}
