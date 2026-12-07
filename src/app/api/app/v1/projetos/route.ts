import type { NextRequest } from 'next/server';
import { comMentorada, json } from '@/lib/app/acesso';
import { normalizarId } from '@/lib/notion/carteira';
import { TUTORIA_REALIZADA } from '@/lib/notion/config';
import { projetosDaMentorada } from '@/lib/notion/projetos';
import { sessoesPorCiclo } from '@/lib/notion/sessoesDaMentorada';
import { nomesDasTutoras } from '@/lib/notion/tutora';

/** Card Projetos: os projetos da mentorada, com as tutoras e quantas tutorias já aconteceram. */
export const GET = (request: NextRequest) =>
  comMentorada(request, async ({ mentorada }) => {
    const [projetos, dados, nomes] = await Promise.all([
      projetosDaMentorada(mentorada.id),
      sessoesPorCiclo(mentorada),
      nomesDasTutoras(),
    ]);

    return json({
      projetos: projetos.map((p) => {
        const tutoras = new Map<string, { id: string; nome: string }>();
        for (const id of p.tutoraIds) {
          const nome = (nomes.get(id) ?? nomes.get(normalizarId(id)) ?? '').trim();
          if (nome && !tutoras.has(nome)) tutoras.set(nome, { id, nome });
        }
        return {
          id: p.id,
          nome: p.nome,
          area: p.area,
          status: p.status,
          corStatus: p.corStatus,
          descricao: p.descricao,
          inicio: p.inicio,
          fim: p.fim,
          planejadas: p.planejadas,
          tutoras: [...tutoras.values()],
          realizadas: dados.sessoes.filter(
            (s) => normalizarId(s.projetoId ?? '') === normalizarId(p.id) && s.status === TUTORIA_REALIZADA,
          ).length,
        };
      }),
    });
  });
