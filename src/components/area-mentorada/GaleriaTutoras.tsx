'use client';

import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import type { TutoraDoHub } from '@/lib/notion/hub';
import type { BlocoSimples } from '@/lib/notion/blocks';
import { BlocosNotion } from '@/components/BlocosNotion';
import { iniciais } from '@/lib/iniciais';

/** Conteúdo de cada tutora, buscado uma vez por página aberta e já no passar do mouse. */
const buscas = new Map<string, Promise<BlocoSimples[]>>();
function buscarTutora(id: string): Promise<BlocoSimples[]> {
  let busca = buscas.get(id);
  if (!busca) {
    busca = fetch(`/api/tutoras/${id}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('falhou'))))
      .then((j: { blocos: BlocoSimples[] }) => j.blocos);
    busca.catch(() => buscas.delete(id));
    buscas.set(id, busca);
  }
  return busca;
}

/**
 * A galeria "Tutorias do HUB": um mosaico de retratos e, abaixo dele, a página
 * da tutora escolhida.
 *
 * O conteúdo aparece no lugar, e não numa janela por cima. Janela tapa a
 * grade, prende a rolagem e obriga a fechar para comparar duas tutoras; aqui a
 * mentorada clica numa, lê, clica na seguinte e segue comparando, com o
 * mosaico sempre à vista.
 *
 * O cartão é o retrato. A foto ocupa o cartão inteiro, em pé, e o nome vem
 * escrito por cima do pé dela: é uma parede de rostos, que é como se conhece
 * gente. Antes era uma lista de linhas com um avatar de um centímetro, onde
 * todas as doze pareciam a mesma pessoa.
 *
 * Quem chega pelo menu lateral vem com `?tutora=<id>` no endereço, e a página
 * já abre naquela. Enquanto ninguém escolhe ninguém, não há nada embaixo.
 */
export function GaleriaTutoras({ tutoras }: { tutoras: TutoraDoHub[] }) {
  const pedida = useSearchParams().get('tutora');
  const [aberta, setAberta] = useState<string | null>(pedida);
  const [ultimoPedido, setUltimoPedido] = useState<string | null>(pedida);
  const [area, setArea] = useState<string | null>(null);

  // O endereço mudou (ela clicou noutro nome no menu): a escolha acompanha.
  // Ajustado durante o desenho, e não num efeito, para a tela nunca aparecer
  // um quadro inteiro com a tutora antiga.
  if (pedida !== ultimoPedido) {
    setUltimoPedido(pedida);
    setAberta(pedida);
  }

  if (tutoras.length === 0) {
    return <p className="text-sm text-texto-suave">Nenhuma tutora ativa no momento.</p>;
  }

  const areas = [...new Set(tutoras.flatMap((t) => t.especialidades))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const visiveis = area ? tutoras.filter((t) => t.especialidades.includes(area)) : tutoras;
  const escolhida = tutoras.find((t) => t.id === aberta) ?? null;

  return (
    <>
      <div role="tablist" aria-label="Filtrar por área" className="mb-4 flex flex-wrap gap-1.5">
        {[null, ...areas].map((a) => {
          const ativo = area === a;
          return (
            <button
              key={a ?? 'todas'}
              type="button"
              role="tab"
              aria-selected={ativo}
              onClick={() => setArea(a)}
              className={`rounded-full px-3 py-1 text-xs transition ${
                ativo ? 'bg-marca font-medium text-marca-contraste' : 'bg-superficie-2 text-texto-suave hover:text-texto'
              }`}
            >
              {a ?? 'Todas'}
            </button>
          );
        })}
      </div>

      {/* Quatro por fileira: com doze tutoras fecham três fileiras cheias. */}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        {visiveis.map((t) => {
          const estaAberta = escolhida?.id === t.id;
          return (
            <li key={t.id}>
              <button
                type="button"
                // Clicar de novo em quem já está aberta fecha: é o caminho de
                // volta sem precisar de um botão de fechar.
                onClick={() => setAberta(estaAberta ? null : t.id)}
                onMouseEnter={() => void buscarTutora(t.id).catch(() => {})}
                onFocus={() => void buscarTutora(t.id).catch(() => {})}
                aria-pressed={estaAberta}
                aria-controls="tutora-escolhida"
                className={`group block w-full overflow-hidden rounded-2xl text-left transition ${
                  estaAberta
                    ? 'ring-2 ring-marca ring-offset-2 ring-offset-superficie'
                    : 'ring-1 ring-borda hover:ring-marca'
                }`}
              >
                <span className="relative block aspect-[4/5] bg-marca-suave">
                  <Foto
                    tutora={t}
                    className="absolute inset-0 size-full"
                    carregar="lazy"
                    posicao="object-[center_25%]"
                  />
                  {/* O nome vai por cima do pé da foto, sobre um véu escuro:
                      assim o rosto fica inteiro e o nome continua legível em
                      foto clara ou escura. */}
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/45 to-transparent px-3 pt-8 pb-2.5">
                    <span className="block truncate text-[13.5px] leading-tight font-medium text-white">
                      {t.nome}
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] leading-tight text-white/75">
                      {t.especialidades.join(' · ') || 'área a definir'}
                    </span>
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <div id="tutora-escolhida" aria-live="polite">
        {escolhida ? <Detalhe key={escolhida.id} tutora={escolhida} /> : null}
      </div>
    </>
  );
}

function Foto({
  tutora,
  className,
  carregar,
  posicao = 'object-[center_40%]',
}: {
  tutora: TutoraDoHub;
  className: string;
  carregar?: 'lazy' | 'eager';
  /** Onde fica o recorte. Quanto mais fechado o quadro, mais alto o rosto precisa estar. */
  posicao?: string;
}) {
  // A foto vem do armazenamento (rápida). Na primeira vez ela ainda não existe
  // lá: o erro de carregamento troca para a rota do app, que gera e guarda.
  const [endereco, setEndereco] = useState(tutora.foto);

  return endereco ? (
    // Retratos: o rosto costuma estar um pouco acima do meio da foto, então o
    // recorte mira ali — nem no topo (corta o queixo) nem no centro (corta a testa).
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={endereco}
      alt=""
      loading={carregar}
      decoding="async"
      onError={() => setEndereco(tutora.fotoDeReserva)}
      className={`${className} object-cover ${posicao}`}
    />
  ) : (
    <span aria-hidden className={`${className} display flex items-center justify-center bg-marca-suave text-3xl text-marca`}>
      {iniciais(tutora.nome)}
    </span>
  );
}

/**
 * A página da tutora, aberta abaixo do mosaico.
 *
 * Abre com o nome e nada mais: o retrato e a área estão no cartão de cima, que
 * fica marcado enquanto este painel está aberto.
 *
 * O conteúdo é o da página dela no controle, com o cardápio no meio: a tabela
 * que vive lá dentro vem inteira, com as mesmas colunas. Objetivo da tutoria e
 * entregáveis ficam de fora, que é combinação interna.
 */
function Detalhe({ tutora }: { tutora: TutoraDoHub }) {
  // Montado com `key` na tutora: cada escolha é um painel novo, e por isso o
  // estado abaixo começa vazio sem ninguém precisar limpá-lo.
  const [blocos, setBlocos] = useState<BlocoSimples[] | null>(null);
  const [erro, setErro] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let vivo = true;
    buscarTutora(tutora.id)
      .then((b) => vivo && setBlocos(b))
      .catch(() => vivo && setErro(true));
    return () => {
      vivo = false;
    };
  }, [tutora.id]);

  // Quem clica num retrato da última fileira não vê o painel sem rolar. O
  // deslize é suave e só desce o necessário.
  useEffect(() => {
    caixa.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [tutora.id]);

  return (
    <div ref={caixa} className="mt-4 scroll-mt-6 rounded-xl border border-borda bg-fundo p-5">
      {/* Só o nome. O retrato e a área já estão no cartão logo acima, que fica
          marcado enquanto este painel está aberto: repetir os três aqui era
          dizer a mesma coisa duas vezes em dois centímetros de tela. */}
      <p className="display text-xl leading-tight">{tutora.nome}</p>

      <div className="mt-4 border-t border-borda pt-4">
        {!blocos && !erro ? (
          <p className="flex items-center gap-2 text-sm text-texto-suave">
            <Loader2 aria-hidden size={14} className="animate-spin" />
            Carregando…
          </p>
        ) : null}
        {erro ? <p className="text-sm text-parado">Não foi possível carregar agora.</p> : null}
        {blocos ? <BlocosNotion blocos={blocos} titulosDaMarca /> : null}
      </div>
    </div>
  );
}
