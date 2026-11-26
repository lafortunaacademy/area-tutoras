import Link from 'next/link';
import { ArrowLeft, Users } from 'lucide-react';
import { exigirAcessoAMentorada } from '@/lib/session';
import { exigirMentoradaDoModeloNovo } from '@/lib/notion/guard';
import { tutorasDoHub } from '@/lib/notion/hub';
import { AvisoNotion } from '@/components/AvisoNotion';
import { Bloco } from '@/components/area-mentorada/Bloco';
import { GaleriaTutoras } from '@/components/area-mentorada/GaleriaTutoras';
import { noHubDaCliente } from '@/lib/foraDoHub';

export const dynamic = 'force-dynamic';

/**
 * Página do cartão "Tutorias" da mentorada: o HUB de tutoras.
 *
 * O conteúdo das tutorias (pré-sessões, registros) fica na área das tutoras:
 * aqui ela conhece quem acompanha a mentoria.
 *
 * O cardápio não é mais uma lista à parte com todas as tutoras de uma vez. Ele
 * vive na página de cada uma, no controle, e aparece embaixo do mosaico quando
 * a mentorada escolhe alguém. Doze cardápios abertos ao mesmo tempo eram uma
 * parede de tabela que ninguém lia inteira.
 */
export default async function TutoriasPage({ params }: { params: Promise<{ mentoradaId: string }> }) {
  const { mentoradaId } = await params;
  const visitante = await exigirAcessoAMentorada(mentoradaId);
  const mentorada = await exigirMentoradaDoModeloNovo(mentoradaId);

  const tutoras = await tutorasDoHub().catch((e) => e as Error);

  return (
    <div className="mx-auto max-w-6xl">
      <Link
        href={`/mentoradas/${mentorada.id}`}
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-texto-suave transition hover:text-marca"
      >
        <ArrowLeft aria-hidden size={14} />
        {mentorada.nome}
      </Link>

      <h1 className="display text-3xl sm:text-4xl">Tutorias</h1>
      <p className="mt-1 mb-6 text-sm text-texto-suave">Conheça nosso HUB de tutoras.</p>

      <div className="space-y-4">
        <Bloco icone={Users} titulo="Tutorias do HUB">
          {tutoras instanceof Error ? (
            <AvisoNotion erro={tutoras} detalhar={visitante.admin} />
          ) : (
            <GaleriaTutoras tutoras={noHubDaCliente(tutoras)} />
          )}
        </Bloco>
      </div>
    </div>
  );
}
