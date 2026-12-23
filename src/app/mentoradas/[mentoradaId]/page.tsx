import { Suspense } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { exigirAcessoAMentorada } from '@/lib/session';
import { exigirMentoradaDoModeloNovo } from '@/lib/notion/guard';
import { iniciais } from '@/lib/iniciais';

import {
  MedidoresCarregando,
  PRIMEIRA_FILEIRA,
  RestoCarregando,
  Saudacao,
} from '@/components/area-mentorada/inicio/TelaInicial';
import { SecaoAvaliacaoPendente, SecaoMedidores, SecaoResumo } from './secoes';

export const dynamic = 'force-dynamic';

/**
 * A tela inicial da mentorada: o resumo do momento dela.
 *
 * O detalhe de cada coisa mora nas outras duas páginas da área, "Mapa do
 * negócio" e "Seu processo de mentoria". Aqui ficam só as respostas que ela
 * procura ao abrir: o que vem a seguir, o que é dela fazer e como está o
 * negócio de relance.
 *
 * Cada seção carrega por conta própria (Suspense): o topo aparece na hora e
 * cada bloco entra quando a resposta dele chega, em vez de a página inteira
 * esperar pelo mais lento.
 */

export default async function AreaDaMentoradaPage({
  params,
}: {
  params: Promise<{ mentoradaId: string }>;
}) {
  const { mentoradaId } = await params;
  const visitante = await exigirAcessoAMentorada(mentoradaId);
  const mentorada = await exigirMentoradaDoModeloNovo(mentoradaId);

  // Quem está na Pronta Para Fazer Dinheiro ganha a capa em taupe. Com as duas
  // mentorias, vale a My Partner — mesma regra do valor da sessão.
  const mentoria = mentorada.mentoria.toLowerCase();
  const capaPpfd = mentoria.includes('pronta para fazer dinheiro') && !mentoria.includes('my partner');

  return (
    <div className="mx-auto max-w-6xl">
      <Link
        href="/mentoradas"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-texto-suave transition hover:text-marca lg:hidden"
      >
        <ArrowLeft aria-hidden size={14} />
        Mentoradas
      </Link>

      {/* Capa */}
      <div className="relative mb-16">
        {/* A estampa de monogramas da marca, montada a partir do "o sistema"
            do guia. Cores fixas: é a capa, não segue o tema. */}
        <div
          className="relative h-36 overflow-hidden rounded-2xl sm:h-44"
          style={
            capaPpfd
              ? { backgroundColor: '#af9b87', backgroundImage: 'url(/marca/estampa-ppfd.png)', backgroundSize: '120px 132px' }
              : { backgroundColor: '#4b3424', backgroundImage: 'url(/marca/estampa.png)', backgroundSize: '120px 132px' }
          }
        />

        <div className="absolute -bottom-12 left-6 size-24 overflow-hidden rounded-full border-4 border-fundo bg-marca-suave shadow-[var(--sombra)]">
          {mentorada.foto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={mentorada.foto} alt="" className="size-full object-cover" />
          ) : (
            <span className="display flex size-full items-center justify-center text-2xl text-marca">
              {iniciais(mentorada.nome)}
            </span>
          )}
        </div>
      </div>


      {/* A tela chega em três tempos. A saudação já está pronta aqui, sem
          pedir nada ao controle. Os medidores vêm logo atrás, com as leituras
          rápidas. O resto, que depende do mapa do negócio, entra por último —
          no lugar dele fica o desenho do bloco, não um vazio que parece
          defeito. */}
      <div className="space-y-4">
        <div className={PRIMEIRA_FILEIRA}>
          <Saudacao
            nome={mentorada.nome.split(' ')[0]}
            contrato={{ inicio: mentorada.contratoInicio, fim: mentorada.contratoFim }}
          />
          <Suspense fallback={<MedidoresCarregando />}>
            <SecaoMedidores mentorada={mentorada} />
          </Suspense>
        </div>

        {/* O convite a avaliar vem antes do resto: é a única coisa da tela
            que pede alguma coisa dela, e é por isso que fica em cima. Sem
            sessão pendente, nada aparece, nem o espaço reservado. */}
        {visitante.admin ? null : (
          <Suspense fallback={null}>
            <SecaoAvaliacaoPendente mentorada={mentorada} />
          </Suspense>
        )}

        <Suspense fallback={<RestoCarregando />}>
          <SecaoResumo mentorada={mentorada} />
        </Suspense>
      </div>
    </div>
  );
}

/** Espaço do bloco enquanto a seção chega: mesmo título, corpo pulsando. */
