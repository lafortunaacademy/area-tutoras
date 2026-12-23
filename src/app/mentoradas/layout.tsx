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
import { comoSeChama, temHub } from '@/lib/produto';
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

  // O produto manda no que a área tem. Na Advisor e na Consultoria não existe
  // HUB, então a seção sai do menu — e some junto da faixa do celular e da
  // barra, que leem esta mesma lista.
  //
  // Quem administra vê o menu inteiro: ali a barra não é de uma cliente só.
  const dela = visitante.admin ? null : mentoradas[0];
  const produto = dela
    ? await produtoDaMentorada(dela.mentoria, dela.produtoIds).catch(() => 'outro' as const)
    : null;
  const comHub = produto === null || temHub(produto);
  const palavra = comoSeChama(produto ?? 'outro');

  // Os nomes das tutoras viram os blocos de dentro do HUB, na mesma ordem do
  // mosaico. Cada um abre a página daquela tutora já escolhida.
  const secoes: SecaoMenu[] = SECOES_DA_MENTORADA.filter(
    (sec) => comHub || sec.rota !== 'tutorias',
  )
    // Sem HUB não há tutoria nenhuma na área: a seção se chama só "Sessões".
    // E quem contratou consultoria lê "Progresso da consultoria", porque é o
    // que ela contratou.
    .map((sec) =>
      sec.rota === 'processo'
        ? {
            ...sec,
            rotulo: comHub ? sec.rotulo : 'Sessões',
            filhos: sec.filhos?.map((f) =>
              f.ancora === 'progresso' ? { ...f, rotulo: `Progresso da ${palavra}` } : f,
            ),
          }
        : sec,
    )
    .map((sec) =>
    sec.rota === 'tutorias'
      ? {
          ...sec,
          filhos: noHubDaCliente(tutoras).map((t) => ({
            rotulo: t.nome,
            rota: 'tutorias',
            ancora: undefined,
            busca: `tutora=${t.id}`,
          })),
        }
      : sec,
  );

  return (
    <div className="flex min-h-dvh">
      {/* A barra é de todo mundo; só o bloco das áreas é de quem administra. */}
      <BarraDeAreas
        nome={visitante.nome}
        fotoId={sessao?.real.notion_tutora_page_id}
        foto={sessao?.real.foto}
        comAreas={visitante.admin}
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
        mentoradas={visitante.admin ? mentoradas.map((m) => ({ id: m.id, nome: m.nome, foto: m.foto })) : []}
        base="/mentoradas"
        secoesDaMentorada={secoes}
      />

      <div className="min-w-0 flex-1">
        {visitante.verComo ? <BarraVerComo nome={visitante.nome} /> : null}

        {/* Com a barra à esquerda o cabeçalho vira repetição; ele volta só
            onde a barra não cabe. */}
        <div className="lg:hidden">
          <Cabecalho visitante={visitante} area="mentoradas" />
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
