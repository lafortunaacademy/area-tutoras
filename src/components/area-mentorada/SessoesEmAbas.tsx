'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import type { SessaoDaLista } from '@/lib/notion/sessoesDaMentorada';
import { ListaDeSessoes, type NotaDaSessao } from './ListaDeSessoes';

/**
 * As sessões do ciclo separadas como no Notion: as da Fernanda de um lado, as
 * das tutoras do outro. A divisão é por quem conduz, não pelo tipo da sessão.
 */
export function SessoesEmAbas({
  mentoradaId,
  sessoes,
  dona,
  comTutorias = true,
  avaliacoes,
  demonstracao = false,
}: {
  mentoradaId: string;
  sessoes: SessaoDaLista[];
  /** As notas dela, quando quem está olhando é a própria cliente. */
  avaliacoes?: Record<string, NotaDaSessao>;
  /** Na prévia as estrelas acendem e nada é gravado. */
  demonstracao?: boolean;
  /** Nome de quem conduz as sessões da mentoria (a primeira aba). */
  dona: string;
  /**
   * O produto dela tem tutoria? Sem HUB não tem, e aí não há o que separar:
   * sai a divisão e fica a lista, que é a mentoria inteira dela.
   */
  comTutorias?: boolean;
}) {
  // Quem manda é a propriedade "Sessão ": o que está marcado como Tutoria é
  // tutoria, mesmo antes de a tutora ser escolhida. Sem o tipo preenchido,
  // vale quem conduz — tutora que não é a dona da mentoria.
  const dela = (t: string) => t.toLowerCase().includes(dona.toLowerCase());
  const ehTutoria = (s: SessaoDaLista) =>
    s.tipo ? s.tipo.toLowerCase().startsWith('tutoria') : s.tutoras.some((t) => !dela(t));
  const dasTutoras = sessoes.filter(ehTutoria);
  const daDona = sessoes.filter((s) => !dasTutoras.includes(s));

  const ABAS = [
    { chave: 'dona' as const, rotulo: `Com a ${dona}`, lista: daDona },
    { chave: 'tutoras' as const, rotulo: 'Tutorias', lista: dasTutoras },
  ];

  // Link direto para uma sessão: abre já na aba em que ela está.
  const pedida = useSearchParams().get('sessao')?.replace(/-/g, '');
  const [aba, setAba] = useState<'dona' | 'tutoras'>(
    dasTutoras.some((s) => s.id.replace(/-/g, '') === pedida) ? 'tutoras' : 'dona',
  );
  const atual = ABAS.find((a) => a.chave === aba)!;

  if (!comTutorias) {
    return <ListaDeSessoes mentoradaId={mentoradaId} sessoes={sessoes} avaliacoes={avaliacoes} demonstracao={demonstracao} />;
  }

  return (
    <div>
      <div role="tablist" aria-label="Separar sessões" className="mb-3 flex flex-wrap gap-1">
        {ABAS.map((a) => (
          <button
            key={a.chave}
            type="button"
            role="tab"
            aria-selected={a.chave === aba}
            onClick={() => setAba(a.chave)}
            className={`rounded-lg px-3 py-1.5 text-xs transition ${
              a.chave === aba ? 'bg-marca font-medium text-marca-contraste' : 'text-texto-suave hover:bg-fundo hover:text-texto'
            }`}
          >
            {a.rotulo}
            <span className="ml-1.5 tabular-nums opacity-70">{a.lista.length}</span>
          </button>
        ))}
      </div>

      <ListaDeSessoes key={aba} mentoradaId={mentoradaId} sessoes={atual.lista} avaliacoes={avaliacoes} demonstracao={demonstracao} />
    </div>
  );
}
