import type { NextRequest } from 'next/server';
import { comMentorada, json } from '@/lib/app/acesso';
import { marcarTarefa } from '@/lib/notion/tarefas';

/** Marca ou desmarca uma tarefa: corpo `{ "feita": true }`. `marcarTarefa` confere que a tarefa é desta mentorada. */
export const POST = (request: NextRequest, { params }: { params: Promise<{ tarefaId: string }> }) =>
  comMentorada(request, async ({ mentorada }) => {
    const corpo = (await request.json().catch(() => null)) as { feita?: unknown } | null;
    if (typeof corpo?.feita !== 'boolean') return json({ erro: 'pedido_invalido' }, 400);

    const { tarefaId } = await params;
    const ok = await marcarTarefa(mentorada.id, tarefaId, corpo.feita);
    return ok ? json({ ok: true }) : json({ erro: 'nao_encontrada' }, 404);
  });
