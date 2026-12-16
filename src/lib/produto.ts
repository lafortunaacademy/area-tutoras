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

export function produtoDaCliente(mentoria: string): Produto {
  const texto = (mentoria ?? '').toLowerCase();

  // Com as duas ao mesmo tempo vale a My Partner, como já valia no preço da
  // sessão e na cor da capa. Qualquer versão conta: 1.0, 2.0, Sprint.
  if (texto.includes('my partner')) return 'partner';
  if (texto.includes('pronta para fazer dinheiro')) return 'ppfd';
  return 'outro';
}
