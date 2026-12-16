/**
 * Em que produto a cliente está.
 *
 * O que muda conforme o produto é a régua dos encontros com a Fernanda:
 *
 * - My Partner: banco de horas. O que ela precisa saber é quanto tempo ainda
 *   tem, porque o combinado é em horas.
 * - Pronta Para Fazer Dinheiro: quantidade. Não existe banco de horas ali, e
 *   escrever horas numa tela dessas seria inventar um combinado que a cliente
 *   nunca teve. Vale a contagem das sessões com a Fernanda.
 *
 * ⚠️ A fonte deveria ser a coluna "Produto" do controle, mas em 15/12/2026 ela
 * está VAZIA nas 72 clientes da base, e nem aparece no esquema que a integração
 * enxerga. Enquanto ninguém a preencher, quem responde é "Mentoria", que é onde
 * a equipe vem escrevendo o produto desde sempre. Quando "Produto" estiver
 * preenchida, é esta função que passa a lê-la.
 */
export type Produto = 'partner' | 'ppfd' | 'outro';

export function produtoDaCliente(nome: string): Produto {
  const texto = (nome ?? '').toLowerCase();

  // Vale a palavra, não a edição. Em "Produtos La Fortuna" o mesmo produto
  // aparece como "My Partner 2023", "My Partner Sprint | 2026", "My Partner
  // Advisor 2027", "My Partner HUB 2027"; e a outra como "Pronta Para Fazer
  // Dinheiro | 2026", "Pronta Pra Fazer Dinheiro" e "Pronta 2026/2027". Casar
  // o nome inteiro deixaria metade de fora, então basta "pronta".
  //
  // Com as duas ao mesmo tempo vale a My Partner, como já valia no preço da
  // sessão e na cor da capa.
  if (texto.includes('my partner')) return 'partner';
  if (texto.includes('pronta')) return 'ppfd';
  return 'outro';
}
