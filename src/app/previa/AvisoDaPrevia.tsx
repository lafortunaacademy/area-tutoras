'use client';

import { useSearchParams } from 'next/navigation';

/**
 * Os recados que só existem na prévia: "isto é exemplo", "aqui não abre".
 *
 * Eles somem com `?limpo=1` no endereço. É o modo de tirar print: a tela fica
 * igual à que a mentorada vê, sem tarja explicando que é demonstração, e dá
 * para levar a imagem para uma apresentação sem recortar nada na mão.
 *
 * O recado continua ligado por padrão, porque quem abre a prévia para revisar
 * precisa saber que os números são inventados.
 */
export function AvisoDaPrevia({
  children,
  tracejado = false,
}: {
  children: React.ReactNode;
  /** A moldura tracejada dos recados que ficam no meio da página. */
  tracejado?: boolean;
}) {
  const limpo = useSearchParams().get('limpo');
  if (limpo) return null;

  return (
    <p
      className={
        tracejado
          ? 'rounded-xl border border-dashed border-borda px-4 py-3 text-[13px] text-texto-suave'
          : 'mb-4 inline-block rounded-lg bg-superficie-2 px-3 py-1.5 text-xs text-texto-suave'
      }
    >
      {children}
    </p>
  );
}
