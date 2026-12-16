import type { NextRequest } from 'next/server';
import { comMentorada, json } from '@/lib/app/acesso';
import { progressoDaMentoria } from '@/lib/notion/jornada';
import { bancoDeHoras } from '@/lib/notion/bancoDeHoras';
import { sessoesPorCiclo } from '@/lib/notion/sessoesDaMentorada';
import { tarefasDaMentorada } from '@/lib/notion/tarefas';
import { cicloDoApp } from '@/lib/app/vitrine';

/** Tudo o que a tela Início precisa, em um pedido só. */
export const GET = (request: NextRequest) =>
  comMentorada(request, async ({ acesso, mentorada }) => {
    const sessoes = await sessoesPorCiclo(mentorada);
    const ciclo = cicloDoApp(sessoes.ciclos);
    const [progresso, banco, tarefas] = await Promise.all([
      progressoDaMentoria(mentorada, ciclo),
      bancoDeHoras(mentorada, ciclo),
      tarefasDaMentorada(mentorada.id),
    ]);

    const proximas = sessoes.sessoes
      .filter((s) => !s.realizada && s.data)
      .sort((a, b) => (a.data ?? '').localeCompare(b.data ?? ''))
      .slice(0, 5);

    return json({
      nome: acesso.nome,
      mentoria: mentorada.mentoria,
      contratoInicio: mentorada.contratoInicio,
      contratoFim: mentorada.contratoFim,
      progresso,
      bancoDeHoras: banco,
      proximasSessoes: proximas,
      tarefasAbertas: (tarefas ?? []).filter((t) => !t.feita).slice(0, 5),
    });
  });
