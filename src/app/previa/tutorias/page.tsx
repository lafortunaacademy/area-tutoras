import { Users } from 'lucide-react';
import { tutorasDoHub } from '@/lib/notion/hub';
import { Bloco } from '@/components/area-mentorada/Bloco';
import { GaleriaTutoras } from '@/components/area-mentorada/GaleriaTutoras';
import { noHubDaCliente } from '@/lib/foraDoHub';

/**
 * O HUB de tutoras na prévia.
 *
 * Aqui não há nada inventado: as tutoras são as de verdade, porque o HUB é
 * igual para todas as mentoradas e não depende de nenhuma em particular, e o
 * cardápio de cada uma sai da página dela no controle, quando alguém a escolhe
 * no mosaico.
 *
 * Esta tela inventava entregas para quem não tivesse nenhuma cadastrada na
 * base central. Deixou de precisar: o cardápio mora na página de cada tutora,
 * e quem ainda não escreveu o dela simplesmente não mostra tabela.
 */

export default async function PreviaDoHub() {
  const todas = await tutorasDoHub().catch(() => []);

  return (
    <div>
      <h1 className="display text-3xl italic sm:text-4xl">Tutorias</h1>
      <p className="mt-1 mb-6 text-sm text-texto-suave">Conheça nosso HUB de tutoras.</p>

      <Bloco icone={Users} titulo="Tutorias do HUB">
        <GaleriaTutoras tutoras={noHubDaCliente(todas)} />
      </Bloco>
    </div>
  );
}
