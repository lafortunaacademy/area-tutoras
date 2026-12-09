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
 * No mosaico vai só o retrato quadrado e o nome. As áreas de cada uma saíram
 * dali: com uma, duas ou quatro etiquetas por pessoa, cada cartão ficava de
 * uma altura e a grade saía torta. Quem procura por área tem o filtro acima, e
 * as áreas continuam escritas no painel de baixo.
 *
 * Quem chega pelo menu lateral vem com `?tutora=<id>` no endereço, e a página
 * já abre naquela. Enquanto ninguém escolhe ninguém, não há nada embaixo.
 */
export function GaleriaTutoras({ tutoras }: { tutoras: TutoraDoHub[] }) {
  const pedida = useSearchParams().get('tutora');
  // Guardado por id, e não a tutora inteira: o endereço traz um id, e assim as
  // duas pontas falam a mesma língua.
  const [aberta, setAberta] = useState<string | null>(pedida);
  const [ultimoPedido, setUltimoPedido] = useState<string | null>(pedida);
  const [area, setArea] = useState<string | null>(null);

  // O endereço mudou (ela clicou noutro nome no menu): a escolha acompanha.
  // Ajustado durante o desenho, e não num efeito, para a tela nunca chegar a
  // mostrar um quadro inteiro com a tutora antiga.
  if (pedida !== ultimoPedido) {
    setUltimoPedido(pedida);
    setAberta(pedida);
  }

  if (tutoras.length === 0) {
    return <p className="text-sm text-texto-suave">Nenhuma tutora ativa no momento.</p>;
  }

  const areas = [...new Set(tutoras.flatMap((t) => t.especialidades))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const visiveis = area ? tutoras.filter((t) => t.especialidades.includes(area)) : tutoras;
  const escolhidaAgora = tutoras.find((t) => t.id === aberta) ?? null;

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
      <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {visiveis.map((t) => {
          const escolhida = escolhidaAgora?.id === t.id;
          return (
            <li key={t.id}>
              <button
                type="button"
                // Clicar de novo em quem já está aberta fecha: é o caminho de
                // volta sem precisar de um botão de fechar.
                onClick={() => setAberta(escolhida ? null : t.id)}
                onMouseEnter={() => void buscarTutora(t.id).catch(() => {})}
                onFocus={() => void buscarTutora(t.id).catch(() => {})}
                aria-pressed={escolhida}
                aria-controls="tutora-escolhida"
                className={`group flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${
                  escolhida
                    ? 'border-marca bg-marca-suave'
                    : 'border-borda bg-superficie hover:border-marca hover:bg-fundo'
                }`}
              >
                {/* Retrato pequeno e redondo, do tamanho de um avatar. A foto
                    aqui identifica; quem quiser olhar o rosto abre o painel. */}
                <Foto
                  tutora={t}
                  className="size-11 shrink-0 rounded-full"
                  carregar="lazy"
                  posicao="object-[center_30%]"
                />
                <div className="min-w-0 flex-1">
                  <p className={`truncate text-sm leading-tight ${escolhida ? 'font-semibold text-marca' : 'font-medium'}`}>
                    {t.nome}
                  </p>
                  {/* As áreas em uma linha de texto, e não em etiquetas: quem
                      tem quatro delas esticava o cartão e torcia a grade. */}
                  <p className="mt-1 truncate text-[11.5px] leading-tight text-texto-suave">
                    {t.especialidades.join(' · ') || 'área a definir'}
                  </p>
                </div>
              </button>
            </li>
          );
        })}
      </ul>

      <div id="tutora-escolhida" aria-live="polite">
        {escolhidaAgora ? <Detalhe key={escolhidaAgora.id} tutora={escolhidaAgora} /> : null}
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
