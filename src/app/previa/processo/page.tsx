import { Suspense } from 'react';
import { CircleDot, Star, Video } from 'lucide-react';
import { Bloco } from '@/components/area-mentorada/Bloco';
import { ColunaDoProgresso } from '@/components/area-mentorada/ColunaDoProgresso';
import { DonutTutoras } from '@/components/area-mentorada/DonutTutoras';
import { SeletorDeAno } from '@/components/area-mentorada/SeletorDeAno';
import { Convite } from '@/components/area-mentorada/inicio/Pecas';
import { SessoesEmAbas } from '@/components/area-mentorada/SessoesEmAbas';
import { AvaliarSessao } from '@/components/area-mentorada/AvaliarSessao';
import { fatiasPorTipo } from '@/components/area-mentorada/fatias';
import { emHoras } from '@/lib/horas';
import { BANCO, POR_TUTORA, SESSOES } from '../exemplo';
import { AvisoDaPrevia } from '../AvisoDaPrevia';

/** As tutorias do exemplo: oito já aconteceram, quatro ainda vêm. */
const TUTORIAS_REALIZADAS = 8;
const TUTORIAS_A_REALIZAR = 4;

/**
 * A coluna da Fernanda segue o produto do exemplo, como na área de verdade:
 * a My Partner conta hora, a Pronta conta sessão, dividida por tipo. Trocar
 * o BANCO em `exemplo.ts` troca a prévia inteira, sem mexer aqui.
 */
const POR_HORAS: boolean = BANCO.modo === 'horas';
const SESSOES_REALIZADAS = BANCO.cotas.reduce((n, c) => n + c.realizados, 0);
const SESSOES_A_REALIZAR = BANCO.cotas.reduce((n, c) => n + c.total - c.realizados, 0);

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

        {/* As estrelas acendem e não gravam nada: na prévia não há cliente
            nem sessão por trás delas. */}
        <Bloco
          icone={Star}
          titulo="Avaliações"
          descricao="Conte como foi cada sessão. Só a Fernanda lê, e é assim que o time melhora."
          acao={<span className="text-xs whitespace-nowrap text-texto-suave">2026</span>}
        >
          <div className="divide-y divide-borda">
            <div className="py-4 first:pt-0">
              <p className="text-sm">Tutoria 8 | Processos</p>
              <p className="mt-0.5 text-xs text-texto-suave">6 de novembro · Carolina Silva</p>
              <div className="mt-2">
                <AvaliarSessao mentoradaId="exemplo" sessaoId="exemplo" nota={0} comentario="" demonstracao />
              </div>
            </div>
            <div className="py-4 last:pb-0">
              <p className="text-sm">Tutoria 7 | Conteúdo</p>
              <p className="mt-0.5 text-xs text-texto-suave">29 de outubro · Thana</p>
              <div className="mt-2">
                <AvaliarSessao
                  mentoradaId="exemplo"
                  sessaoId="exemplo-2"
                  nota={5}
                  comentario="Saí com o próximo passo escrito, que é o que eu mais precisava."
                  demonstracao
                />
              </div>
            </div>
          </div>
        </Bloco>

        <Bloco
          icone={CircleDot}
          titulo="Progresso da mentoria"
          descricao={`Quantas tutorias e quantas ${POR_HORAS ? 'horas' : 'sessões'} com a Fernanda já aconteceram neste ciclo, e quantas ainda faltam.`}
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
                titulo={POR_HORAS ? 'Horas com a Fernanda' : 'Sessões com a Fernanda'}
                realizadas={POR_HORAS ? emHoras(BANCO.usadas) : SESSOES_REALIZADAS}
                aRealizar={POR_HORAS ? emHoras(BANCO.livres) : SESSOES_A_REALIZAR}
                rotuloRealizadas={POR_HORAS ? 'usadas' : undefined}
                rotuloARealizar={POR_HORAS ? 'livres' : undefined}
                extra={
                  BANCO.sosTotal > 0
                    ? { valor: `${BANCO.sosUsados}/${BANCO.sosTotal}`, rotulo: 'calls SOS' }
                    : undefined
                }
              />
              <div className="mt-6">
                <DonutTutoras
                  rotulo={POR_HORAS ? 'Banco de horas' : 'Por tipo'}
                  unidade={POR_HORAS ? { singular: 'hora', plural: 'horas', horas: true } : undefined}
                  fatias={
                    POR_HORAS
                      ? [
                          { rotulo: 'Usadas', total: BANCO.usadas, cor: 'var(--marca)' },
                          { rotulo: 'Reservadas', total: BANCO.agendadas, cor: 'var(--andamento)' },
                          { rotulo: 'Livres', total: BANCO.livres, cor: 'var(--superficie-2)' },
                        ].filter((f) => f.total > 0)
                      : fatiasPorTipo(BANCO.cotas.map((c) => ({ tipo: c.tipo, total: c.total })))
                  }
                />
              </div>

            </section>
          </div>

          {BANCO.sosTotal > 0 ? (
            <p className="mt-6 border-t border-borda pt-4 text-[13px] text-texto-suave">
              As calls SOS são à parte: a ligação de 30 minutos não ocupa vaga nem desconta do banco
              de horas.
            </p>
          ) : null}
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
