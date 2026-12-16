import type { NextRequest } from 'next/server';
import { comMentorada, json } from '@/lib/app/acesso';
import { progressoDaMentoria } from '@/lib/notion/jornada';
import { bancoDeHoras } from '@/lib/notion/bancoDeHoras';
import { anosDosCiclos, sessoesPorCiclo } from '@/lib/notion/sessoesDaMentorada';
import { cicloDoApp } from '@/lib/app/vitrine';

/**
 * Aba Mentoria. Como na web, um ciclo só: o de agora. `todas` traz as sessões de
 * qualquer ciclo, para a lista que o app separa pelo ano da data de cada uma.
 */
export const GET = (request: NextRequest) =>
  comMentorada(request, async ({ mentorada }) => {
    const todas = await sessoesPorCiclo(mentorada);
    const ciclo = cicloDoApp(todas.ciclos);

    const [progresso, banco] = await Promise.all([
      progressoDaMentoria(mentorada, ciclo),
      bancoDeHoras(mentorada, ciclo),
    ]);

    return json({
      ciclos: progresso.ciclo ? [progresso.ciclo] : [],
      ciclo: progresso.ciclo,
      /** O ano de cada ciclo: é por ele que a web chama o ciclo. */
      anos: Object.fromEntries(anosDosCiclos(todas.sessoes, todas.ciclos)),
      sessoes: todas.sessoes.filter((s) => s.ciclo === progresso.ciclo),
      todas: todas.sessoes,
      progresso,
      bancoDeHoras: banco,
    });
  });
