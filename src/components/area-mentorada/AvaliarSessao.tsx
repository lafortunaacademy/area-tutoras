'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Star } from 'lucide-react';
import { avaliarSessao } from '@/app/mentoradas/actions';

/**
 * As estrelas de uma sessão já realizada.
 *
 * A nota grava no clique da estrela, sem botão: é uma escolha só, e pedir
 * "salvar" depois de uma escolha única faz muita gente desistir no meio. O
 * comentário é a parte opcional e tem botão, porque texto a pessoa revisa
 * antes de mandar.
 *
 * Quem já avaliou continua vendo as estrelas clicáveis: mudar de ideia sobre
 * uma tarde é coisa de gente.
 */
export function AvaliarSessao({
  mentoradaId,
  sessaoId,
  nota,
  comentario,
  pergunta,
  demonstracao = false,
}: {
  mentoradaId: string;
  sessaoId: string;
  /** A nota já dada, ou 0 se ela ainda não avaliou. */
  nota: number;
  comentario: string;
  /** O convite escrito acima das estrelas, quando houver. */
  pergunta?: string;
  /**
   * Na prévia as estrelas acendem e nada é gravado: ali não existe cliente
   * nem sessão. Mostrar o desenho parado venderia menos do que a peça é.
   */
  demonstracao?: boolean;
}) {
  const router = useRouter();
  // A estrela acende no clique, antes da resposta do servidor. Se der errado,
  // `useOptimistic` devolve sozinho a nota que está gravada.
  const [otimista, acender] = useOptimistic(nota);
  const [daPrevia, setDaPrevia] = useState(nota);
  const mostrada = demonstracao ? daPrevia : otimista;
  const [sobrevoada, setSobrevoada] = useState(0);
  const [texto, setTexto] = useState(comentario);
  const [aberto, setAberto] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();

  const gravar = (novaNota: number, novoTexto: string) => {
    setErro(null);
    if (demonstracao) {
      setDaPrevia(novaNota);
      return;
    }
    iniciar(async () => {
      acender(novaNota);
      const r = await avaliarSessao(mentoradaId, sessaoId, novaNota, novoTexto);
      if (!r.ok) {
        setErro(r.erro);
        return;
      }
      router.refresh();
    });
  };

  const escolher = (estrela: number) => {
    gravar(estrela, texto);
    // Depois da nota, o campo do comentário aparece sozinho: é o momento em
    // que ela ainda está com a sessão na cabeça.
    if (!comentario) setAberto(true);
  };

  const guardarComentario = () => {
    setAberto(false);
    if (texto.trim() === comentario.trim()) return;
    gravar(mostrada || nota, texto);
  };

  const acesa = (estrela: number) => estrela <= (sobrevoada || mostrada);

  return (
    <div>
      {pergunta ? <p className="mb-2 text-sm text-texto-suave">{pergunta}</p> : null}

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1" onMouseLeave={() => setSobrevoada(0)}>
          {[1, 2, 3, 4, 5].map((estrela) => (
            <button
              key={estrela}
              type="button"
              disabled={salvando}
              onClick={() => escolher(estrela)}
              onMouseEnter={() => setSobrevoada(estrela)}
              onFocus={() => setSobrevoada(estrela)}
              onBlur={() => setSobrevoada(0)}
              aria-label={`${estrela} ${estrela === 1 ? 'estrela' : 'estrelas'}`}
              aria-pressed={mostrada === estrela}
              className="rounded p-0.5 transition disabled:opacity-50"
            >
              <Star
                size={22}
                strokeWidth={1.5}
                className={acesa(estrela) ? 'fill-destaque text-destaque' : 'text-texto-suave'}
              />
            </button>
          ))}
        </div>

        {mostrada > 0 && !aberto ? (
          <button
            type="button"
            onClick={() => setAberto(true)}
            className="text-sm text-texto-suave underline underline-offset-2"
          >
            {texto ? 'Mudar o comentário' : 'Escrever um comentário'}
          </button>
        ) : null}
      </div>

      {aberto ? (
        <div className="mt-3">
          <textarea
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            rows={3}
            maxLength={2000}
            placeholder="O que foi bom, o que faltou. Opcional."
            className="w-full rounded-lg border border-borda bg-superficie p-3 text-sm"
          />
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              disabled={salvando}
              onClick={guardarComentario}
              className="rounded-full bg-marca px-4 py-1.5 text-sm text-superficie disabled:opacity-50"
            >
              Guardar
            </button>
            <button
              type="button"
              onClick={() => {
                setTexto(comentario);
                setAberto(false);
              }}
              className="rounded-full px-4 py-1.5 text-sm text-texto-suave"
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : texto ? (
        <p className="mt-2 text-sm text-texto-suave">{texto}</p>
      ) : null}

      {erro ? <p className="mt-2 text-sm text-parado">{erro}</p> : null}
    </div>
  );
}
