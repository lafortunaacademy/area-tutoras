import { NextResponse } from 'next/server';
import type { Mentorada } from '@/lib/notion/carteira';
import { mentoradasDoModeloNovo } from '@/lib/notion/modelo';
import { tutorasDoHub } from '@/lib/notion/hub';
import { sessoesPorCiclo } from '@/lib/notion/sessoesDaMentorada';
import { progressoDaMentoria } from '@/lib/notion/jornada';
import { bancoDeHoras } from '@/lib/notion/bancoDeHoras';
import { mapaDoNegocio } from '@/lib/notion/mapaDoNegocio';
import { produtoDaMentorada } from '@/lib/notion/produtoDaCliente';

/**
 * Cronômetro temporário, só para medir a produção.
 *
 * Apagar assim que a medição acabar. Protegida pela mesma chave das rotinas,
 * então não abre nada da cliente a quem não a tem. Mede cada leitura isolada:
 * numa tela de verdade o React junta as repetidas, aqui não, de propósito —
 * é o custo de cada ida ao controle que se quer ver.
 */
export const dynamic = 'force-dynamic';

const cronometrar = async <T,>(nome: string, fn: () => Promise<T>) => {
  const t = Date.now();
  await fn().catch(() => null);
  return { nome, ms: Date.now() - t };
};

export async function GET(req: Request) {
  const url = new URL(req.url);
  if (url.searchParams.get('chave') !== process.env.CRON_SECRET) {
    return NextResponse.json({ erro: 'nao' }, { status: 401 });
  }
  const inicio = Date.now();
  const alvo = (url.searchParams.get('nome') ?? '').toLowerCase();

  const passos = [];
  const tCarteira = Date.now();
  const todas = await mentoradasDoModeloNovo().catch(() => [] as Mentorada[]);
  passos.push({ nome: 'carteira', ms: Date.now() - tCarteira });

  const m = todas.find((x: Mentorada) => x.nome.toLowerCase().includes(alvo)) ?? todas[0];
  if (!m) return NextResponse.json({ erro: 'sem mentorada', msTotal: Date.now() - inicio });

  passos.push(await cronometrar('tutorasDoHub', () => tutorasDoHub()));
  passos.push(await cronometrar('produtoDaMentorada', () => produtoDaMentorada(m.mentoria, m.produtoIds)));
  passos.push(await cronometrar('sessoesPorCiclo', () => sessoesPorCiclo(m)));
  passos.push(await cronometrar('progressoDaMentoria', () => progressoDaMentoria(m)));
  passos.push(await cronometrar('bancoDeHoras', () => bancoDeHoras(m)));
  passos.push(await cronometrar('mapaDoNegocio', () => mapaDoNegocio(m.id)));

  return NextResponse.json({ mentorada: m.nome, passos, msTotal: Date.now() - inicio });
}
