import type { NextRequest } from 'next/server';
import { comMentorada, json } from '@/lib/app/acesso';
import { resultadosDoApp } from '@/lib/app/vitrine';
import { gestaoDeResultados } from '@/lib/notion/gestao';

/** Card Resultados (`?ano=2027`). `resultados: null` para quem não tem a gestão no modelo novo. Somente leitura. */
export const GET = (request: NextRequest) =>
  comMentorada(request, async ({ mentorada }) => {
    const gestao = await gestaoDeResultados(mentorada.id);
    const ano = request.nextUrl.searchParams.get('ano') ?? undefined;
    return json({ resultados: gestao ? resultadosDoApp(gestao, ano) : null });
  });
