/**
 * Uma das duas colunas do quadro de progresso: o que já foi e o que falta.
 *
 * Mora aqui, e não dentro da página, porque a prévia desenha o mesmo quadro
 * com dados de exemplo. Duas cópias do mesmo bloco discordariam no primeiro
 * ajuste, e a prévia é justamente o que a gente mostra para quem ainda não
 * entrou.
 */
export function ColunaDoProgresso({
  titulo,
  realizadas,
  aRealizar,
  rotuloRealizadas,
  rotuloARealizar,
}: {
  titulo: string;
  /** Texto já pronto nas horas ("7h30"), número nas sessões. */
  realizadas: number | string;
  aRealizar: number | string;
  rotuloRealizadas?: string;
  rotuloARealizar?: string;
}) {
  return (
    <div className="rounded-xl border border-borda bg-superficie-2 p-5">
      <p className="rotulo text-[12px] text-destaque">{titulo}</p>
      <div className="mt-4 flex items-end gap-8">
        <div>
          <p className="display text-4xl leading-none">{realizadas}</p>
          <p className="mt-1.5 text-xs text-texto-suave">
            {rotuloRealizadas ?? (realizadas === 1 ? 'realizada' : 'realizadas')}
          </p>
        </div>
        <div>
          <p className="display text-4xl leading-none text-texto-suave">{aRealizar}</p>
          <p className="mt-1.5 text-xs text-texto-suave">{rotuloARealizar ?? 'a realizar'}</p>
        </div>
      </div>
    </div>
  );
}
