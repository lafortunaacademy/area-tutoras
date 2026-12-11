import { Suspense } from 'react';
import { CalendarClock, CircleDot, Clock, Video } from 'lucide-react';
import { Bloco } from '@/components/area-mentorada/Bloco';
import { BancoDeHoras } from '@/components/area-mentorada/BancoDeHoras';
import { DonutTutoras } from '@/components/area-mentorada/DonutTutoras';
import { TutoriasPorMes } from '@/components/area-mentorada/TutoriasPorMes';
import { SeletorDeAno } from '@/components/area-mentorada/SeletorDeAno';
import { Convite } from '@/components/area-mentorada/inicio/Pecas';
import { SessoesEmAbas } from '@/components/area-mentorada/SessoesEmAbas';
import { A_REALIZAR, BANCO, POR_MES, REALIZADAS, SESSOES } from '../exemplo';
import { AvisoDaPrevia } from '../AvisoDaPrevia';

/**
 * Seu processo de mentoria, com dados de exemplo.
 *
 * As sessões e tutorias ficam de fora: cada linha abre o conteúdo da página
 * dela no controle, e isso não existe numa prévia inventada.
 */
export default function PreviaDoProcesso() {
  return (
    <div>
      <p className="rotulo text-[12px] text-texto-suave">Mentorada Exemplo</p>
      <h1 className="display mt-1 text-3xl italic text-marca">Seu processo de mentoria</h1>
      <p className="mt-2 max-w-2xl text-sm text-texto-suave">
        As horas com a Fernanda, o andamento do ciclo e todas as sessões e tutorias, em detalhe.
      </p>

      <div className="mt-6 space-y-4">
        <Bloco icone={Clock} titulo="Banco de horas com a Fernanda">
          <BancoDeHoras banco={BANCO} />
        </Bloco>

        <Bloco
          icone={CircleDot}
          titulo="Progresso da mentoria"
          descricao="Tudo o que já foi realizado no seu processo de mentoria e o que está por vir."
          acao={<span className="text-xs whitespace-nowrap text-texto-suave">2026</span>}
        >
          {/* O que já aconteceu é um número, não uma rosca: a rosca por tutora
              repetia o que as barras ao lado já contam, e ainda somava o
              quando. */}
          <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="display text-4xl leading-none">
              {REALIZADAS.reduce((n, f) => n + f.total, 0)}
            </span>
            <span className="text-sm text-texto-suave">sessões realizadas neste ciclo</span>
          </p>

          <div className="mt-6 grid gap-10 py-2 lg:grid-cols-2">
            <DonutTutoras rotulo="A realizar" fatias={A_REALIZAR} />
            <div>
              <p className="mb-3 w-fit rounded-full bg-marca-suave px-3 py-1 text-xs font-medium text-marca">
                Tutorias realizadas
              </p>
              <TutoriasPorMes meses={POR_MES} comLegenda />
            </div>
          </div>

          <p className="mt-5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border-t border-borda pt-4 text-sm">
            <CalendarClock aria-hidden size={15} className="text-marca" />
            <span className="text-texto-suave">Próxima sessão:</span>
            <span className="font-medium">Check-in 4</span>
            <span className="text-texto-suave">· 22/11/2026</span>
          </p>
        </Bloco>

        <Bloco
          icone={Video}
          titulo="Sessões e tutorias"
          descricao="Todas as suas sessões, separadas entre quem conduz."
          // O único recorte de ano que sobrou na área: aqui ela olha para trás.
          acao={
            <SeletorDeAno
              anos={['2026', '2025']}
              selecionado="2026"
              caminho="/previa/processo"
              ancora="sessoes"
            />
          }
        >
          <SessoesEmAbas mentoradaId="exemplo" sessoes={SESSOES} dona="Fernanda" />
        </Bloco>

        <Convite hubHref="/previa/tutorias" soHub />

        <Suspense fallback={null}>
          <AvisoDaPrevia tracejado>
            Na área de verdade, cada linha de sessão abre o resumo, as anotações e a gravação. Aqui elas não
            abrem: esse conteúdo vem do controle.
          </AvisoDaPrevia>
        </Suspense>
      </div>
    </div>
  );
}
