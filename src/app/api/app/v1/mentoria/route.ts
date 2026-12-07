import type { NextRequest } from 'next/server';
import { comMentorada, json } from '@/lib/app/acesso';
import { progressoDaMentoria } from '@/lib/notion/jornada';
import { bancoDeHoras } from '@/lib/notion/bancoDeHoras';
import { anosDosCiclos, sessoesPorCiclo } from '@/lib/notion/sessoesDaMentorada';
import { cicloDoApp } from '@/lib/app/vitrine';

/** Aba Mentoria: sessões do ciclo pedido (`?ciclo=Ciclo 2`), progresso e banco de horas. */
export const GET = (request: NextRequest) =>
  comMentorada(request, async ({ mentorada }) => {
    const pedido = request.nextUrl.searchParams.get('ciclo') ?? undefined;
    const todas = await sessoesPorCiclo(mentorada);
    // Como na web: o ciclo é um dos dela; sem pedido, o mais recente dela.
    const ciclo = cicloDoApp(todas.ciclos, pedido);

    const [progresso, banco] = await Promise.all([
      progressoDaMentoria(mentorada, ciclo),
      bancoDeHoras(mentorada, ciclo),
    ]);

    return json({
      ciclos: todas.ciclos,
      ciclo: progresso.ciclo,
      /** O ano de cada ciclo: é por ele que a web chama o ciclo. */
      anos: Object.fromEntries(anosDosCiclos(todas.sessoes, todas.ciclos)),
      sessoes: todas.sessoes.filter((s) => s.ciclo === progresso.ciclo),
      progresso,
      bancoDeHoras: banco,
    });
  });
