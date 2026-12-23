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
  extra,
}: {
  titulo: string;
  /** Texto já pronto nas horas ("7h30"), número nas sessões. */
  realizadas: number | string;
  aRealizar: number | string;
  rotuloRealizadas?: string;
  rotuloARealizar?: string;
  /**
   * Um terceiro número no mesmo quadro, quando o combinado tem uma conta que
   * não é a principal — as calls SOS ao lado das horas, por exemplo. Dentro do
   * quadro e não num cartão à parte: pendurado embaixo de uma coluna só, ele
   * desequilibrava a dupla.
   */
  extra?: { valor: string; rotulo: string };
}) {
  return (
    <div className="rounded-xl border border-borda bg-superficie-2 p-5">
      <p className="rotulo text-[12px] text-destaque">{titulo}</p>
      <div className="mt-4 flex flex-wrap items-end gap-8">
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
        {extra ? (
          <div className="border-l border-borda pl-8">
            <p className="display text-4xl leading-none text-texto-suave">{extra.valor}</p>
            <p className="mt-1.5 text-xs text-texto-suave">{extra.rotulo}</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
