import type { NextRequest } from 'next/server';
import { comMentorada, json } from '@/lib/app/acesso';
import { progressoDaMentoria } from '@/lib/notion/jornada';
import { bancoDeHoras } from '@/lib/notion/bancoDeHoras';
import { sessoesPorCiclo } from '@/lib/notion/sessoesDaMentorada';

/** Aba Mentoria: sessões do ciclo pedido (`?ciclo=Ciclo 2`), progresso e banco de horas. */
export const GET = (request: NextRequest) =>
  comMentorada(request, async ({ mentorada }) => {
    const pedido = request.nextUrl.searchParams.get('ciclo') ?? undefined;
    const todas = await sessoesPorCiclo(mentorada);
    // O ciclo só vale se for da própria mentorada; senão cai no mais recente dela.
    const ciclo = pedido && todas.ciclos.includes(pedido) ? pedido : undefined;

    const [progresso, banco] = await Promise.all([
      progressoDaMentoria(mentorada, ciclo),
      bancoDeHoras(mentorada),
    ]);

    return json({
      ciclos: todas.ciclos,
      ciclo: progresso.ciclo,
      sessoes: todas.sessoes.filter((s) => s.ciclo === progresso.ciclo),
      progresso,
      bancoDeHoras: banco,
    });
  });
