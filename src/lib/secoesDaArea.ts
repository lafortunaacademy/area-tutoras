/**
 * As partes da área da mentorada, e os nomes de ícone que a barra desenha.
 *
 * Mora fora dos componentes de propósito. Exportada de um componente
 * `'use client'`, a lista não chega ao servidor: quem a importasse de lá
 * receberia um atalho para o módulo do cliente, não o array — dava para passar
 * adiante como propriedade, mas não para percorrer. Aqui ela é dado comum, e
 * serve às duas pontas.
 */

/** Os ícones que a barra da esquerda sabe desenhar. */
export type NomeDeIcone =
  | 'configuracoes'
  | 'tutoras'
  | 'membros'
  | 'inicio'
  | 'mentoradas'
  | 'mapa'
  | 'processo'
  | 'hub'
  | 'avaliacoes';

/**
 * Atalho para uma parte da página da mentorada. `ancora` é o id da seção na
 * página; `rota` leva a uma subpágina (ex.: "gestao-de-resultados").
 */
export type SecaoMenu = {
  rotulo: string;
  ancora?: string;
  rota?: string;
  filhos?: SecaoMenu[];
  /** Pergunta no endereço, sem a "?" (ex.: "tutora=abc"), quando o bloco precisa de uma. */
  busca?: string;
  /** Usado quando a seção vira item de primeiro nível na barra da mentorada. */
  icone?: NomeDeIcone;
};

/**
 * No menu lateral, na barra da mentorada, na faixa de atalhos do celular e na
 * prévia. Uma lista só, para as quatro nunca discordarem.
 */
export const SECOES_DA_MENTORADA: SecaoMenu[] = [
  { rotulo: 'Início', icone: 'inicio' },
  {
    rotulo: 'Mapa do negócio',
    rota: 'mapa',
    icone: 'mapa',
    // Os blocos da página, na ordem em que aparecem nela. Só abrem no menu
    // quando a seção está aberta: fechada, a lista inteira seria um índice de
    // coisas que não estão na tela.
    filhos: [
      { rotulo: 'Mapa', rota: 'mapa', ancora: 'mapa' },
      { rotulo: 'Projetos', rota: 'mapa', ancora: 'projetos' },
      { rotulo: 'Planejamento', rota: 'mapa', ancora: 'planejamento' },
      { rotulo: 'Tarefas', rota: 'mapa', ancora: 'tarefas' },
      { rotulo: 'Marcos & Conquistas', rota: 'mapa', ancora: 'marcos' },
      { rotulo: 'Resultados', rota: 'mapa', ancora: 'faturamento' },
    ],
  },
  {
    rotulo: 'Sessões e tutorias',
    rota: 'processo',
    icone: 'processo',
    filhos: [
      { rotulo: 'Todas as sessões', rota: 'processo', ancora: 'sessoes' },
      { rotulo: 'Avaliações', rota: 'processo', ancora: 'avaliacoes' },
      { rotulo: 'Progresso da mentoria', rota: 'processo', ancora: 'progresso' },
    ],
  },
  // Os filhos do HUB são os nomes das tutoras, que vêm do controle: quem monta
  // a barra os pendura aqui na hora.
  { rotulo: 'HUB de tutoras', rota: 'tutorias', icone: 'hub' },
];
