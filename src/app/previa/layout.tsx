import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { BarraDeAreas, type ItemDaBarra } from '@/components/BarraDeAreas';
import { SECOES_DA_MENTORADA } from '@/lib/secoesDaArea';
import { AvisoDaPrevia } from './AvisoDaPrevia';

/**
 * A moldura da prévia: a mesma barra da área da mentorada, com dados de
 * exemplo e sem login.
 *
 * Existe para o desenho poder ser olhado sem entrar na área de uma mentorada
 * de verdade. Some em produção: `notFound` antes de qualquer coisa.
 *
 * A barra aponta para `/previa`, não para `/mentoradas`, então os itens do
 * menu navegam de verdade entre as telas da prévia.
 */
export const dynamic = 'force-dynamic';

export default function PreviaLayout({ children }: { children: React.ReactNode }) {
  if (process.env.NODE_ENV === 'production') notFound();

  return (
    <div className="flex min-h-dvh bg-fundo">
      <BarraDeAreas
        nome="Mentorada Exemplo"
        comAreas={false}
        base="/previa"
        secoesDaMentorada={SECOES_DA_MENTORADA}
        secoes={
          // As partes da área vêm direto, como na barra da mentorada.
          SECOES_DA_MENTORADA.map((sec) => {
            const base = `/previa${sec.rota ? `/${sec.rota}` : ''}`;
            return {
              href: base,
              base,
              rotulo: sec.rotulo,
              icone: sec.icone ?? 'membros',
              exato: !sec.rota,
              filhos: sec.filhos,
            } satisfies ItemDaBarra;
          })
        }
      />

      <main className="min-w-0 flex-1">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <Suspense fallback={null}>
            <AvisoDaPrevia>
              Prévia da área da mentorada. Os dados dela são de exemplo; o HUB de tutoras é o de verdade.
            </AvisoDaPrevia>
          </Suspense>

          {children}
        </div>
      </main>
    </div>
  );
}
