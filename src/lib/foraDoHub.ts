import { ADVISOR } from '@/lib/notion/config';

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
  return tutoras.filter((t) => {
    const nome = t.nome.trim();
    // A Fernanda conduz a mentoria; tutoria é das tutoras. No mosaico ela
    // aparecia como mais uma opção de tutoria para marcar, que não é o que ela
    // faz — e as sessões com ela já têm lugar próprio, no processo de mentoria.
    if (nome.split(' ')[0].toLowerCase() === ADVISOR.toLowerCase()) return false;
    return !FORA_DO_HUB.some((r) => r.test(nome));
  });
}
