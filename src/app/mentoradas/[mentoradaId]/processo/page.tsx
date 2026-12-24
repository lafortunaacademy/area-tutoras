import { Suspense } from 'react';
import { CircleDot, Star, Video } from 'lucide-react';
import { exigirAcessoAMentorada } from '@/lib/session';
import { exigirMentoradaDoModeloNovo } from '@/lib/notion/guard';
import { Convite } from '@/components/area-mentorada/inicio/Pecas';
import { produtoDaMentorada } from '@/lib/notion/produtoDaCliente';
import { comoSeChama, temHub } from '@/lib/produto';
import { Carregando, SecaoAvaliacoes, SecaoProgresso, SecaoSessoes } from '../secoes';

export const dynamic = 'force-dynamic';

/**
 * Seu processo de mentoria: o detalhe de como a mentoria anda.
 *
 * Separada do mapa do negócio de propósito. O mapa fala do negócio dela; esta
 * fala da mentoria em si, que é outra pergunta: quanto tempo ainda tenho, o
 * que já aconteceu e o que está marcado.
 */
export default async function ProcessoPage({
  params,
  searchParams,
}: {
  params: Promise<{ mentoradaId: string }>;
  /** `ano` é dos botões das sessões, o único recorte de ano que sobrou na área. */
  searchParams: Promise<{ ano?: string }>;
}) {
  const { mentoradaId } = await params;
  const visitante = await exigirAcessoAMentorada(mentoradaId);
  const { ano: anoPedido } = await searchParams;
  const mentorada = await exigirMentoradaDoModeloNovo(mentoradaId);
  // O produto manda no nome da página e no cartão do rodapé: sem HUB não há
  // tutoria nenhuma aqui, e o título não pode prometer uma.
  const produto = await produtoDaMentorada(mentorada.mentoria, mentorada.produtoIds).catch(
    () => 'outro' as const,
  );
  const comTutorias = temHub(produto);
  const palavra = comoSeChama(produto);

  return (
    <div>
      <p className="rotulo text-[12px] text-texto-suave">{mentorada.nome}</p>
      <h1 className="display mt-1 text-3xl text-marca">
        {comTutorias ? 'Sessões e tutorias' : 'Sessões'}
      </h1>
      <p className="mt-2 max-w-2xl text-sm text-texto-suave">
        {comTutorias
          ? `Todas as sessões e tutorias do ciclo, e como a ${palavra} está andando.`
          : `Todas as sessões do ciclo, e como a ${palavra} está andando.`}
      </p>

      {/* Duas coisas, nesta ordem: as sessões, que é o que ela vem ver, e o
          quadro que fecha o ciclo. O banco de horas era um cartão à parte aqui
          em cima e virou a coluna da Fernanda, dentro do progresso: estava
          dizendo o mesmo que ela, com outro desenho. */}
      <div className="mt-6 space-y-4">
        <div id="sessoes" className="scroll-mt-6">
          <Suspense fallback={<Carregando icone={Video} titulo="Todas as sessões" altura="h-48" />}>
            <SecaoSessoes mentorada={mentorada} anoPedido={anoPedido} detalhar={visitante.admin} />
          </Suspense>
        </div>

        {/* Logo depois da lista: ela acabou de ver o que aconteceu, e é aí
            que lembra como foi.

            Só para ela. O que as clientes escrevem é assunto do time, não parte
            da área de cada uma: quem administra lê tudo junto em
            /mentoradas/avaliacoes, e aqui dentro nem vê o quadro. Assim ninguém
            esbarra na opinião de uma cliente com a tela dela aberta ao lado. */}
        {visitante.admin ? null : (
          <div id="avaliacoes" className="scroll-mt-6">
            <Suspense fallback={<Carregando icone={Star} titulo="Avaliações" altura="h-40" />}>
              <SecaoAvaliacoes mentorada={mentorada} anoPedido={anoPedido} />
            </Suspense>
          </div>
        )}

        <div id="progresso" className="scroll-mt-6">
          <Suspense fallback={<Carregando icone={CircleDot} titulo={`Progresso da ${palavra}`} altura="h-56" />}>
            <SecaoProgresso mentorada={mentorada} />
          </Suspense>
        </div>

        {/* Depois de ver o que já aconteceu, o caminho natural é querer marcar
            a próxima: é aqui que o HUB faz falta. */}
        <Convite hubHref={`/mentoradas/${mentorada.id}/tutorias`} soHub comHub={comTutorias} />
      </div>
    </div>
  );
}
