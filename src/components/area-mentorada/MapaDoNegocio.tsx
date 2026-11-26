'use client';

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { AreaDoMapa } from '@/lib/notion/mapaDoNegocio';
import { TINTAS } from '@/lib/coresDasAreas';

/**
 * O mapa da cliente: uma área por cartão, nas cores da marca.
 *
 * A ordem e a largura vêm da página dela no controle — Líder sozinha em cima,
 * as outras seis em duas fileiras de três. Aqui é só desenho: o que está bem e
 * o que trava se lê dentro dos detalhes, em palavras.
 *
 * Os detalhes abrem no toque. Fechados por padrão, porque a pergunta de todo
 * dia é "como estou", não "o que exatamente falta em cada área".
 */
export function MapaDoNegocio({
  areas,
  projetos = {},
}: {
  areas: AreaDoMapa[];
  /** Os nomes dos projetos de cada área, pelo id dela. */
  projetos?: Record<string, string[]>;
}) {
  if (areas.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-texto-suave">O mapa ainda não foi montado.</p>
    );
  }

  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {areas.map((a, i) => (
        // A de linha cheia ocupa a fileira inteira, como na página dela.
        <li key={a.id} className={a.largura === 'cheia' ? 'sm:col-span-2 lg:col-span-3' : undefined}>
          <Area area={a} tinta={`etiqueta-${TINTAS[i % TINTAS.length]}`} projetos={projetos[a.id] ?? []} />
        </li>
      ))}
    </ul>
  );
}

function Area({ area, tinta, projetos }: { area: AreaDoMapa; tinta: string; projetos: string[] }) {
  const [aberta, setAberta] = useState(false);
  const temDetalhe =
    area.cenario.length > 0 ||
    area.gargalo.length > 0 ||
    area.objetivos.length > 0 ||
    area.acoes.length > 0 ||
    projetos.length > 0;

  return (
    // A cor cheia da área, a mesma da tela inicial: os cartões repetem ali o
    // degradê que ela já conhece. O texto vem do par de contraste de cada cor,
    // e o que é secundário se afasta por opacidade, não por outra cor — num
    // cartão escuro um cinza de texto some.
    <div
      className="h-full rounded-xl border p-4"
      style={{
        background: `var(--${tinta})`,
        color: `var(--${tinta}-texto)`,
        borderColor: 'color-mix(in oklab, var(--texto) 10%, transparent)',
      }}
    >
      <h4 className="text-[15px] leading-snug font-medium">{area.nome}</h4>

      {temDetalhe ? (
        <>
          <button
            type="button"
            onClick={() => setAberta((a) => !a)}
            aria-expanded={aberta}
            className="mt-3 flex items-center gap-1 text-xs opacity-70 transition hover:opacity-100"
          >
            {aberta ? 'menos' : 'ver detalhes'}
            <ChevronDown aria-hidden size={13} className={aberta ? 'rotate-180' : ''} />
          </button>

          {aberta ? (
            <div
              className="mt-3 border-t border-dashed pt-3 text-[13px]"
              style={{ borderTopColor: 'color-mix(in oklab, currentColor 30%, transparent)' }}
            >
              {/* A ordem é a mesma da página dela: como a área está, o que
                  trava, onde se quer chegar, o que está sendo feito e o que
                  vem agora. Parte vazia não deixa rótulo órfão na tela. */}
              <Parte titulo="Cenário atual" linhas={area.cenario} />
              <Parte titulo="Gargalo" linhas={area.gargalo} />
              <Parte titulo="Objetivos" linhas={area.objetivos} emLista />
              {/* Só os nomes: os projetos aparecem inteiros mais abaixo na
                  página, e repetir a ficha aqui dobraria a mesma leitura. */}
              <Parte titulo={projetos.length > 1 ? 'Projetos' : 'Projeto'} linhas={projetos} emLista />
              <Parte titulo="Próximas ações" linhas={area.acoes} emLista />
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

/**
 * Uma parte dos detalhes: o rótulo pequeno em caixa alta e o conteúdo.
 *
 * O rótulo some para quem lê rápido e guia quem lê devagar; por isso ele é
 * pequeno e apagado, e nunca aparece sozinho.
 */
function Parte({ titulo, linhas, emLista = false }: { titulo: string; linhas: string[]; emLista?: boolean }) {
  if (linhas.length === 0) return null;

  return (
    <div className="mt-3 first:mt-0">
      <p className="text-[10.5px] tracking-[0.12em] uppercase opacity-55">{titulo}</p>
      {emLista || linhas.length > 1 ? (
        <ul className="mt-1 list-disc pl-4 opacity-80">
          {linhas.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 opacity-80">{linhas[0]}</p>
      )}
    </div>
  );
}

/**
 * A versão miniatura, para a tela inicial.
 *
 * Ali o mapa é um atalho, não um diagnóstico: um nome por caixa, nas cores da
 * marca, na mesma ordem da página do mapa.
 */
export function MapaEmMiniatura({ areas, href }: { areas: AreaDoMapa[]; href: string }) {
  if (areas.length === 0) return null;

  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
      {areas.map((a, i) => {
        const par = `etiqueta-${TINTAS[i % TINTAS.length]}`;
        return (
          <li
            key={a.id}
            // Líder atravessa a fileira aqui também: a miniatura é a mesma
            // leitura do mapa, em menor.
            className={a.largura === 'cheia' ? 'col-span-2 sm:col-span-3 lg:col-span-6' : undefined}
          >
            <a
              href={href}
              // Altura igual em todas: o nome de duas linhas não encolhe as vizinhas.
              className="flex h-full items-center rounded-xl border px-3 py-3 text-[12.5px] leading-snug font-medium transition hover:brightness-95"
              style={{
                background: `var(--${par})`,
                color: `var(--${par}-texto)`,
                // As mais claras somem no creme do fundo sem uma borda.
                borderColor: 'color-mix(in oklab, var(--texto) 10%, transparent)',
              }}
            >
              {a.nome}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
