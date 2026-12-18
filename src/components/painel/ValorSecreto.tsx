'use client';

import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

/**
 * Um valor em dinheiro que começa escondido, sempre.
 *
 * A tutora abre a área dela em qualquer lugar, e às vezes com alguém do lado:
 * quanto ela recebeu no ano não é coisa que apareça sem ela pedir. O número
 * continua a um toque de distância, e fecha de novo na próxima visita, porque
 * nada aqui é lembrado entre uma tela e outra.
 *
 * Esconde só o dinheiro. Quantas tutorias ela deu, quantas mentoradas atendeu
 * e o resto continuam à mostra: não é segredo de ninguém.
 */
export function ValorSecreto({ valor }: { valor: string }) {
  const [aberto, setAberto] = useState(false);

  return (
    <span className="mt-2 flex items-center gap-2.5">
      <span className="display text-3xl leading-none" aria-hidden={!aberto}>
        {aberto ? valor : '••••••'}
      </span>
      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        aria-label={aberto ? 'Esconder o valor' : 'Mostrar o valor'}
        className="rounded-full p-1.5 text-texto-suave hover:bg-superficie-2 hover:text-texto"
      >
        {aberto ? <EyeOff aria-hidden size={15} /> : <Eye aria-hidden size={15} />}
      </button>
    </span>
  );
}
