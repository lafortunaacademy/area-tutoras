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
  cabecalho,
  realce = false,
  compacto = false,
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
   * O nome da sessão e a data, na mesma linha das estrelas em vez de acima
   * delas. Uma linha só em vez de três, que é o que a avaliação merece de
   * altura: ela é uma pergunta curta.
   */
  cabecalho?: React.ReactNode;
  /**
   * Pinta de amarelo enquanto não houver nota.
   *
   * É o amarelo do "Agendar" das sessões, e quer dizer a mesma coisa em toda
   * a área: falta você fazer. Assim que a estrela acende, o fundo sai e a
   * linha vira registro — sem esperar o servidor, porque quem clicou já sabe
   * o que fez.
   */
  realce?: boolean;
  /**
   * Só as estrelas, pequenas, sem o campo de comentário.
   *
   * É o que cabe numa célula da tabela de sessões. O comentário fica onde há
   * espaço para escrever: dentro da sessão aberta e na faixa do Início.
   */
  compacto?: boolean;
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

  const estrelas = (
    <div className="flex items-center gap-0.5" onMouseLeave={() => setSobrevoada(0)}>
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
          className={`rounded transition disabled:opacity-50 ${compacto ? 'p-px' : 'p-0.5'}`}
        >
          <Star
            size={compacto ? 15 : 22}
            strokeWidth={1.5}
            className={acesa(estrela) ? 'fill-destaque text-destaque' : 'text-texto-suave'}
          />
        </button>
      ))}
    </div>
  );

  // Na linha da sessão não há onde escrever, e a linha já é estreita: ficam as
  // estrelas e mais nada. O erro, se houver, cabe embaixo em letra miúda.
  if (compacto) {
    return (
      <div>
        {/* O amarelo fica colado nas estrelas, e não na célula em volta: aqui
            ele acompanha o clique, enquanto o de fora só mudaria quando o
            servidor respondesse e a página se refizesse. */}
        <div
          className={`inline-flex rounded-lg transition-colors ${
            realce && mostrada === 0 ? 'bg-andamento-suave px-2 py-1' : 'px-2 py-1'
          }`}
        >
          {estrelas}
        </div>
        {erro ? <p className="mt-1 text-[11px] text-parado">{erro}</p> : null}
      </div>
    );
  }

  // A moldura some com a nota, não com a resposta do servidor: `mostrada` já
  // carrega o clique otimista.
  const moldura = realce
    ? `rounded-xl px-4 py-3 transition-colors ${
        mostrada === 0 ? 'border border-andamento/30 bg-andamento-suave' : 'border border-borda'
      }`
    : '';

  return (
    <div className={moldura}>
      {pergunta ? <p className="mb-2 text-sm text-texto-suave">{pergunta}</p> : null}

      {/* No celular o nome da sessão ocupa a linha e as estrelas vêm embaixo:
          lado a lado numa tela estreita, o título quebrava em três linhas e a
          linha ficava mais alta do que era antes de encolher. */}
      <div className="flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4 sm:gap-y-2">
        {cabecalho ? <div className="min-w-0 leading-snug sm:flex-1">{cabecalho}</div> : null}

        {estrelas}

        {mostrada > 0 && !aberto ? (
          <button
            type="button"
            onClick={() => setAberto(true)}
            className="self-start text-sm text-texto-suave underline underline-offset-2"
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
