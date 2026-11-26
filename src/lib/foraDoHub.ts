/**
 * Quem não aparece no HUB que a mentorada vê.
 *
 * É um ajuste de vitrine, não de cadastro: quem está aqui continua ativa no
 * controle, continua conduzindo tutoria e continua aparecendo em tudo o mais
 * que o app mostra à equipe. Some só da galeria da cliente.
 *
 * O caminho limpo, quando a saída for definitiva, é o status na base Tutoras:
 * aí ela sai de uma vez, sem nome escrito em código. Esta lista existe para o
 * meio do caminho, quando a decisão ainda não foi tomada lá.
 */
const FORA_DO_HUB = [/^tânia/i];

export function noHubDaCliente<T extends { nome: string }>(tutoras: T[]): T[] {
  return tutoras.filter((t) => !FORA_DO_HUB.some((r) => r.test(t.nome.trim())));
}
