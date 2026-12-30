/**
 * Em que produto a cliente está, e o que o produto muda na área dela.
 *
 * O produto é o gatilho de tudo o que a área mostra:
 *
 * - My Partner HUB: banco de horas com a Fernanda, as calls SOS e o HUB de
 *   tutoras. É a área completa, e é como as edições antigas da My Partner
 *   sempre funcionaram.
 * - My Partner Advisor: as mesmas horas e as mesmas calls SOS, sem o HUB. Ela
 *   não tem tutorias; o que tem são os encontros com a Fernanda ao longo do
 *   ano.
 * - Pronta Para Fazer Dinheiro: quantidade de sessões, não horas. Nunca houve
 *   banco de horas ali, e escrever horas numa tela dessas seria inventar um
 *   combinado que a cliente nunca teve. Tem HUB.
 * - Consultoria: quantidade, como a Pronta, sem calls SOS e sem HUB.
 *
 * A fonte é a relação "Produto atual" da área, que aponta para "Produtos La
 * Fortuna". Enquanto ninguém tiver ligado a cliente ao produto dela, responde
 * o campo "Mentoria", que é onde a equipe vem escrevendo isso desde sempre — e
 * que não distingue HUB de Advisor. Por isso a migração precisa ligar o
 * produto de cada uma: sem o vínculo, uma Advisor continua vendo o HUB.
 */
export type Produto = 'partner-hub' | 'partner-advisor' | 'ppfd' | 'consultoria' | 'outro';

/**
 * O nome do programa, como a casa o chama.
 *
 * Sem a edição e sem o ano: na lista de clientes o que interessa é qual
 * programa, não se é a turma de 2026 ou a de 2027.
 */
export const NOME_DO_PROGRAMA: Record<Produto, string> = {
  'partner-hub': 'My Partner HUB',
  'partner-advisor': 'My Partner Advisor',
  ppfd: 'Pronta Para Fazer Dinheiro',
  consultoria: 'Consultoria',
  outro: '',
};

export function produtoDaCliente(nome: string): Produto {
  const texto = (nome ?? '').toLowerCase();

  // Vale a palavra, não a edição. Em "Produtos La Fortuna" o mesmo produto
  // aparece como "My Partner 2023", "My Partner Sprint | 2026", "My Partner
  // Advisor 2027", "My Partner HUB 2027"; e a outra como "Pronta Para Fazer
  // Dinheiro | 2026", "Pronta Pra Fazer Dinheiro" e "Pronta 2026/2027". Casar
  // o nome inteiro deixaria metade de fora.
  //
  // A ordem importa: "My Partner Advisor 2027" também tem "my partner" no
  // nome, e é a palavra mais específica que manda.
  if (texto.includes('advisor')) return 'partner-advisor';
  if (texto.includes('consultoria')) return 'consultoria';

  // Com as duas ao mesmo tempo vale a My Partner, como já valia no preço da
  // sessão e na cor da capa.
  if (texto.includes('my partner')) return 'partner-hub';
  if (texto.includes('pronta')) return 'ppfd';
  return 'outro';
}

/**
 * O HUB de tutoras aparece na área dela?
 *
 * Quem não tem fica sem a contagem de tutorias e sem a aba de tutorias dentro
 * das sessões, e as partes da área perdem a palavra "tutoria": para ela a
 * mentoria inteira é com a Fernanda.
 *
 * O HUB em si continua no menu de todas. Para quem não o tem, ele é convite, e
 * a página é a mesma.
 *
 * Produto desconhecido ou sem vínculo cai no 'outro', e aí o HUB aparece. Isso
 * já não chega à cliente: desde dez/2026, quem está sem produto ligado não
 * pode ser liberada no administrativo, justamente para ninguém ver a área de
 * um programa que não comprou. O 'outro' sobrevive para a equipe, que abre a
 * área de qualquer uma para conferir.
 */
export const temHub = (produto: Produto): boolean =>
  produto !== 'partner-advisor' && produto !== 'consultoria';

/** A call SOS é combinado da My Partner, nas duas versões. */
export const temSos = (produto: Produto): boolean =>
  produto === 'partner-hub' || produto === 'partner-advisor';

/**
 * Como o trabalho se chama na tela dela.
 *
 * Consultoria não é mentoria, e a cliente que comprou consultoria não deve ler
 * "Progresso da mentoria" na própria área. É uma palavra só, mas é a palavra
 * do que ela contratou.
 */
export const comoSeChama = (produto: Produto): 'consultoria' | 'mentoria' =>
  produto === 'consultoria' ? 'consultoria' : 'mentoria';

/** Quantas calls SOS ela pode acionar no ano. */
export const SOS_NO_ANO = 4;

/**
 * O combinado é por quantidade de sessões, e não por horas?
 *
 * Na Pronta e na Consultoria sempre foi assim. Nas My Partner vale a régua do
 * ano do ciclo, que o banco de horas resolve.
 */
export const porQuantidade = (produto: Produto): boolean =>
  produto === 'ppfd' || produto === 'consultoria';

/**
 * A Consultoria Financeira cuida do dinheiro, e só.
 *
 * O mapa continua sendo o mesmo do controle, com todas as áreas escritas na
 * página dela; a área da cliente é que mostra apenas a do dinheiro, porque é
 * só nela que a Fernanda escreve quando o combinado é consultoria. Mostrar
 * Líder, Posicionamento e as outras vazias seria prometer um diagnóstico que
 * ninguém fez.
 */
export const soODinheiro = (produto: Produto): boolean => produto === 'consultoria';

/** O nome da parte no menu e na página: na consultoria, o mapa é do dinheiro. */
export const nomeDoMapa = (produto: Produto): string =>
  soODinheiro(produto) ? 'Mapa do dinheiro' : 'Mapa do negócio';
