'use client';

import { useState } from 'react';
import { iniciais } from '@/lib/iniciais';

/**
 * O retrato redondo de uma pessoa, com as iniciais no lugar da foto.
 *
 * As iniciais entram em dois casos, não em um: quando não há foto nenhuma, e
 * quando a foto existe mas não carrega. O segundo caso não era tratado — ficava
 * o quadrinho quebrado do navegador —, e ele acontece de verdade: a foto vem do
 * Notion e a busca dela pode falhar. Melhor a inicial do que o símbolo de erro.
 */
export function Retrato({
  nome,
  foto,
  tamanho = 'size-7',
}: {
  nome: string;
  foto: string | null;
  /** O tamanho em classe, para o mesmo retrato servir a listas e a cabeçalhos. */
  tamanho?: string;
}) {
  const [falhou, setFalhou] = useState(false);

  if (!foto || falhou) {
    return (
      <span
        aria-hidden
        className={`flex ${tamanho} shrink-0 items-center justify-center rounded-full bg-marca-suave text-[11px] font-medium text-marca`}
      >
        {iniciais(nome)}
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element -- já sai reduzida e em cache pela rota
    <img
      src={foto}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => setFalhou(true)}
      className={`${tamanho} shrink-0 rounded-full bg-marca-suave object-cover object-top`}
    />
  );
}
