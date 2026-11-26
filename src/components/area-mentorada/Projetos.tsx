import { EtiquetaNotion } from '@/components/EtiquetaNotion';
import { FotoDaTutora } from '@/components/area-mentorada/FotoDaTutora';
import { tintaDaArea } from '@/lib/coresDasAreas';

export type ProjetoNaTela = {
  id: string;
  nome: string;
  area: string;
  status: string;
  corStatus: string;
  /** Com o id, para a foto do HUB aparecer junto do nome. */
  tutoras: { id: string; nome: string }[];
  realizadas: number;
  planejadas: number;
};

/**
 * Os projetos da mentorada, com o quanto já andou.
 *
 * O progresso é tutoria dada sobre tutoria prevista. Quando ninguém planejou
 * quantas seriam, a barra some e fica só a contagem: inventar um total faria
 * a barra mentir.
 */
export function Projetos({
  projetos,
  areas = [],
}: {
  projetos: ProjetoNaTela[];
  /**
   * As áreas do mapa, na ordem delas. Servem só para a etiqueta da área sair
   * na mesma cor que ela tem no mapa.
   */
  areas?: { nome: string }[];
}) {
  if (projetos.length === 0) {
    return <p className="py-6 text-center text-sm text-texto-suave">Nenhum projeto em andamento.</p>;
  }

  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {projetos.map((p) => (
        <li key={p.id} className="rounded-xl border border-borda bg-superficie p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h4 className="display text-[17px] leading-snug">{p.nome}</h4>
            {p.status ? <EtiquetaNotion texto={p.status} cor={p.corStatus} /> : null}
          </div>

          {p.area ? <EtiquetaDaArea area={p.area} areas={areas} /> : null}

          {p.tutoras.length > 0 ? (
            <ul className="mt-2.5 flex flex-wrap gap-1.5">
              {p.tutoras.map((t) => (
                <li
                  key={t.id}
                  className="flex items-center gap-1.5 rounded-full bg-marca-suave py-0.5 pr-2.5 pl-0.5 text-[11.5px] text-marca"
                >
                  <FotoDaTutora id={t.id} nome={t.nome} tamanho="size-5" />
                  {t.nome}
                </li>
              ))}
            </ul>
          ) : null}

          {p.planejadas > 0 ? (
            <div
              aria-hidden
              className="mt-3 h-2 overflow-hidden rounded-full bg-superficie-2"
              role="presentation"
            >
              <span
                className="block h-full rounded-full bg-marca"
                style={{ width: `${Math.min((p.realizadas / p.planejadas) * 100, 100)}%` }}
              />
            </div>
          ) : null}

          <p className="mt-2 text-xs text-texto-suave tabular-nums">
            {p.planejadas > 0
              ? `${p.realizadas} de ${p.planejadas} tutorias realizadas`
              : `${p.realizadas} ${p.realizadas === 1 ? 'tutoria realizada' : 'tutorias realizadas'}`}
          </p>
        </li>
      ))}
    </ul>
  );
}

/**
 * A área do projeto, na cor que ela tem no mapa do negócio.
 *
 * Fora do mapa (área que não existe lá, ou projeto sem área cadastrada) ela
 * volta a ser texto simples: inventar uma cor criaria uma área que o mapa não
 * tem.
 */
function EtiquetaDaArea({ area, areas }: { area: string; areas: { nome: string }[] }) {
  const tinta = tintaDaArea(areas, area);

  if (!tinta) return <p className="mt-1 text-[13px] text-texto-suave">{area}</p>;

  return (
    <p
      className="mt-1.5 inline-block rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium"
      style={{
        background: `var(--${tinta})`,
        color: `var(--${tinta}-texto)`,
        borderColor: 'color-mix(in oklab, var(--texto) 10%, transparent)',
      }}
    >
      {area}
    </p>
  );
}
