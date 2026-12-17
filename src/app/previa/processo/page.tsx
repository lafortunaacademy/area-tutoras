import { Suspense } from 'react';
import { CircleDot, Video } from 'lucide-react';
import { Bloco } from '@/components/area-mentorada/Bloco';
import { ColunaDoProgresso } from '@/components/area-mentorada/ColunaDoProgresso';
import { DonutTutoras } from '@/components/area-mentorada/DonutTutoras';
import { SeletorDeAno } from '@/components/area-mentorada/SeletorDeAno';
import { Convite } from '@/components/area-mentorada/inicio/Pecas';
import { SessoesEmAbas } from '@/components/area-mentorada/SessoesEmAbas';
import { emHoras } from '@/lib/notion/bancoDeHoras';
import { BANCO, POR_TUTORA, SESSOES } from '../exemplo';
import { AvisoDaPrevia } from '../AvisoDaPrevia';

/** As tutorias do exemplo: oito já aconteceram, quatro ainda vêm. */
const TUTORIAS_REALIZADAS = 8;
const TUTORIAS_A_REALIZAR = 4;

/**
 * Sessões e tutorias, com dados de exemplo.
 *
 * Desenha o mesmo quadro da área de verdade, na mesma ordem: primeiro todas
 * as sessões, depois o progresso em duas colunas. A cliente do exemplo é My
 * Partner, então a coluna da Fernanda conta hora; numa Pronta ela contaria
 * sessão, dividida por tipo.
 *
 * As sessões não abrem: cada linha levaria ao conteúdo da página dela no
 * controle, e isso não existe numa prévia inventada.
 */
export default function PreviaDoProcesso() {
  return (
    <div>
      <p className="rotulo text-[12px] text-texto-suave">Mentorada Exemplo</p>
      <h1 className="display mt-1 text-3xl italic text-marca">Sessões e tutorias</h1>
      <p className="mt-2 max-w-2xl text-sm text-texto-suave">
        Todas as sessões e tutorias do ciclo, e como a mentoria está andando.
      </p>

      <div className="mt-6 space-y-4">
        <Bloco
          icone={Video}
          titulo="Todas as sessões"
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

        <Bloco
          icone={CircleDot}
          titulo="Progresso da mentoria"
          descricao="Quantas tutorias e quantas horas com a Fernanda já aconteceram neste ciclo, e quantas ainda faltam."
          acao={<span className="text-xs whitespace-nowrap text-texto-suave">2026</span>}
        >
          <div className="grid gap-8 lg:grid-cols-2">
            <section>
              <ColunaDoProgresso
                titulo="Tutorias"
                realizadas={TUTORIAS_REALIZADAS}
                aRealizar={TUTORIAS_A_REALIZAR}
              />
              <div className="mt-6">
                <DonutTutoras rotulo="Por tutora" fatias={POR_TUTORA} />
              </div>
            </section>

            <section>
              <ColunaDoProgresso
                titulo="Horas com a Fernanda"
                realizadas={emHoras(BANCO.usadas)}
                aRealizar={emHoras(BANCO.livres)}
                rotuloRealizadas="usadas"
                rotuloARealizar="livres"
              />
              <div className="mt-6">
                <DonutTutoras
                  rotulo="Banco de horas"
                  unidade={{ singular: 'hora', plural: 'horas', horas: true }}
                  fatias={[
                    { rotulo: 'Usadas', total: BANCO.usadas, cor: 'var(--marca)' },
                    { rotulo: 'Reservadas', total: BANCO.agendadas, cor: 'var(--andamento)' },
                    { rotulo: 'Livres', total: BANCO.livres, cor: 'var(--superficie-2)' },
                  ].filter((f) => f.total > 0)}
                />
              </div>
            </section>
          </div>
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
