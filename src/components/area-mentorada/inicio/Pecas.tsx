import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

/**
 * As peças da tela inicial da mentorada.
 *
 * Só desenho: os dados chegam prontos. Separadas das seções que buscam no
 * controle por dois motivos. O primeiro é poder montar uma prévia com dados
 * de exemplo e olhar a tela sem precisar entrar na área de alguém. O segundo
 * é que o desenho desta tela muda muito mais do que a origem dos dados.
 *
 * O enquadramento aqui é mais leve do que no resto do sistema: sem cabeçalho
 * com ícone, sem borda em tudo. A tela inicial é para bater o olho, e cada
 * moldura a mais é uma coisa a mais para o olho atravessar antes do conteúdo.
 */

/**
 * O título de cada bloco, na fonte da marca.
 *
 * Em maiúscula minúscula tudo pesava igual e a tela ficava sem hierarquia: o
 * olho não tinha onde pousar. Um título de verdade dá o degrau entre "o que é
 * este bloco" e o conteúdo dele.
 */
export function Rotulo({ children }: { children: React.ReactNode }) {
  return <h2 className="display mb-3 text-xl italic text-marca">{children}</h2>;
}

export function Cartao({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-borda bg-superficie p-5 ${className}`}>{children}</div>;
}

/**
 * Um número grande e o que ele significa.
 *
 * O número vem na fonte da marca e no tamanho de um título, porque é ele que
 * a pessoa veio ler; o rótulo fica pequeno embaixo.
 */
export function Numero({ valor, rotulo, href }: { valor: string; rotulo: string; href?: string }) {
  const dentro = (
    <>
      <span className="display block text-3xl leading-none text-marca">{valor}</span>
      <span className="mt-1.5 block text-[12.5px] leading-snug text-texto-suave">{rotulo}</span>
    </>
  );

  const classe = 'block h-full rounded-xl bg-marca-suave px-4 py-3.5';

  return href ? (
    <Link href={href} className={`${classe} transition hover:brightness-95`}>
      {dentro}
    </Link>
  ) : (
    <div className={classe}>{dentro}</div>
  );
}

/**
 * Um medidor: a conta dentro do anel, a legenda ao lado.
 *
 * A conta vai no miolo porque é ali que o olho já está quando lê o desenho.
 * A legenda ao lado diz o que cada cor significa, com o número de cada parte:
 * sem isso o anel é bonito e mudo, e quem olha fica adivinhando se o escuro
 * é o que já foi ou o que falta.
 *
 * A parte cheia é sempre o que já foi, nos três.
 */
export function Medidor({
  preenchido,
  dentro,
  rotulo,
  legenda,
  href,
}: {
  /** De 0 a 100: a fatia já cumprida. */
  preenchido: number;
  /** A conta que vai no miolo, do jeito que se lê em voz alta: "5/12". */
  dentro: string;
  rotulo: string;
  /** A parte cheia primeiro, a vazia depois. */
  legenda: [string, string];
  href?: string;
}) {
  const miolo = (
    <span className="relative grid size-[5rem] shrink-0 place-items-center">
      <span
        aria-hidden
        className="absolute inset-0 rounded-full"
        style={{
          background: `conic-gradient(var(--marca) 0 ${preenchido}%, var(--marca-suave) ${preenchido}% 100%)`,
        }}
      />
      <span aria-hidden className="absolute inset-[0.72rem] rounded-full bg-superficie" />
      <span className="display relative text-[15px] leading-none text-marca tabular-nums">{dentro}</span>
    </span>
  );

  const dentroDoCartao = (
    <>
      {miolo}
      <span className="block min-w-0">
        <span className="block text-[12.5px] leading-snug font-medium">{rotulo}</span>
        <span className="mt-1.5 block space-y-0.5">
          {legenda.map((linha, i) => (
            <span key={linha} className="flex items-center gap-1.5 text-[11.5px] text-texto-suave">
              <span
                aria-hidden
                className="size-2 shrink-0 rounded-full"
                style={{
                  background: i === 0 ? 'var(--marca)' : 'var(--marca-suave)',
                  // A clara some no branco do cartão sem um contorno.
                  boxShadow: i === 0 ? undefined : 'inset 0 0 0 1px color-mix(in oklab, var(--marca) 25%, transparent)',
                }}
              />
              {linha}
            </span>
          ))}
        </span>
      </span>
    </>
  );

  const classe = 'flex items-center gap-3';

  return href ? (
    <Link href={href} className={`${classe} transition hover:opacity-80`}>
      {dentroDoCartao}
    </Link>
  ) : (
    <div className={classe}>{dentroDoCartao}</div>
  );
}

/** A data de um encontro, no quadradinho que o protótipo usa. */
export function DiaDoMes({ data }: { data: string | null }) {
  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const [, mes, dia] = (data ?? '').slice(0, 10).split('-');

  return (
    <span className="w-12 shrink-0 rounded-xl bg-marca-suave py-1.5 text-center">
      <span className="display block text-xl leading-none text-marca">{dia || '—'}</span>
      <span className="block text-[10px] text-texto-suave uppercase">{MESES[Number(mes) - 1] ?? ''}</span>
    </span>
  );
}

/** Uma barra de progresso fina, do jeito que o protótipo usa nos projetos. */
export function Barra({ porcentagem }: { porcentagem: number }) {
  return (
    <span aria-hidden className="mt-2 block h-2 overflow-hidden rounded-full bg-marca-suave">
      <span
        className="block h-full rounded-full bg-marca"
        style={{ width: `${Math.max(Math.min(porcentagem, 100), 0)}%` }}
      />
    </span>
  );
}

/**
 * Os dois convites do pé da tela.
 *
 * Ficavam em lugares diferentes: um botão pequeno ao lado do mapa e uma faixa
 * no fim. Juntos aqui, viram a mesma pergunta feita de dois jeitos — o que
 * fazer agora no negócio, e o que a La Fortuna é além da mentoria.
 *
 * O segundo fica sem destino enquanto o endereço do site não existir: um
 * convite que não leva a lugar nenhum frustra mais do que a falta dele.
 */
export function Convite({
  hubHref,
  universoHref,
  soHub = false,
  comHub = true,
}: {
  hubHref: string;
  universoHref?: string;
  /** Só o primeiro cartão, na largura inteira: fora da inicial o segundo sobra. */
  soHub?: boolean;
  /**
   * O HUB faz parte do produto dela?
   *
   * Para quem tem, o cartão é um atalho: "quer começar um projeto novo?". Para
   * quem não tem (Advisor, Consultoria), ele vira convite — o HUB existe, ela
   * ainda não faz parte, e a porta fica aberta.
   */
  comHub?: boolean;
}) {
  return (
    <div className={`grid gap-4 ${soHub ? '' : 'lg:grid-cols-2'}`}>
      <Link
        href={hubHref}
        className="group flex flex-wrap items-end justify-between gap-3 rounded-2xl bg-marca p-5 text-marca-contraste transition hover:opacity-95"
      >
        <span>
          <span className="display block text-xl">
            {comHub ? 'Quer começar um projeto novo?' : 'Conheça o nosso HUB de tutoras'}
          </span>
          <span className="mt-0.5 block text-sm opacity-80">
            {comHub
              ? 'Veja o que cada tutora entrega.'
              : 'Você ainda não faz parte do HUB. Veja o que cada tutora entrega.'}
          </span>
        </span>
        <span className="flex items-center gap-1.5 text-sm font-medium whitespace-nowrap">
          {comHub ? 'Hub de tutoras' : 'Conhecer'}
          <ArrowRight aria-hidden size={15} className="transition group-hover:translate-x-0.5" />
        </span>
      </Link>

      {soHub ? null : universoHref ? (
        <Link
          href={universoHref}
          className="group flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-borda bg-superficie p-5 transition hover:border-marca/40"
        >
          <span>
            <span className="display block text-xl">Quer conhecer mais da La Fortuna?</span>
            <span className="mt-0.5 block text-sm text-texto-suave">O universo por trás da mentoria.</span>
          </span>
          <span className="flex items-center gap-1.5 text-sm font-medium whitespace-nowrap text-marca">
            Quero
            <ArrowRight aria-hidden size={15} className="transition group-hover:translate-x-0.5" />
          </span>
        </Link>
      ) : (
        <div
          aria-disabled
          className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-dashed border-borda bg-superficie-2 p-5"
        >
          <span>
            <span className="display block text-xl text-texto-suave">Quer conhecer mais da La Fortuna?</span>
            <span className="mt-0.5 block text-sm text-texto-suave">O universo por trás da mentoria.</span>
          </span>
          <span className="text-sm font-medium whitespace-nowrap text-texto-suave">Em breve</span>
        </div>
      )}
    </div>
  );
}

