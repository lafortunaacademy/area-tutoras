import { TelaInicial } from '@/components/area-mentorada/inicio/TelaInicial';
import { Cartao } from '@/components/area-mentorada/inicio/Pecas';
import { AvaliarSessao } from '@/components/area-mentorada/AvaliarSessao';
import { Tarefas } from '@/components/area-mentorada/Tarefas';
import { EXEMPLO } from './exemplo';

/** A tela inicial da mentorada, com dados de exemplo. */
export default function PreviaPage() {
  return (
    <>
      {/* O mesmo cabeçalho da área de verdade: sem ele a prévia julga uma
          tela sem cabeça, e a primeira coisa que o olho encontra muda. */}
      <div className="relative mb-16">
        <div
          className="relative h-36 overflow-hidden rounded-2xl sm:h-44"
          style={{
            backgroundColor: '#4b3424',
            backgroundImage: 'url(/marca/estampa.png)',
            backgroundSize: '120px 132px',
          }}
        />
        <div className="absolute -bottom-12 left-6 size-24 overflow-hidden rounded-full border-4 border-fundo bg-marca-suave shadow-[var(--sombra)]">
          <span className="flex size-full items-center justify-center text-2xl text-marca">M</span>
        </div>
      </div>

      <TelaInicial
        dados={EXEMPLO}
        // Na prévia as estrelas acendem e não gravam: não há sessão por trás.
        avaliacao={
          <Cartao>
            <p className="display text-xl text-marca">Como foi a sua tutoria com Carolina Silva?</p>
            <p className="mt-1 text-sm text-texto-suave">Tutoria 8 | Processos · 6 de novembro</p>
            <div className="mt-3">
              <AvaliarSessao mentoradaId="exemplo" sessaoId="exemplo" nota={0} comentario="" demonstracao />
            </div>
          </Cartao>
        }
        // A mesma tabela da área de verdade, só que sem gravar nada.
        tarefas={
          <Tarefas
            mentoradaId="exemplo"
            resumo
            somenteLeitura
            tarefas={EXEMPLO.tarefas.map((t, i) => ({
              id: t.id,
              tarefa: t.tarefa,
              // A primeira vencida de propósito, para a prévia mostrar o atraso em vermelho.
              prazo: ['10/11/2026', '18/12/2026', '05/01/2027', ''][i] ?? '',
              observacoes: t.origem,
              feita: t.feita,
            }))}
          />
        }
      />
    </>
  );
}
