import type { NextRequest } from 'next/server';
import { comMentorada, json } from '@/lib/app/acesso';
import { tarefasDaMentorada } from '@/lib/notion/tarefas';

export const GET = (request: NextRequest) =>
  comMentorada(request, async ({ mentorada }) => json({ tarefas: (await tarefasDaMentorada(mentorada.id)) ?? [] }));
