'use client';

import { useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Home, Search, Users } from 'lucide-react';
import { iniciais } from '@/lib/iniciais';
import { rolarAte } from '@/lib/ancora';

export type ItemMenu = { id: string; nome: string; foto: string | null };

/**
 * Atalho para uma parte da página da mentorada. `ancora` é o id da seção na
 * página; `rota` leva a uma subpágina (ex.: "gestao-de-resultados").
 */
export type SecaoMenu = { rotulo: string; ancora?: string; rota?: string; filhos?: SecaoMenu[] };

/**
 * As partes da área da mentorada: no menu lateral, na faixa de atalhos do
 * celular e na prévia. Uma lista só, para as três nunca discordarem.
 */
export const SECOES_DA_MENTORADA: SecaoMenu[] = [
  { rotulo: 'Início' },
  { rotulo: 'Mapa do negócio', rota: 'mapa' },
  { rotulo: 'Seu processo de mentoria', rota: 'processo' },
  { rotulo: 'HUB de tutoras', rota: 'tutorias' },
];

/**
 * Menu lateral com todas as mentoradas.
 *
 * São 44 nomes: sem um filtro, achar alguém vira rolagem e paciência. O filtro
 * é local — a lista inteira já veio do servidor, então não há ida e volta a
 * cada tecla.
 *
 * Serve às duas áreas: `base` é onde moram as páginas de mentorada ("/painel"
 * nas tutoras, "/mentoradas" na área de membros) e `inicio` é o primeiro item.
 */
export function MenuMentoradas({
  mentoradas,
  base,
  inicio,
  secoes = [],
  semTopo,
}: {
  mentoradas: ItemMenu[];
  base: string;
  inicio: { href: string; rotulo: string };
  /** Mostradas embaixo da mentorada aberta. */
  secoes?: SecaoMenu[];
  /** O começo e a lista de mentoradas já estão na barra marrom: aqui fica só a busca. */
  semTopo?: boolean;
}) {
  const [busca, setBusca] = useState('');
  const caminho = usePathname();

  const noInicio = caminho === inicio.href;
  const naMentorada = !noInicio && caminho.startsWith(`${base}/`);

  const visiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    if (!termo) return mentoradas;
    return mentoradas.filter((m) => m.nome.toLowerCase().includes(termo));
  }, [busca, mentoradas]);

  return (
    <nav aria-label="Navegação" className="flex h-full flex-col">
      {semTopo ? null : (
        <>
          <Link
            href={inicio.href}
            aria-current={noInicio ? 'page' : undefined}
            className={`${ITEM} ${noInicio ? ITEM_ATIVO : ITEM_INATIVO}`}
          >
            <Home aria-hidden size={18} strokeWidth={1.6} className="shrink-0" />
            {inicio.rotulo}
          </Link>

          {/* A lista fica sempre aberta: quem está aqui veio para escolher alguém. */}
          <p className={`mt-1 ${ITEM} ${naMentorada ? ITEM_ATIVO : 'border-transparent text-texto'}`}>
            <Users aria-hidden size={18} strokeWidth={1.6} className="shrink-0" />
            <span className="flex-1 text-left">Mentoradas</span>
          </p>
        </>
      )}

      <div className="mt-2 flex min-h-0 flex-1 flex-col">
          <div className="relative mb-2">
            <Search
              aria-hidden
              size={14}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-texto-suave"
            />
            <input
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar mentorada"
              aria-label="Buscar mentorada"
              className="w-full rounded-lg border border-borda bg-superficie py-2 pr-3 pl-8 text-sm outline-none transition focus:border-marca focus:ring-2 focus:ring-marca/20"
            />
          </div>

          <ul className="ml-5 min-h-0 flex-1 space-y-0.5 overflow-y-auto border-l border-borda pr-1">
            {visiveis.map((m) => {
              const atual = caminho.startsWith(`${base}/${m.id}`);
              return (
                <li key={m.id}>
                  <Link
                    href={`${base}/${m.id}`}
                    aria-current={atual ? 'page' : undefined}
                    className={`-ml-px flex items-center gap-2.5 border-l-2 py-1.5 pr-3 pl-3.5 text-[14px] leading-snug transition ${
                      // A mentorada aberta continua com o fundo marrom da marca.
                      atual ? 'rounded-r-lg border-destaque bg-marca font-medium text-marca-contraste' : SUB_INATIVO
                    }`}
                  >
                    <Retrato nome={m.nome} foto={m.foto} />
                    <span className="min-w-0 flex-1">{m.nome}</span>
                  </Link>

                  {atual && secoes.length > 0 ? (
                    <ListaDeSecoes
                      secoes={secoes}
                      prefixo={`${base}/${m.id}`}
                      caminho={caminho}
                      className="mt-1 mb-3 ml-7"
                    />
                  ) : null}
                </li>
              );
            })}

            {visiveis.length === 0 ? (
              <li className="px-3 py-2 text-sm text-texto-suave">Ninguém com esse nome.</li>
            ) : null}
          </ul>
      </div>
    </nav>
  );
}

// Formato do menu: item de topo grande, com ícone; o ativo ganha fundo e uma
// barra na borda esquerda. Os subitens ficam recuados sobre uma linha vertical,
// e o ativo marca a linha com a mesma barra.
const ITEM = 'flex items-center gap-3 rounded-r-xl border-l-2 px-3 py-2.5 text-[16px] transition';
const ITEM_ATIVO = 'border-destaque bg-marca-suave font-medium text-texto';
const ITEM_INATIVO = 'border-transparent text-texto-suave hover:bg-superficie hover:text-texto';
const SUB_ATIVO = 'rounded-r-lg border-destaque bg-marca-suave font-medium text-texto';
const SUB_INATIVO = 'border-transparent text-texto-suave hover:rounded-r-lg hover:border-destaque hover:bg-superficie-2 hover:text-texto';

/**
 * A âncora do endereço (#tarefas), para marcar a seção aberta no menu. Vem de
 * `useSyncExternalStore` porque o hash é estado do navegador, não do React —
 * no servidor ele é vazio e o menu desenha igual.
 */
function ouvirHash(aoMudar: () => void) {
  window.addEventListener('hashchange', aoMudar);
  return () => window.removeEventListener('hashchange', aoMudar);
}

function useAncora(): string {
  return useSyncExternalStore(
    ouvirHash,
    () => decodeURIComponent(window.location.hash.slice(1)),
    () => '',
  );
}

/** As seções da mentorada aberta; uma seção com `filhos` mostra as subpáginas logo abaixo, mais recuadas. */
function ListaDeSecoes({
  secoes,
  prefixo,
  caminho,
  className,
}: {
  secoes: SecaoMenu[];
  prefixo: string;
  caminho: string;
  className: string;
}) {
  const ancora = useAncora();

  // O ano escolhido viaja junto. Quem clicou em 2026 na tela inicial quer ver
  // 2026 no processo também: sem isto cada página voltaria sozinha para o ciclo
  // atual, e a escolha pareceria não ter pegado.
  const ciclo = useSearchParams().get('ciclo');
  const comCiclo = ciclo ? `?ciclo=${encodeURIComponent(ciclo)}` : '';

  return (
    <ul className={`space-y-px border-l border-borda ${className}`}>
      {secoes.map((s) => {
        const href = `${prefixo}${s.rota ? `/${s.rota}` : ''}${comCiclo}${s.ancora ? `#${s.ancora}` : ''}`;
        const naRota = s.rota
          ? caminho.startsWith(`${prefixo}/${s.rota}`)
          : Boolean(s.ancora) && s.ancora === ancora && caminho === prefixo;
        return (
          <li key={s.rotulo}>
            <Link
              href={href}
              // Seção da própria página: rola até ela em vez de navegar.
              onClick={(e) => {
                if (!s.rota && s.ancora && caminho === prefixo && rolarAte(s.ancora)) e.preventDefault();
              }}
              aria-current={naRota ? 'page' : undefined}
              className={`-ml-px block border-l-2 py-1 pr-2 pl-3 text-[13.5px] leading-snug transition ${
                naRota ? SUB_ATIVO : SUB_INATIVO
              }`}
            >
              {s.rotulo}
            </Link>
            {s.filhos?.length ? (
              <ListaDeSecoes secoes={s.filhos} prefixo={prefixo} caminho={caminho} className="my-0.5 ml-4" />
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

/** Foto pequena ao lado do nome; sem foto, as iniciais seguram o alinhamento. */
function Retrato({ nome, foto }: { nome: string; foto: string | null }) {
  if (foto) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={foto} alt="" className="size-5 shrink-0 rounded-full object-cover" />
    );
  }

  return (
    <span
      aria-hidden
      className="flex size-5 shrink-0 items-center justify-center rounded-full bg-marca-suave text-[9px] font-medium text-marca"
    >
      {iniciais(nome)}
    </span>
  );
}
