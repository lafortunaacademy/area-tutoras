'use client';

import { useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import type { TutoraComCardapio } from '@/lib/notion/cardapio';
import { iniciais } from '@/lib/iniciais';

/**
 * O cardápio do HUB: uma tabela por tutora, com o formato de cada entrega.
 *
 * O filtro é a razão de a tela existir. A mentorada raramente procura "o que a
 * Camila faz": ela procura "o que dá para fazer com o meu time", e aí precisa
 * cruzar todas as tutoras de uma vez. Com um formato escolhido, quem não
 * entrega naquele formato sai — é o que a pessoa pediu ao filtrar. Em "Todos"
 * aparecem todas, inclusive as que ainda não cadastraram entrega.
 *
 * No celular a tabela não cabe, então cada entrega vira um cartão com os
 * formatos escritos por extenso.
 */
/*
 * Online e presencial saíram da tela a pedido da Fernanda: o que decide a
 * escolha é com quem a tutoria acontece, não por onde. As duas colunas
 * continuam existindo no controle.
 */
const FILTROS = [
  { chave: 'todos', rotulo: 'Todos' },
  { chave: 'comAMentorada', rotulo: 'Com a mentorada' },
  { chave: 'comOTime', rotulo: 'Com o time' },
] as const;

type Filtro = (typeof FILTROS)[number]['chave'];

const COLUNAS = [
  { chave: 'comAMentorada', rotulo: 'Mentorada' },
  { chave: 'comOTime', rotulo: 'Time' },
] as const;

export function CardapioDoHub({ tutoras }: { tutoras: TutoraComCardapio[] }) {
  const [filtro, setFiltro] = useState<Filtro>('todos');

  const visiveis = useMemo(() => {
    if (filtro === 'todos') return tutoras;
    return tutoras
      .map((t) => ({ ...t, entregas: t.entregas.filter((e) => e[filtro]) }))
      .filter((t) => t.entregas.length > 0);
  }, [filtro, tutoras]);

  if (tutoras.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-texto-suave">
        Nenhuma entrega cadastrada no cardápio ainda.
      </p>
    );
  }

  return (
    <div>
      <div role="tablist" aria-label="Filtrar entregas" className="mb-4 flex flex-wrap gap-1.5">
        {FILTROS.map((f) => (
          <button
            key={f.chave}
            type="button"
            role="tab"
            aria-selected={f.chave === filtro}
            onClick={() => setFiltro(f.chave)}
            className={`rounded-lg px-3 py-1.5 text-xs transition ${
              f.chave === filtro
                ? 'bg-marca font-medium text-marca-contraste'
                : 'border border-borda text-texto-suave hover:bg-fundo hover:text-texto'
            }`}
          >
            {f.rotulo}
          </button>
        ))}
      </div>

      {visiveis.length === 0 ? (
        <p className="py-6 text-center text-sm text-texto-suave">Nenhuma entrega nesse formato.</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {visiveis.map((t) => (
            <div key={t.id} className="overflow-hidden rounded-xl border border-borda bg-superficie">
              <div className="flex items-center gap-3 border-b border-borda p-4">
                {t.foto ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={t.foto} alt="" className="size-12 shrink-0 rounded-full object-cover object-top" />
                ) : (
                  <span
                    aria-hidden
                    className="flex size-12 shrink-0 items-center justify-center rounded-full bg-marca-suave text-sm font-medium text-marca"
                  >
                    {iniciais(t.nome)}
                  </span>
                )}

                <div className="min-w-0">
                  <h4 className="truncate text-sm font-medium">{t.nome}</h4>
                  {t.especialidades.length > 0 ? (
                    <ul className="mt-1 flex flex-wrap gap-1">
                      {t.especialidades.map((e) => (
                        <li key={e} className="rounded-full bg-marca-suave px-2 py-0.5 text-[11px] text-marca">
                          {e}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </div>

              {t.entregas.length === 0 ? (
                <p className="px-4 py-6 text-center text-[13px] text-texto-suave">
                  Entregas ainda não cadastradas.
                </p>
              ) : null}

              {/* No computador, a tabela: dá para comparar as colunas de relance. */}
              <table className={`w-full text-[13px] ${t.entregas.length === 0 ? 'hidden' : 'hidden sm:table'}`}>
                <thead>
                  <tr className="border-b border-borda">
                    <th className="px-4 py-2 text-left text-[11px] font-medium tracking-wide text-texto-suave uppercase">
                      Entrega
                    </th>
                    {COLUNAS.map((c) => (
                      <th
                        key={c.chave}
                        className="px-2 py-2 text-[11px] font-medium tracking-wide text-texto-suave uppercase"
                      >
                        {c.rotulo}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {t.entregas.map((e) => (
                    <tr key={e.id} className="border-b border-borda/60 last:border-0">
                      <td className="px-4 py-2.5">
                        {e.nome}
                        {e.horas ? (
                          <span className="block text-[11px] text-texto-suave">cerca de {e.horas}h</span>
                        ) : null}
                      </td>
                      {COLUNAS.map((c) => (
                        <td key={c.chave} className="px-2 py-2.5 text-center">
                          {e[c.chave] ? (
                            <Check aria-label="sim" size={14} className="mx-auto text-ok" />
                          ) : (
                            <span aria-label="não" className="text-texto-suave">
                              ·
                            </span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* No celular a tabela não cabe: os formatos viram texto. */}
              <ul className="divide-y divide-borda/60 sm:hidden">
                {t.entregas.map((e) => {
                  const formatos = COLUNAS.filter((c) => e[c.chave]).map((c) => c.rotulo.toLowerCase());
                  return (
                    <li key={e.id} className="px-4 py-3">
                      <p className="text-[13px]">{e.nome}</p>
                      <p className="mt-0.5 text-[11.5px] text-texto-suave">
                        {formatos.length > 0 ? formatos.join(' · ') : 'formato a combinar'}
                        {e.horas ? ` · cerca de ${e.horas}h` : ''}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
