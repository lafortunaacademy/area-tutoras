import type { NextRequest } from 'next/server';
import { comMentorada, json } from '@/lib/app/acesso';
import { textoDaVisao } from '@/lib/app/vitrine';
import { tutoraDoHub } from '@/lib/notion/hub';

/** A página de uma tutora, no que o app mostra: o texto da caixa "Visão". `tutoraDoHub` confere que o ID é de tutora. */
export const GET = (request: NextRequest, { params }: { params: Promise<{ tutoraId: string }> }) =>
  comMentorada(request, async () => {
    const { tutoraId } = await params;
    const achada = await tutoraDoHub(tutoraId);
    return achada
      ? json({ id: achada.tutora.id, visao: textoDaVisao(achada.blocos) })
      : json({ erro: 'nao_encontrada' }, 404);
  });
