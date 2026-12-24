import { Suspense } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { exigirVisitante } from '@/lib/session';
import { todasAsAvaliacoes, type AvaliacaoDeAlguem } from '@/lib/avaliacoes';
import { mentoradasDoModeloNovo } from '@/lib/notion/modelo';
import { sessoesPorCiclo } from '@/lib/notion/sessoesDaMentorada';
import { normalizarId, type Mentorada } from '@/lib/notion/carteira';
import { AvisoNotion } from '@/components/AvisoNotion';
import { Retrato } from '@/components/Retrato';

export const dynamic = 'force-dynamic';

/**
 * As avaliações de todas as mentoradas, num lugar só.
 *
 * Moram aqui, e não dentro da área de cada cliente, porque o que elas
 * escrevem é assunto do time: é com a lista inteira na frente que dá para ver
 * como vai cada tutora e quais sessões caíram de nota. Dentro da área de uma
 * cliente, a opinião dela ficava a um clique da tela que ela mesma vê.
 *
 * Só quem administra entra. A cliente avalia na área dela e lê apenas o que
 * ela própria escreveu.
 */
export default async function AvaliacoesPage() {
  const visitante = await exigirVisitante();
  if (!visitante.admin) redirect(`/mentoradas/${visitante.mentoradaId}`);

  return (
    <div className="mx-auto max-w-6xl">
      <p className="text-[12px] tracking-[0.14em] text-texto-suave uppercase">Área das mentoradas</p>
      <h1 className="display mt-1 text-3xl sm:text-4xl">Avaliações</h1>
      <p className="mt-1 text-sm text-texto-suave">
        O que cada mentorada achou das sessões que já aconteceram. Só você e a Fernanda veem isto.
      </p>

      <Suspense fallback={<Carregando />}>
        <Conteudo detalharErro={visitante.admin} />
      </Suspense>
    </div>
  );
}

function Carregando() {
  return <div className="mt-8 h-64 animate-pulse rounded-2xl border border-borda bg-superficie" />;
}

/** "12 de setembro". O ano fica na coluna de cima, quando precisa. */
function diaEMes(iso: string | null): string {
  if (!iso) return '';
  const [ano, mes, dia] = iso.slice(0, 10).split('-');
  const MESES = [
    'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
    'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
  ];
  const nome = MESES[Number(mes) - 1];
  if (!nome) return '';
  const agora = String(new Date().getFullYear());
  return ano === agora ? `${Number(dia)} de ${nome}` : `${Number(dia)} de ${nome} de ${ano}`;
}

const media = (notas: number[]): string =>
  notas.length === 0 ? '—' : (notas.reduce((t, n) => t + n, 0) / notas.length).toFixed(1).replace('.', ',');

function Estrelas({ nota }: { nota: number }) {
  return (
    <p className="text-sm text-destaque" aria-label={`${nota} de 5`}>
      {'★'.repeat(nota)}
      <span className="text-texto-suave/40">{'★'.repeat(5 - nota)}</span>
    </p>
  );
}

/** O que cada avaliação virou na tela, com a sessão e a cliente já resolvidas. */
type NaTela = {
  avaliacao: AvaliacaoDeAlguem;
  mentorada: { id: string; nome: string; foto: string | null } | null;
  sessao: { titulo: string; data: string | null; quem: string[] } | null;
};

async function Conteudo({ detalharErro }: { detalharErro: boolean }) {
  let avaliacoes: AvaliacaoDeAlguem[];
  try {
    avaliacoes = await todasAsAvaliacoes();
  } catch (erro) {
    return (
      <div className="mt-8">
        <AvisoNotion erro={erro} detalhar={detalharErro} />
      </div>
    );
  }

  if (avaliacoes.length === 0) {
    return (
      <p className="mt-8 rounded-2xl border border-dashed border-borda px-6 py-12 text-center text-sm text-texto-suave">
        Ninguém avaliou nenhuma sessão ainda. Assim que uma sessão for marcada como realizada, a
        cliente recebe o convite para dar a nota na área dela.
      </p>
    );
  }

  const todas = await mentoradasDoModeloNovo().catch(() => [] as Mentorada[]);
  const porId = new Map(todas.map((m) => [normalizarId(m.id), m]));

  // Só as clientes que de fato avaliaram alguma coisa: o nome da sessão vem do
  // controle, e cada uma é uma leitura. Lendo só quem tem nota, a página custa
  // o tamanho da lista e não o do cadastro inteiro.
  const comNota = [...new Set(avaliacoes.map((a) => a.mentoradaId))]
    .map((id) => porId.get(id))
    .filter((m): m is Mentorada => Boolean(m));

  // De três em três, que é o limite por segundo do controle.
  const sessoes = new Map<string, { titulo: string; data: string | null; quem: string[] }>();
  for (let i = 0; i < comNota.length; i += 3) {
    const lote = await Promise.all(
      comNota.slice(i, i + 3).map((m) => sessoesPorCiclo(m).catch(() => null)),
    );
    for (const dados of lote) {
      for (const s of dados?.sessoes ?? []) {
        sessoes.set(normalizarId(s.id), {
          titulo: s.sessao || s.tipo,
          data: s.data,
          quem: s.tutoras.length > 0 ? s.tutoras : ['Fernanda'],
        });
      }
    }
  }

  const naTela: NaTela[] = avaliacoes.map((a) => {
    const m = porId.get(a.mentoradaId);
    return {
      avaliacao: a,
      mentorada: m ? { id: m.id, nome: m.nome, foto: m.foto } : null,
      sessao: sessoes.get(normalizarId(a.sessaoId)) ?? null,
    };
  });

  // A média de cada tutora, que é o ranking que a Fernanda pediu. Uma sessão
  // com duas tutoras conta para as duas: as duas estavam lá.
  const porTutora = new Map<string, number[]>();
  for (const { avaliacao, sessao } of naTela) {
    for (const nome of sessao?.quem ?? []) {
      porTutora.set(nome, [...(porTutora.get(nome) ?? []), avaliacao.nota]);
    }
  }
  const ranking = [...porTutora.entries()].sort(
    ([, a], [, b]) => b.reduce((t, n) => t + n, 0) / b.length - a.reduce((t, n) => t + n, 0) / a.length,
  );

  return (
    <>
      <div className="mt-8 grid gap-4 sm:grid-cols-[auto_1fr]">
        <div className="rounded-2xl border border-borda bg-superficie px-6 py-5">
          <p className="rotulo text-[11px] text-texto-suave">Média geral</p>
          <p className="display mt-1 text-4xl text-marca">{media(avaliacoes.map((a) => a.nota))}</p>
          <p className="mt-1 text-xs text-texto-suave">
            {avaliacoes.length === 1 ? '1 avaliação' : `${avaliacoes.length} avaliações`}
          </p>
        </div>

        {ranking.length > 0 ? (
          <div className="rounded-2xl border border-borda bg-superficie px-6 py-5">
            <p className="rotulo text-[11px] text-texto-suave">Média por tutora</p>
            <ul className="mt-3 space-y-2">
              {ranking.map(([nome, notas]) => (
                <li key={nome} className="flex items-baseline justify-between gap-4 text-sm">
                  <span className="min-w-0 truncate">{nome}</span>
                  <span className="flex shrink-0 items-baseline gap-2">
                    <span className="text-xs text-texto-suave">
                      {notas.length === 1 ? '1 nota' : `${notas.length} notas`}
                    </span>
                    <span className="font-medium">{media(notas)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      <div className="mt-4 divide-y divide-borda rounded-2xl border border-borda bg-superficie px-6">
        {naTela.map(({ avaliacao, mentorada, sessao }) => (
          <div key={`${avaliacao.mentoradaId}-${avaliacao.sessaoId}`} className="py-5">
            <div className="flex flex-wrap items-center gap-2">
              {mentorada ? (
                <Link
                  href={`/mentoradas/${mentorada.id}`}
                  className="flex min-w-0 items-center gap-2 text-sm hover:underline"
                >
                  <Retrato nome={mentorada.nome} foto={mentorada.foto} tamanho="size-6" />
                  <span className="min-w-0 truncate">{mentorada.nome}</span>
                </Link>
              ) : (
                <span className="text-sm text-texto-suave">Cliente fora da lista</span>
              )}
              <Estrelas nota={avaliacao.nota} />
            </div>

            <p className="mt-1.5 text-sm">
              {sessao?.titulo ?? 'Sessão que não está mais no controle'}
            </p>
            <p className="mt-0.5 text-xs text-texto-suave">
              {[diaEMes(sessao?.data ?? null), sessao?.quem.join(', ')].filter(Boolean).join(' · ')}
            </p>

            {avaliacao.comentario ? (
              <p className="mt-2 border-l-2 border-destaque/40 pl-3 text-sm text-texto-suave">
                {avaliacao.comentario}
              </p>
            ) : null}
          </div>
        ))}
      </div>
    </>
  );
}
