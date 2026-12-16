import type { NextRequest } from 'next/server';
import { comMentorada, json } from '@/lib/app/acesso';

/** Quem está logada no app. */
export const GET = (request: NextRequest) =>
  comMentorada(request, async ({ acesso, mentorada }) =>
    json({
      nome: acesso.nome,
      email: acesso.email,
      mentoria: mentorada.mentoria,
      contratoInicio: mentorada.contratoInicio,
      contratoFim: mentorada.contratoFim,
    }),
  );
