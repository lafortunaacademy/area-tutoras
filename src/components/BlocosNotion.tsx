'use client';

import { createContext, useContext } from 'react';
import { Check, X } from 'lucide-react';
import type { BlocoSimples } from '@/lib/notion/blocks';

/**
 * O que escrever no lugar do nome de um arquivo.
 *
 * Dentro de uma sessão, o nome do arquivo no controle é ruído —
 * "Resumo_Encontro_-_Luiza_Sales_21.01.pdf" não diz nada que o título do
 * quadro já não diga, e o que a cliente precisa saber é que ali se clica.
 * Fora da sessão continua valendo o nome: numa lista de materiais, três
 * linhas iguais não se distinguem. Link nunca entra nisto: o endereço é o
 * que diz para onde ele leva.
 */
const RotuloDeArquivo = createContext<string | null>(null);

export function ArquivosComRotulo({
  rotulo,
  children,
}: {
  rotulo: string;
  children: React.ReactNode;
}) {
  return <RotuloDeArquivo.Provider value={rotulo}>{children}</RotuloDeArquivo.Provider>;
}

/** Renderiza os blocos que a Route Handler devolveu. */
export function BlocosNotion({
  blocos,
  base,
  titulosDaMarca = false,
}: {
  blocos: BlocoSimples[];
  /** Como desenhar uma base que está dentro da página (as páginas dela). */
  base?: (bloco: BlocoSimples) => React.ReactNode;
  /**
   * Títulos de caixa e de seção na fonte da marca, em itálico.
   *
   * Vale onde a página do controle é lida pela cliente, e não pela equipe: ali
   * "Visão" e "Cardápio" são títulos de uma peça da La Fortuna, e não rótulos
   * de um documento de trabalho.
   */
  titulosDaMarca?: boolean;
}) {
  if (blocos.length === 0) {
    return <p className="text-sm text-texto-suave">Sem conteúdo nesta página.</p>;
  }

  return (
    <div className="space-y-2 text-sm leading-relaxed">
      {blocos.map((b) => (
        <Bloco key={b.id} bloco={b} base={base} titulosDaMarca={titulosDaMarca} />
      ))}
    </div>
  );
}

function Bloco({
  bloco,
  base,
  titulosDaMarca = false,
}: {
  bloco: BlocoSimples;
  base?: (bloco: BlocoSimples) => React.ReactNode;
  titulosDaMarca?: boolean;
}) {
  const titulo = titulosDaMarca ? 'display text-[17px] italic text-marca' : 'font-semibold tracking-tight';

  const filhos = bloco.filhos.length ? (
    <div className="mt-2 space-y-2 border-l border-borda pl-4">
      {bloco.filhos.map((f) => (
        <Bloco key={f.id} bloco={f} base={base} titulosDaMarca={titulosDaMarca} />
      ))}
    </div>
  ) : null;

  switch (bloco.tipo) {
    case 'heading_1':
    case 'heading_2':
    case 'heading_3':
      return (
        <div>
          <p className={`mt-4 first:mt-0 ${titulo}`}>{bloco.texto}</p>
          {filhos}
        </div>
      );

    case 'bulleted_list_item':
      return (
        <div className="flex gap-2.5">
          <span aria-hidden className="mt-2 h-1 w-1 shrink-0 rounded-full bg-texto-suave" />
          <div className="min-w-0 flex-1">
            <span className="whitespace-pre-line">
              <Escrito texto={bloco.texto} />
            </span>
            {filhos}
          </div>
        </div>
      );

    case 'numbered_list_item':
      return (
        <div className="flex gap-2.5">
          <span aria-hidden className="text-texto-suave">
            •
          </span>
          <div className="min-w-0 flex-1">
            <span className="whitespace-pre-line">
              <Escrito texto={bloco.texto} />
            </span>
            {filhos}
          </div>
        </div>
      );

    case 'to_do':
      return (
        <div className="flex items-start gap-2.5">
          <span
            aria-hidden
            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[11px] ${
              bloco.marcado
                ? 'border-ok bg-ok-suave text-ok'
                : 'border-borda'
            }`}
          >
            {bloco.marcado ? '✓' : ''}
          </span>
          <div className="min-w-0 flex-1">
            <span className={`whitespace-pre-line ${bloco.marcado ? 'text-texto-suave line-through' : ''}`}>
              <Escrito texto={bloco.texto} />
            </span>
            {filhos}
          </div>
        </div>
      );

    case 'quote':
      return (
        <blockquote className="whitespace-pre-line border-l-2 border-marca pl-4 text-texto-suave">
          <Escrito texto={bloco.texto} />
          {filhos}
        </blockquote>
      );

    case 'callout':
      // Callout é uma caixa: o texto dele funciona como título e o conteúdo vem
      // logo abaixo, sem a linha lateral dos blocos aninhados comuns.
      return (
        <div className="rounded-lg bg-superficie-2 p-3.5">
          {bloco.texto ? (
            <p className={titulosDaMarca ? titulo : 'font-medium'}>{bloco.texto}</p>
          ) : null}
          {bloco.filhos.length ? (
            <div className={`space-y-2 ${bloco.texto ? 'mt-2' : ''}`}>
              {bloco.filhos.map((f) => (
                <Bloco key={f.id} bloco={f} base={base} titulosDaMarca={titulosDaMarca} />
              ))}
            </div>
          ) : null}
        </div>
      );

    case 'code':
      return (
        <pre className="overflow-x-auto rounded-lg bg-superficie-2 p-3.5 text-xs">
          <code>{bloco.texto}</code>
        </pre>
      );

    case 'image':
      return bloco.url ? (
        // Altura contida e centralizada: foto de retrato do Notion ocuparia a tela inteira.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={bloco.url} alt={bloco.legenda ?? ''} className="mx-auto block h-auto max-h-80 w-auto max-w-full rounded-lg" />
      ) : null;

    case 'column_list': {
      // Colunas do Notion lado a lado (em tela estreita, uma embaixo da outra).
      // Coluna vazia sai: senão a outra fica espremida num canto em vez de
      // ocupar o espaço e ficar centralizada.
      const cheias = bloco.filhos.filter(temConteudo);
      return (
        <div
          className="grid gap-4 md:[grid-template-columns:repeat(var(--colunas),minmax(0,1fr))]"
          style={{ ['--colunas' as string]: String(Math.max(cheias.length, 1)) }}
        >
          {cheias.map((f) => (
            <Bloco key={f.id} bloco={f} base={base} titulosDaMarca={titulosDaMarca} />
          ))}
        </div>
      );
    }

    case 'column':
      return (
        <div className="min-w-0 space-y-2">
          {bloco.filhos.map((f) => (
            <Bloco key={f.id} bloco={f} base={base} titulosDaMarca={titulosDaMarca} />
          ))}
        </div>
      );

    case 'file':
    case 'pdf':
      return bloco.url ? <Arquivo bloco={bloco} comRotulo /> : null;

    case 'bookmark':
    case 'embed':
    case 'link_preview':
      return bloco.url ? <Arquivo bloco={bloco} /> : null;

    case 'table':
      return (
        <div className="overflow-x-auto rounded-lg border border-borda">
          <table className="w-full text-[14px]">
            <tbody>
              {bloco.filhos.map((linha, i) => {
                const ehCabecalho = bloco.cabecalho && i === 0;
                const Celula = ehCabecalho ? 'th' : 'td';
                return (
                  <tr key={linha.id} className="border-b border-borda last:border-0">
                    {(linha.celulas ?? []).map((c, j) => {
                      // Caixa de seleção vira sinal: certo em verde, errado em
                      // vermelho. A palavra fica no `aria-label`, para quem lê
                      // por áudio continuar ouvindo "sim" e "não".
                      const marcavel = !ehCabecalho && bloco.tiposDasColunas?.[j] === 'checkbox';
                      return (
                        <Celula
                          key={j}
                          className={`border-r border-borda px-3 py-2 align-top last:border-r-0 ${
                            ehCabecalho ? 'bg-superficie-2 text-left font-medium' : marcavel ? 'text-center' : 'text-left'
                          }`}
                        >
                          {marcavel ? <Marca sim={c === 'sim'} /> : c}
                        </Celula>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      );

    case 'divider':
      return <hr className="border-borda" />;

    case 'child_database':
      // Base de dentro da página: quem desenha é quem chamou (a lista de
      // materiais). Visualização vinculada não devolve linhas e não aparece.
      return bloco.itens?.length && base ? <>{base(bloco)}</> : null;

    default:
      return bloco.texto ? (
        <div>
          <p className="whitespace-pre-line">
            <Escrito texto={bloco.texto} />
          </p>
          {filhos}
        </div>
      ) : (
        filhos
      );
  }
}

/** O sinal de uma caixa de seleção: certo em verde, errado em vermelho. */
function Marca({ sim }: { sim: boolean }) {
  return sim ? (
    <Check aria-label="sim" size={16} className="mx-auto text-ok" />
  ) : (
    <X aria-label="não" size={16} className="mx-auto text-parado" />
  );
}

/** Endereço solto no meio do texto, que o Notion não transformou em link. */
const ENDERECO = /https?:\/\/[^\s<>()\[\]"']+/g;

/**
 * O parágrafo que não é texto nenhum, só um endereço colado.
 *
 * Ele vale como link e não como texto: ninguém lê um endereço do Google Docs,
 * e dentro de um campo de escrever ele nem dá para clicar.
 */
export function soUmLink(texto: string): string | null {
  const t = texto.trim();
  return /^https?:\/\/\S+$/.test(t) ? t : null;
}

/**
 * O texto de um bloco, com endereço solto virando link curto.
 *
 * Um vídeo colado numa sessão chega como o endereço inteiro, e um endereço do
 * Drive ou do Notion tem oitenta caracteres de código: ele estourava a linha,
 * empurrava o resto e não dizia nada a quem lia. Agora o que aparece é "Abrir
 * link"; o endereço continua no link e no `title`, para quem quiser copiar.
 */
function Escrito({ texto }: { texto: string }) {
  const rotulo = useContext(RotuloDeArquivo);
  const partes: React.ReactNode[] = [];
  let fim = 0;
  for (const achado of texto.matchAll(ENDERECO)) {
    const inicio = achado.index ?? 0;
    if (inicio > fim) partes.push(texto.slice(fim, inicio));
    partes.push(
      <a
        key={inicio}
        href={achado[0]}
        target="_blank"
        rel="noreferrer"
        title={achado[0]}
        className="text-marca underline underline-offset-2"
      >
        {rotulo ?? 'Abrir link'}
      </a>,
    );
    fim = inicio + achado[0].length;
  }
  if (partes.length === 0) return <>{texto}</>;
  if (fim < texto.length) partes.push(texto.slice(fim));
  return <>{partes}</>;
}

/**
 * O que se lê no lugar de um endereço: o nome do arquivo, ou o site.
 *
 * O arquivo que a tutora envia volta do controle como um endereço assinado, com
 * a assinatura inteira no meio: oito linhas de letra miúda que ninguém lê e que
 * empurram o resto do quadro. O nome do arquivo está lá dentro, antes da
 * interrogação, e é a única parte que diz alguma coisa.
 *
 * Quando não há arquivo (um link do Drive, do Canva, do YouTube), o fim do
 * endereço é um código, não um nome: aí vale mais o site, que ao menos diz de
 * onde é. O endereço inteiro continua no `title` e no próprio link.
 */
export function rotuloDeLink(url: string): string {
  let endereco: URL;
  try {
    endereco = new URL(url);
  } catch {
    return encurtar(url);
  }

  const fim = decodeURIComponent(endereco.pathname.split('/').filter(Boolean).pop() ?? '');
  // Só conta como nome de arquivo o que termina em extensão de verdade.
  if (/\.[a-z0-9]{2,5}$/i.test(fim)) return encurtar(fim);

  return endereco.hostname.replace(/^www\./, '');
}

/** Nome comprido não vira parágrafo: corta no meio e marca o corte. */
function encurtar(texto: string, limite = 48): string {
  if (texto.length <= limite) return texto;
  return `${texto.slice(0, limite - 12)}…${texto.slice(-10)}`;
}

/** Tem algo para mostrar (texto, arquivo/imagem) em si ou em algum filho? */
function temConteudo(b: BlocoSimples): boolean {
  return Boolean(b.texto.trim() || b.url) || b.filhos.some(temConteudo);
}

/**
 * Um arquivo ou link.
 *
 * O rótulo fixo vale só para arquivo: o nome do arquivo no controle é ruído.
 * Link guarda o endereço, que é o que diz para onde ele leva.
 */
function Arquivo({ bloco, comRotulo = false }: { bloco: BlocoSimples; comRotulo?: boolean }) {
  const fixo = useContext(RotuloDeArquivo);
  const rotulo = comRotulo ? fixo : null;
  return (
    <a
      href={bloco.url}
      target="_blank"
      rel="noreferrer"
      className="text-marca underline underline-offset-2"
      title={bloco.url}
    >
      {rotulo ?? (bloco.legenda || bloco.texto || rotuloDeLink(bloco.url ?? ''))}
    </a>
  );
}
