import type { NextRequest } from 'next/server';
import { comMentorada, json } from '@/lib/app/acesso';
import { noHubDaCliente } from '@/lib/foraDoHub';
import { tutorasDoHub } from '@/lib/notion/hub';

/** Hub de tutoras, com `?area=` opcional para filtrar por especialidade. As fotos vêm de `/api/fotos/tutoras/{id}` (aceita o mesmo Bearer). */
export const GET = (request: NextRequest) =>
  comMentorada(request, async () => {
    const area = request.nextUrl.searchParams.get('area');
    const tutoras = noHubDaCliente(await tutorasDoHub());
    return json({
      tutoras: (area ? tutoras.filter((t) => t.especialidades.includes(area)) : tutoras).map((t) => ({
        id: t.id,
        nome: t.nome,
        especialidades: t.especialidades,
        topicos: t.topicos,
        temFoto: Boolean(t.foto || t.fotoDeReserva),
      })),
    });
  });
