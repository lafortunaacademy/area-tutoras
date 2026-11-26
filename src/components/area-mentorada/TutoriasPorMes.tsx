'use client';

import { useState } from 'react';
import type { Fatia } from './fatias';

export type MesDeTutorias = { rotulo: string; porTutora: Fatia[] };

/**
 * Quantas tutorias foram realizadas em cada mês do ciclo, empilhadas por tutora.
 *
 * A legenda das tutoras mora aqui, e não numa rosca ao lado. Enquanto as duas
 * roscas agrupavam por tutora, uma legenda servia às duas e a este gráfico;
 * desde que a da direita passou a agrupar por tipo de sessão, as cores daqui
 * ficaram sem nenhuma explicação na tela.
 */
export function TutoriasPorMes({ meses, comLegenda = false }: { meses: MesDeTutorias[]; comLegenda?: boolean }) {
  const [sobre, setSobre] = useState<number | null>(null);

  // A legenda sai das próprias barras, e não de uma lista vinda de fora: assim
  // ela nunca promete uma cor que não está desenhada aqui. Passada de fora,
  // vinha com a Fernanda, que conduz check-ins e não aparece em tutoria
  // nenhuma destas colunas.
  const porTutora = new Map<string, Fatia>();
  for (const m of meses) {
    for (const f of m.porTutora) {
      const ja = porTutora.get(f.rotulo);
      porTutora.set(f.rotulo, ja ? { ...ja, total: ja.total + f.total } : { ...f });
    }
  }
  const legenda = comLegenda ? [...porTutora.values()].sort((a, b) => b.total - a.total) : [];

  const totais = meses.map((m) => m.porTutora.reduce((s, f) => s + f.total, 0));
  const pico = Math.max(...totais, 1);
  const total = totais.reduce((s, t) => s + t, 0);

  if (total === 0) {
    return <p className="py-10 text-center text-sm text-texto-suave">Nenhuma tutoria realizada neste ciclo.</p>;
  }

  return (
    <div>
      <div className="flex h-40 items-end gap-2" onMouseLeave={() => setSobre(null)}>
        {meses.map((m, i) => {
          const soma = totais[i];
          const ativo = sobre === i;

          return (
            <div
              key={m.rotulo}
              className="relative flex h-full min-w-0 flex-1 flex-col items-center justify-end"
              onMouseEnter={() => setSobre(i)}
              onFocus={() => setSobre(i)}
              onBlur={() => setSobre(null)}
              tabIndex={0}
            >
              <span className="mb-1 text-[11px] text-texto-suave tabular-nums">{soma || ''}</span>

              {/* 12% da altura ficam para o número em cima da barra. */}
              <div
                className={`flex w-full max-w-7 flex-col-reverse overflow-hidden rounded-t-[4px] transition-opacity ${
                  sobre !== null && !ativo ? 'opacity-40' : ''
                }`}
                style={{ height: `${soma ? Math.max((soma / pico) * 88, 2) : 0}%` }}
              >
                {m.porTutora.map((f) => (
                  <div
                    key={f.rotulo}
                    className="w-full shrink-0 border-t-2 border-superficie first:border-t-0"
                    style={{ height: `${(f.total / soma) * 100}%`, backgroundColor: f.cor }}
                  />
                ))}
              </div>

              {ativo && soma ? (
                <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 w-max -translate-x-1/2 rounded-lg border border-borda bg-superficie px-3 py-2 shadow-[var(--sombra)]">
                  <p className="text-[12px] text-texto-suave">{m.rotulo}</p>
                  <ul className="mt-1 space-y-0.5">
                    {m.porTutora.map((f) => (
                      <li key={f.rotulo} className="flex items-center gap-1.5 text-[12px]">
                        <span aria-hidden className="size-2 shrink-0 rounded-[2px]" style={{ backgroundColor: f.cor }} />
                        {f.rotulo}: {f.total}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="mt-2 flex gap-2">
        {meses.map((m) => (
          <span key={m.rotulo} className="min-w-0 flex-1 truncate text-center text-[11px] text-texto-suave">
            {m.rotulo}
          </span>
        ))}
      </div>

      {legenda.length > 0 ? (
        <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-borda pt-3">
          {legenda.map((f) => (
            <li key={f.rotulo} className="flex items-center gap-1.5 text-[11.5px] leading-tight">
              <span aria-hidden className="size-2 shrink-0 rounded-sm" style={{ background: f.cor }} />
              <span className="text-texto">{f.rotulo}</span>
              <span className="text-texto-suave tabular-nums">{f.total}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
