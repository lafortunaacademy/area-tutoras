import Link from 'next/link';

/**
 * Botões de ano. O ano escolhido vai no endereço (?ano=2025), então o servidor
 * já desenha a página certa e o link pode ser compartilhado. Com um ano só, não
 * aparece nada.
 */
export function SeletorDeAno({
  anos,
  selecionado,
  caminho,
  parametro = 'ano',
  ancora,
  rotulo = (ano) => ano,
  mesmoComUm = false,
  etiqueta = 'Ano',
}: {
  anos: string[];
  selecionado: string;
  caminho: string;
  /** Nome do parâmetro no endereço; numa página com dois seletores eles precisam diferir. */
  parametro?: string;
  /** Seção para onde voltar depois de trocar (o id na página). */
  ancora?: string;
  rotulo?: (ano: string) => string;
  /** Mostra os botões mesmo quando só há um ano. */
  mesmoComUm?: boolean;
  /** O que os botões escolhem, para quem ouve a tela: "Ano", "Ciclo". */
  etiqueta?: string;
}) {
  if (anos.length === 0 || (anos.length < 2 && !mesmoComUm)) return null;

  return (
    <nav aria-label={etiqueta} className="flex flex-wrap items-center gap-1">
      {anos.map((ano) => (
        <Link
          key={ano}
          href={`${caminho}?${parametro}=${ano}${ancora ? `#${ancora}` : ''}`}
          scroll={false}
          aria-current={ano === selecionado ? 'page' : undefined}
          className={`rounded-lg px-3.5 py-1.5 text-sm tabular-nums transition ${
            ano === selecionado
              ? 'bg-marca font-medium text-marca-contraste'
              : 'border border-borda bg-superficie text-texto-suave hover:border-marca hover:text-texto'
          }`}
        >
          {rotulo(ano)}
        </Link>
      ))}
    </nav>
  );
}
