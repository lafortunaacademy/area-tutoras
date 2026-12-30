import { Retrato } from '@/components/Retrato';
import { Secao, Vazio } from '@/components/painel/Secao';

/**
 * O resumo do time, na área inicial de quem administra.
 *
 * Não é relatório: é o que falta fazer. O que já tem dia marcado está na lista
 * de cima; aqui vem o que ninguém agendou ainda e quem está sem nada.
 */

export const MESES_DO_ANO = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

export type AAgendar = {
  id: string;
  sessao: string;
  ciclo: string;
  numeroDoMes: number;
  mentorada: string;
  foto: string | null;
  tutora: string;
};

export function ResumoDoTime({
  aAgendar,
  mesDeHoje,
  seguinte,
  maisAdiante,
  semMarcado,
  semLinha,
}: {
  aAgendar: AAgendar[];
  mesDeHoje: number;
  seguinte: number;
  maisAdiante: { nome: string; total: number }[];
  semMarcado: { id: string; nome: string; foto: string | null }[];
  semLinha: string[];
}) {
  const doMes = (n: number) => aAgendar.filter((t) => t.numeroDoMes === n);

  return (
    <>
      <Secao titulo="O que falta agendar" nota="Previstas no controle, com mês escrito e sem dia marcado.">
        {doMes(mesDeHoje).length === 0 && doMes(seguinte).length === 0 ? (
          <Vazio>Nada previsto para este mês nem para o que vem.</Vazio>
        ) : (
          <div className="space-y-4">
            {[mesDeHoje, seguinte].map((n) =>
              doMes(n).length === 0 ? null : (
                <div key={n}>
                  <p className="mb-2 text-xs text-texto-suave">
                    Em {MESES_DO_ANO[n - 1]} · {doMes(n).length}
                  </p>
                  <ul className="divide-y divide-borda overflow-hidden rounded-xl border border-borda bg-superficie">
                    {doMes(n).map((t) => (
                      <li key={t.id} className="flex items-center gap-3 px-5 py-3">
                        <Retrato nome={t.mentorada} foto={t.foto} tamanho="size-7" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{t.mentorada || 'sem mentorada'}</span>
                          <span className="block text-xs text-texto-suave">
                            {t.sessao}
                            {t.ciclo ? ` · ${t.ciclo}` : ''}
                          </span>
                        </span>
                        <span className={`shrink-0 text-xs ${t.tutora ? 'text-texto-suave' : 'text-parado'}`}>
                          {t.tutora || 'sem tutora'}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ),
            )}

            {maisAdiante.length > 0 ? (
              <p className="text-xs text-texto-suave">
                Mais adiante: {maisAdiante.map((m) => `${m.nome.slice(0, 3)} ${m.total}`).join(' · ')}
              </p>
            ) : null}
          </div>
        )}
      </Secao>

      <Secao
        titulo="Sem tutoria marcada"
        nota="Clientes ativas que não têm nenhuma tutoria com dia marcado daqui para a frente."
      >
        {semMarcado.length === 0 ? (
          <Vazio>Todas com tutoria marcada.</Vazio>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {semMarcado.map((m) => (
              <li
                key={m.id}
                className="flex items-center gap-2 rounded-full border border-borda bg-superficie py-1 pr-3 pl-1"
              >
                <Retrato nome={m.nome} foto={m.foto} tamanho="size-6" />
                <span className="text-[13px]">{m.nome}</span>
              </li>
            ))}
          </ul>
        )}

        {semLinha.length > 0 ? (
          <p className="mt-3 text-xs text-parado">
            Sem nenhuma tutoria criada no controle: {semLinha.join(', ')}.
          </p>
        ) : null}
      </Secao>
    </>
  );
}
