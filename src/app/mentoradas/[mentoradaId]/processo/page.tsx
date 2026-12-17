import { Suspense } from 'react';
import { CircleDot, Clock, Video } from 'lucide-react';
import { exigirAcessoAMentorada } from '@/lib/session';
import { exigirMentoradaDoModeloNovo } from '@/lib/notion/guard';
import { Convite } from '@/components/area-mentorada/inicio/Pecas';
import { Carregando, SecaoBancoDeHoras, SecaoProgresso, SecaoSessoes } from '../secoes';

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

  return (
    <div>
      <p className="rotulo text-[12px] text-texto-suave">{mentorada.nome}</p>
      <h1 className="display mt-1 text-3xl text-marca">Sessões e tutorias</h1>
      <p className="mt-2 max-w-2xl text-sm text-texto-suave">
        As horas com a Fernanda, o andamento do ciclo e todas as sessões e tutorias, em detalhe.
      </p>

      {/* O progresso desceu para o fim de propósito: ele é o fechamento da
          página, o quadro que resume o ciclo em dois números de cada lado. O
          que a mentorada vem ver primeiro são as horas e as sessões em si. */}
      <div className="mt-6 space-y-4">
        <div id="horas" className="scroll-mt-6">
          <Suspense fallback={<Carregando icone={Clock} titulo="Banco de horas com a Fernanda" altura="h-56" />}>
            <SecaoBancoDeHoras mentorada={mentorada} />
          </Suspense>
        </div>

        <div id="sessoes" className="scroll-mt-6">
          <Suspense fallback={<Carregando icone={Video} titulo="Todas as sessões" altura="h-48" />}>
            <SecaoSessoes mentorada={mentorada} anoPedido={anoPedido} detalhar={visitante.admin} />
          </Suspense>
        </div>

        <div id="progresso" className="scroll-mt-6">
          <Suspense fallback={<Carregando icone={CircleDot} titulo="Progresso da mentoria" altura="h-56" />}>
            <SecaoProgresso mentorada={mentorada} />
          </Suspense>
        </div>

        {/* Depois de ver o que já aconteceu, o caminho natural é querer marcar
            a próxima: é aqui que o HUB faz falta. */}
        <Convite hubHref={`/mentoradas/${mentorada.id}/tutorias`} soHub />
      </div>
    </div>
  );
}
