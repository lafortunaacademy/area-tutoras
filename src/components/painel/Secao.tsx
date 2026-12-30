/** Um bloco da área inicial: o rótulo, a explicação e o conteúdo. */
export function Secao({ titulo, nota, children }: { titulo: string; nota?: string; children: React.ReactNode }) {
  return (
    <section className="mb-10">
      <h2 className="rotulo mb-1 text-[12px] text-texto-suave">{titulo}</h2>
      {nota ? <p className="mb-3 text-xs text-texto-suave">{nota}</p> : null}
      {!nota ? <div className="mb-3" /> : null}
      {children}
    </section>
  );
}

/** O lugar do bloco quando não há nada nele: a moldura fica, o vazio é dito. */
export function Vazio({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-xl border border-dashed border-borda px-4 py-6 text-center text-sm text-texto-suave">
      {children}
    </p>
  );
}
