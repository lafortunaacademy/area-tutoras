import type { NextRequest } from 'next/server';
import { comMentora, json } from '@/lib/app/acesso';
import { visaoDaMentora } from '@/lib/app/mentora';
import { carteiraDaTutora } from '@/lib/notion/carteira';
import { sessoesDaTutora } from '@/lib/notion/tutora';
import { proximasDaTutora } from '@/lib/notion/tutorias';

/** A visão da mentora no app, só para consulta. */
export const GET = (request: NextRequest) =>
  comMentora(request, async ({ nome, notionPageId }) => {
    const [proximas, feitas, carteira] = await Promise.all([
      proximasDaTutora(notionPageId),
      sessoesDaTutora(notionPageId),
      carteiraDaTutora(),
    ]);
    return json({ nome, ...visaoDaMentora(proximas, feitas, carteira) });
  });
