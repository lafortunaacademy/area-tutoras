'use client';

import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';

/**
 * O recorte quadrado da foto, feito no navegador antes de subir.
 *
 * Existe porque o retrato é um círculo e a foto que vem do celular é um
 * retângulo em pé: cortada pelo meio por conta própria, a pessoa fica sem
 * testa ou sem queixo. Aqui ela arrasta e aproxima até o rosto caber, e o que
 * sobe já é o quadrado que ela viu — não a foto inteira com um palpite nosso.
 *
 * De quebra, resolve o peso: entra uma foto de cinco megabytes do celular e
 * sai um quadrado de 400 px em webp, uns 30 KB. O limite do servidor continua
 * valendo, mas quase nunca é ele que decide.
 */

/** O lado do quadrado que vai para o controle. Acima disso é peso sem ganho. */
const LADO_FINAL = 400;

/** O lado da janela na tela. Cabe num celular de 375 px com folga nas bordas. */
const JANELA = 240;

/** O quanto ela pode aproximar. Três vezes já é rosto em foto de corpo inteiro. */
const ZOOM_MAXIMO = 3;

export function RecortarFoto({
  arquivo,
  enviando,
  aoConfirmar,
  aoCancelar,
}: {
  arquivo: File;
  enviando: boolean;
  /**
   * O arquivo quadrado e a mesma imagem embutida, para aparecer na hora.
   *
   * A imagem vai embutida de propósito: um endereço temporário precisaria ser
   * devolvido depois, e é exatamente aí que o retrato some antes de carregar.
   */
  aoConfirmar: (quadrada: File, previa: string) => void;
  aoCancelar: () => void;
}) {
  const [imagem, setImagem] = useState<HTMLImageElement | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [cortando, setCortando] = useState(false);
  const arrasto = useRef<{ x: number; y: number } | null>(null);

  // Carrega a foto escolhida e a centraliza. O endereço temporário é devolvido
  // quando a janela fecha, senão o arquivo fica preso na memória do navegador.
  //
  // O `vivo` não é zelo à toa: em desenvolvimento o React roda o efeito duas
  // vezes, e a limpeza da primeira rodada devolvia o endereço antes de a
  // imagem carregar. O `onerror` disparava, o erro ficava guardado, e a
  // segunda rodada carregava certo sem conseguir apagá-lo — a janela abria
  // dizendo que não conseguiu abrir uma imagem que estava ali.
  useEffect(() => {
    let vivo = true;
    const url = URL.createObjectURL(arquivo);
    const img = new Image();
    img.onload = () => {
      if (!vivo) return;
      const base = JANELA / Math.min(img.naturalWidth, img.naturalHeight);
      setErro(null);
      setImagem(img);
      setPos({
        x: (JANELA - img.naturalWidth * base) / 2,
        y: (JANELA - img.naturalHeight * base) / 2,
      });
    };
    img.onerror = () => {
      if (vivo) setErro('Não consegui abrir essa imagem. Tente um JPG ou PNG.');
    };
    img.src = url;
    return () => {
      vivo = false;
      URL.revokeObjectURL(url);
    };
  }, [arquivo]);

  if (erro) {
    return (
      <Moldura>
        <p className="text-sm text-parado">{erro}</p>
        <Botoes aoCancelar={aoCancelar} rotuloCancelar="Fechar" />
      </Moldura>
    );
  }

  if (!imagem) {
    return (
      <Moldura>
        <div className="flex h-[240px] w-[240px] items-center justify-center rounded-2xl bg-superficie-2">
          <Loader2 aria-hidden size={20} className="animate-spin text-texto-suave" />
        </div>
      </Moldura>
    );
  }

  const base = JANELA / Math.min(imagem.naturalWidth, imagem.naturalHeight);
  const escala = base * zoom;
  const largura = imagem.naturalWidth * escala;
  const altura = imagem.naturalHeight * escala;

  /** A foto nunca descola da janela: não existe canto vazio no retrato. */
  const dentro = (p: { x: number; y: number }) => ({
    x: Math.min(0, Math.max(JANELA - largura, p.x)),
    y: Math.min(0, Math.max(JANELA - altura, p.y)),
  });

  /** Aproximar e afastar pelo centro da janela, que é o que a pessoa olha. */
  const mudarZoom = (novo: number) => {
    const centro = JANELA / 2;
    const noPonto = { x: (centro - pos.x) / escala, y: (centro - pos.y) / escala };
    const nova = base * novo;
    setZoom(novo);
    setPos(
      dentroCom({ x: centro - noPonto.x * nova, y: centro - noPonto.y * nova }, imagem, nova),
    );
  };

  const cortar = () => {
    setCortando(true);
    const tela = document.createElement('canvas');
    tela.width = LADO_FINAL;
    tela.height = LADO_FINAL;
    const pincel = tela.getContext('2d');
    if (!pincel) {
      setCortando(false);
      setErro('O seu navegador não deixou cortar a imagem.');
      return;
    }

    // O pedaço da foto original que está aparecendo na janela.
    const lado = JANELA / escala;
    pincel.drawImage(imagem, -pos.x / escala, -pos.y / escala, lado, lado, 0, 0, LADO_FINAL, LADO_FINAL);

    tela.toBlob(
      (blob) => {
        setCortando(false);
        if (!blob) {
          setErro('Não consegui cortar essa imagem. Tente outra.');
          return;
        }
        aoConfirmar(
          new File([blob], 'retrato.webp', { type: 'image/webp' }),
          tela.toDataURL('image/webp', 0.9),
        );
      },
      'image/webp',
      0.9,
    );
  };

  const ocupado = cortando || enviando;

  return (
    <Moldura>
      <p className="text-sm text-texto-suave">Arraste e aproxime até o seu rosto ficar no meio.</p>

      {/* O quadrado é a verdade do que vai ser salvo; o círculo por cima é
          como o retrato aparece. Mostrar os dois evita a surpresa de cortar
          certo e ver errado. */}
      <div
        onPointerDown={(e) => {
          if (ocupado) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          arrasto.current = { x: e.clientX - pos.x, y: e.clientY - pos.y };
        }}
        onPointerMove={(e) => {
          if (!arrasto.current) return;
          setPos(dentro({ x: e.clientX - arrasto.current.x, y: e.clientY - arrasto.current.y }));
        }}
        onPointerUp={() => (arrasto.current = null)}
        onPointerCancel={() => (arrasto.current = null)}
        style={{ width: JANELA, height: JANELA }}
        className="relative touch-none overflow-hidden rounded-2xl bg-superficie-2 select-none"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- é o arquivo dela, ainda no navegador */}
        <img
          src={imagem.src}
          alt=""
          draggable={false}
          style={{ width: largura, height: altura, left: pos.x, top: pos.y }}
          className="absolute max-w-none cursor-grab active:cursor-grabbing"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-full border-2 border-superficie/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.28)]"
        />
      </div>

      <label className="flex w-[240px] items-center gap-3">
        <span className="text-xs text-texto-suave">Zoom</span>
        <input
          type="range"
          min={1}
          max={ZOOM_MAXIMO}
          step={0.01}
          value={zoom}
          disabled={ocupado}
          onChange={(e) => mudarZoom(Number(e.target.value))}
          className="min-w-0 flex-1 accent-[var(--marca)]"
        />
      </label>

      <Botoes
        aoCancelar={aoCancelar}
        acao={
          <button
            type="button"
            onClick={cortar}
            disabled={ocupado}
            className="inline-flex items-center gap-2 rounded-xl bg-marca px-5 py-2.5 text-sm font-medium text-marca-contraste transition hover:opacity-90 disabled:opacity-60"
          >
            {ocupado ? <Loader2 aria-hidden size={14} className="animate-spin" /> : null}
            {enviando ? 'Salvando' : 'Usar esta foto'}
          </button>
        }
      />
    </Moldura>
  );
}

/** O mesmo clamp, para quando a escala ainda não está no estado. */
function dentroCom(
  p: { x: number; y: number },
  imagem: HTMLImageElement,
  escala: number,
): { x: number; y: number } {
  return {
    x: Math.min(0, Math.max(JANELA - imagem.naturalWidth * escala, p.x)),
    y: Math.min(0, Math.max(JANELA - imagem.naturalHeight * escala, p.y)),
  };
}

/** A janela por cima da página, centrada e escura por trás. */
function Moldura({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="flex max-w-full flex-col items-center gap-4 rounded-2xl border border-borda bg-superficie p-5">
        {children}
      </div>
    </div>
  );
}

function Botoes({
  aoCancelar,
  acao,
  rotuloCancelar = 'Cancelar',
}: {
  aoCancelar: () => void;
  acao?: React.ReactNode;
  rotuloCancelar?: string;
}) {
  return (
    <div className="flex w-full items-center justify-end gap-3">
      <button
        type="button"
        onClick={aoCancelar}
        className="rounded-xl border border-borda px-4 py-2.5 text-sm text-texto-suave transition hover:border-marca hover:text-marca"
      >
        {rotuloCancelar}
      </button>
      {acao}
    </div>
  );
}
