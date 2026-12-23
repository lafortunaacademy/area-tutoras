import type { CampoMapa, ItemMapa } from '@/lib/notion/mentorada';

/**
 * Os campos da faixa de cima, nesta ordem.
 *
 * São os que a gente sabe que são curtos: uma data, um e-mail, uma idade, um
 * arroba, uma faixa de faturamento. Quatro cabem na primeira linha e os três
 * seguintes ficam embaixo, o que deixa a faixa proporcional ao retrato ao lado.
 *
 * Tudo o que não está aqui desce para os cartões, inclusive "origem dos
 * clientes": ela parece curta, mas vem com cinco ou seis canais separados por
 * vírgula e quebra a linha três vezes.
 */
const CURTOS = [
  'nascimento',
  'e-mail',
  'idade',
  'instagram',
  'tipo de entrega',
  'faturamento',
  'posicionamento',
];

/**
 * A data de nascimento vira aniversário: dia e mês, sem o ano.
 *
 * Quem olha o mapa quer saber quando mandar parabéns, e a idade já está no
 * campo ao lado. O ano só serve para a tutora fazer a conta de novo, e é o
 * tipo de dado que não precisa ficar na tela de todo mundo.
 */
function aniversario(valor: string): string {
  const iso = valor.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[3]}/${iso[2]}`;

  const escrito = valor.match(/(\d{1,2})[/\-.](\d{1,2})[/\-.]\d{2,4}/);
  if (escrito) return `${escrito[1].padStart(2, '0')}/${escrito[2].padStart(2, '0')}`;

  // Formato que eu não conheço fica como está: melhor mostrar a data inteira
  // do que esconder o campo ou mostrar pedaço errado.
  return valor;
}

/** O rótulo é escrito por elas no controle: compara sem acento e sem caixa. */
const ehOCampo = (nome: string, chave: string) =>
  nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .includes(
      chave
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase(),
    );

/**
 * Rede de segurança: campo curto com resposta de parágrafo desce também.
 *
 * Nada impede alguém de escrever a história da vida no campo "posicionamento".
 * O limite é folgado, para a faixa de cima só perder um campo quando a resposta
 * realmente não couber ali.
 */
const cabeNaFaixa = (valor: string) => valor.length <= 200 && !valor.includes('\n');

/**
 * O mapa é o retrato da mentorada: quem ela é, o que faz, para quem.
 *
 * Retrato à esquerda, dados à direita. Do lado direito os campos se separam em
 * dois ritmos: os curtos (idade, faturamento, tempo de atuação) em duas colunas,
 * porque são de bater o olho; os de texto corrido em cartões, porque é ela quem
 * escreve e a resposta tanto pode ter três palavras quanto doze linhas.
 *
 * Os cartões ficam numa coluna de jornal, não numa grade: em grade, a linha
 * inteira cresce até a resposta mais comprida e sobra um buraco embaixo de cada
 * resposta curta. Na coluna, cada cartão começa onde o anterior acabou.
 */
export function MapaDaCliente({
  item,
  nome,
  foto,
}: {
  item: ItemMapa;
  /** Nome da mentorada. O título da linha do mapa não serve: é preenchido por
      ela e costuma vir com qualquer coisa. */
  nome: string;
  /** A foto vem de fora: mora na área individual, não na base do mapa. */
  foto: string | null;
}) {
  const curtos = CURTOS
    .map((chave) => item.campos.find((c) => ehOCampo(c.nome, chave)))
    .filter((c): c is CampoMapa => Boolean(c) && cabeNaFaixa(c!.valor));

  const longos = item.campos.filter((c) => !curtos.includes(c));

  return (
    <div className="overflow-hidden rounded-xl border border-borda bg-superficie p-6">
      {/* Primeira faixa: retrato e os campos de bater o olho, lado a lado. O
          retrato estica até a altura da grade, então os dois terminam juntos. */}
      <div className="grid gap-6 sm:grid-cols-[minmax(130px,180px)_1fr] sm:gap-8">
        <Retrato nome={nome} foto={item.foto ?? foto} />

        {curtos.length > 0 ? (
          // Quatro em cima e três embaixo, em duas grades e não numa só: na
          // grade de quatro, a coluna fica estreita e "Faturamento mensal"
          // quebra em duas linhas, o que desalinha a faixa inteira. Em três, o
          // rótulo cabe numa linha e o texto fica colado nele.
          <div className="flex flex-col justify-center gap-5">
            <FaixaDeCampos campos={curtos.slice(0, 4)} colunas="lg:grid-cols-4" />
            {curtos.length > 4 ? (
              <FaixaDeCampos campos={curtos.slice(4)} colunas="lg:grid-cols-3" />
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Segunda faixa: as respostas longas, cada uma no seu cartão. Duas
          colunas no máximo: em três, o texto dela fica com quatro palavras por
          linha e ninguém lê. */}
      {longos.length > 0 ? (
        <div
          className={`gap-5 lg:columns-2 ${curtos.length > 0 ? 'mt-6 border-t border-borda pt-6' : 'mt-6'}`}
        >
          {longos.map((c) => (
            <CampoLongo key={c.nome} nome={c.nome} valor={c.valor} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Uma resposta longa, no cartão dela.
 *
 * `break-inside-avoid` é o que impede o cartão de ser cortado no meio quando a
 * coluna acaba: sem ele, metade da resposta aparece embaixo de uma coluna e
 * metade no alto da outra.
 */
function CampoLongo({ nome, valor }: { nome: string; valor: string }) {
  return (
    <section className="mb-5 break-inside-avoid rounded-xl bg-fundo px-5 py-4">
      <h4 className="rotulo text-[11px] [overflow-wrap:anywhere] text-destaque">{nome}</h4>
      <div className="mt-2 text-sm leading-relaxed [overflow-wrap:anywhere]">
        {escrito(nome, valor)}
      </div>
    </section>
  );
}

/**
 * O texto como ela escreveu, com as listas parecendo listas.
 *
 * Ela responde o formulário em tópicos, com bolinha ou travessão no começo da
 * linha. Jogado como texto corrido, o travessão fica solto na margem e a linha
 * que vira some no meio das outras. Aqui cada tópico ganha a sua bolinha e o
 * recuo pendurado, que é o que faz a lista ser lida como lista.
 */
function escrito(nome: string, valor: string): React.ReactNode {
  const linhas = valor.split('\n').map((l) => l.trim());
  const marcador = /^[•▪◦*\-–—]\s+/;
  const topicos = linhas.filter((l) => marcador.test(l)).length;

  if (topicos < 2) return <p className="whitespace-pre-line">{conteudo(nome, valor)}</p>;

  const blocos: React.ReactNode[] = [];
  let lista: string[] = [];
  const fecharLista = (chave: number) => {
    if (lista.length === 0) return;
    blocos.push(
      <ul key={`l${chave}`} className="ml-1 space-y-1">
        {lista.map((t, i) => (
          <li key={i} className="flex gap-2">
            <span aria-hidden className="mt-[0.45rem] size-1 shrink-0 rounded-full bg-destaque" />
            <span className="min-w-0">{t}</span>
          </li>
        ))}
      </ul>,
    );
    lista = [];
  };

  linhas.forEach((linha, i) => {
    if (marcador.test(linha)) {
      lista.push(linha.replace(marcador, ''));
      return;
    }
    fecharLista(i);
    if (linha) blocos.push(<p key={`p${i}`}>{linha}</p>);
  });
  fecharLista(linhas.length);

  return <div className="space-y-2">{blocos}</div>;
}

/** Uma linha da faixa de cima. */
function FaixaDeCampos({ campos, colunas }: { campos: CampoMapa[]; colunas: string }) {
  return (
    <dl className={`grid gap-x-6 gap-y-5 sm:grid-cols-2 ${colunas}`}>
      {campos.map((c) =>
        ehOCampo(c.nome, 'nascimento') ? (
          <Campo key={c.nome} nome="Aniversário" valor={aniversario(c.valor)} />
        ) : (
          <Campo key={c.nome} nome={c.nome} valor={c.valor} />
        ),
      )}
    </dl>
  );
}

function Campo({ nome, valor }: { nome: string; valor: string }) {
  return (
    // `min-w-0` + quebra em qualquer ponto: resposta longa sem espaço (um link,
    // um texto colado) ficava passando por cima da coluna do lado.
    <div className="min-w-0">
      <dt className="rotulo text-[11px] [overflow-wrap:anywhere] text-destaque">{nome}</dt>
      <dd className="mt-1 text-sm whitespace-pre-line [overflow-wrap:anywhere]">
        {conteudo(nome, valor)}
      </dd>
    </div>
  );
}

/** Instagram vira link; o resto é texto. */
function conteudo(nome: string, valor: string): React.ReactNode {
  if (!/instagram/i.test(nome)) return valor;

  const arroba = valor.trim().replace(/^@/, '');
  if (!arroba || /\s/.test(arroba)) return valor;

  return (
    <a
      href={`https://instagram.com/${encodeURIComponent(arroba)}`}
      target="_blank"
      rel="noreferrer"
      className="text-marca underline underline-offset-2"
    >
      @{arroba}
    </a>
  );
}

/**
 * Sempre um quadrado, seja qual for a foto.
 *
 * No Notion a imagem vem de qualquer proporção: retrato, paisagem, recorte
 * apertado. Deixar cada uma com a altura que tem desalinhava o cartão de cada
 * mentorada. Aqui o espaço é quadrado e a foto preenche pelo centro do topo,
 * que é onde está o rosto.
 *
 * Sem foto na base, o monograma segura o lugar — e mantém o desenho de pé em
 * vez de deixar um buraco cinza onde deveria ter um rosto.
 */
function Retrato({ nome, foto }: { nome: string; foto: string | null }) {
  if (foto) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={foto}
        alt={nome}
        className="aspect-square w-full rounded-xl border border-borda object-cover object-top"
      />
    );
  }

  const iniciais = nome
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div
      aria-hidden
      className="flex aspect-square w-full items-center justify-center rounded-xl bg-marca-suave"
    >
      <span className="display text-3xl text-marca">{iniciais}</span>
    </div>
  );
}
