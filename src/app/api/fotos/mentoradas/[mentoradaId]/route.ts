import { type NextRequest } from 'next/server';
import { servirFoto } from '@/lib/fotos';
import { fotoDaMentorada } from '@/lib/notion/carteira';

/**
 * A foto de uma mentorada, pequena e com endereço que não expira.
 *
 * O retrato dela é o ícone da página no controle, e a URL que o Notion devolve
 * vale uma hora. Aqui o endereço é do app, então a foto não quebra com o tempo.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ mentoradaId: string }> }) {
  const { mentoradaId } = await params;
  return servirFoto(request, { id: mentoradaId, buscarOriginal: fotoDaMentorada });
}
