import type { DadosDaTelaInicial } from '@/components/area-mentorada/inicio/TelaInicial';
import type { Cota } from '@/lib/notion/bancoDeHoras';

/**
 * Os dados de exemplo da prévia.
 *
 * Ficam num módulo só para as telas da prévia contarem a mesma história: a
 * mesma mentorada, as mesmas áreas, os mesmos projetos. Nada aqui vai para o
 * ar — a prévia inteira some em produção.
 */
// IDs de verdade na base de Tutoras: assim a prévia mostra as fotos do HUB.
export const FERNANDA = '3dd64a56-eca0-80ec-b9e8-dfa60b26354b';
export const ALLANA = '41064a56-eca0-8019-b9c7-f7b0bbded68e';
export const LUIZA = '3bb64a56-eca0-806f-9718-eac18d6ea6df';
export const THANA = '3bb64a56-eca0-80cb-8a5c-c2682e87e079';
export const CAROLINA = '3bb64a56-eca0-8044-9ebf-f26a43d866ce';
export const NADJIA = '3bb64a56-eca0-80b5-8355-f875a24ab82c';

export const EXEMPLO: DadosDaTelaInicial = {
  mentoradaId: 'exemplo',
  nome: 'Mentorada',
  contrato: { inicio: '2026-03-02', fim: '2027-03-01' },
  tutorias: { feitas: 5, total: 12 },
  horas: { rotulo: 'Horas com a Fernanda', dentro: '9/15', usado: 60, legenda: ['9h ocupadas', '6h livres'] },
  encontros: [
    { id: '1', tipo: 'Check-in', data: '2026-11-22', pessoas: [{ id: FERNANDA, nome: 'Fernanda' }] },
    { id: '2', tipo: 'Tutoria | Comercial e vendas', data: '2026-11-29', pessoas: [{ id: ALLANA, nome: 'Allana' }] },
    { id: '3', tipo: 'Planejamento', data: '2026-12-04', pessoas: [{ id: FERNANDA, nome: 'Fernanda' }] },
  ],
  tarefas: [
    { id: 't1', tarefa: 'Responder o questionário pré-sessão da Allana', origem: 'Aumentar vendas', feita: false },
    { id: 't2', tarefa: 'Listar os leads dos últimos 30 dias', origem: 'Tutoria com a Allana', feita: false },
    { id: 't3', tarefa: 'Enviar extrato do mês para a Nadjia', origem: 'Projeto Financeiro', feita: false },
    { id: 't4', tarefa: 'Gravar a rotina de uma semana', origem: 'Diminuir sobrecarga', feita: true },
  ],
  areas: [
    {
      id: 'a0',
      nome: 'Líder',
      largura: 'cheia',
      cenario: [
        'A empresária decide quase tudo sozinha e sente que o negócio para quando ela para.',
      ],
      gargalo: ['Falta tempo para pensar no negócio, porque o dia inteiro é operação.'],
      objetivos: ['Reservar duas manhãs por semana para trabalhar no negócio, não dentro dele.'],
      acoes: ['Bloquear a agenda de terça e quinta pela manhã'],
    },
    {
      id: 'a1',
      nome: 'Dinheiro',
      largura: 'terco',
      cenario: ['As contas da empresa e as pessoais saem da mesma conta.'],
      gargalo: ['Não dá para saber quanto sobra por mês.'],
      objetivos: ['Ter um fechamento mensal confiável', 'Definir um pró-labore com data'],
      acoes: ['Fechar novembro até dia 5'],
    },
    {
      id: 'a2',
      nome: 'Produto',
      largura: 'terco',
      cenario: ['A turma de janeiro já está desenhada e com datas.'],
      gargalo: [],
      objetivos: ['Entrar em janeiro com os módulos novos gravados'],
      acoes: ['Gravar os módulos novos em dezembro'],
    },
    {
      id: 'a3',
      nome: 'Posicionamento',
      largura: 'terco',
      cenario: ['A linha editorial foi definida com a Thana e está rodando.'],
      gargalo: [],
      objetivos: ['Manter a constância sem depender da empresária'],
      acoes: [],
    },
    {
      id: 'a4',
      nome: 'Comercial e vendas',
      largura: 'terco',
      cenario: ['Os leads chegam pelo conteúdo, mas não existe um caminho combinado até a venda.'],
      gargalo: ['Leads chegam e ninguém responde', 'Não existe follow-up'],
      objetivos: ['Ter um funil com responsável e prazo de resposta definidos'],
      acoes: ['Listar os leads dos últimos 30 dias', 'Combinar quem responde e em quanto tempo'],
    },
    {
      id: 'a5',
      nome: 'Processos e ferramentas',
      largura: 'terco',
      cenario: ['A rotina da semana existe na cabeça da empresária, não escrita.'],
      gargalo: ['Tudo passa por você'],
      objetivos: ['Tirar da empresária as decisões que o time pode tomar sozinho'],
      acoes: ['Gravar a rotina de uma semana'],
    },
    {
      id: 'a6',
      nome: 'Pessoas e liderança',
      largura: 'terco',
      cenario: [
        'A empresária tem uma equipe de seis pessoas, mas ainda centraliza a distribuição de tarefas, os feedbacks e a maioria das decisões operacionais.',
      ],
      gargalo: ['Ausência de uma liderança intermediária e pouca clareza sobre responsabilidades'],
      objetivos: ['Desenvolver autonomia da equipe e reduzir a dependência operacional da empresária'],
      acoes: ['Escrever a descrição da vaga'],
    },
  ],
  projetos: [
    {
      id: 'p1',
      nome: 'Aumentar vendas',
      area: 'Comercial e vendas',
      status: 'Em andamento',
      corStatus: 'blue',
      tutoras: [
        { id: ALLANA, nome: 'Allana' },
        { id: LUIZA, nome: 'Luíza Sales' },
        { id: THANA, nome: 'Thana' },
      ],
      realizadas: 1,
      planejadas: 3,
    },
    {
      id: 'p2',
      nome: 'Diminuir sobrecarga',
      area: 'Processos e ferramentas',
      status: 'Em andamento',
      corStatus: 'blue',
      tutoras: [
        { id: LUIZA, nome: 'Luíza Sales' },
        { id: CAROLINA, nome: 'Carolina Silva' },
      ],
      realizadas: 2,
      planejadas: 4,
    },
    {
      id: 'p3',
      nome: 'Projeto Financeiro Anual',
      area: 'Dinheiro',
      status: 'Concluído',
      corStatus: 'green',
      tutoras: [{ id: NADJIA, nome: 'Nadjia Hilgemann' }],
      realizadas: 2,
      planejadas: 2,
    },
  ],
};

/** Os objetivos do planejamento estratégico, para a prévia. */
export const OBJETIVOS = [
  {
    id: 'o1',
    objetivo: 'Faturar 80 mil por mês com a mentoria em grupo',
    status: 'Em andamento',
    trimestre: 'T1',
    mes: 'Março',
    pilar: 'Comercial e vendas',
    tutoria: 'Tutoria de funil',
    ano: '2027',
  },
  {
    id: 'o2',
    objetivo: 'Contratar uma pessoa para a operação',
    status: 'Não iniciado',
    trimestre: 'T1',
    mes: 'Fevereiro',
    pilar: 'Pessoas e liderança',
    tutoria: '',
    ano: '2027',
  },
  {
    id: 'o3',
    objetivo: 'Fechar o ano com o financeiro organizado',
    status: 'Concluído',
    trimestre: 'T4',
    mes: 'Dezembro',
    pilar: 'Dinheiro',
    tutoria: 'Tutoria financeira',
    ano: '2026',
  },
];

/** Os marcos da linha do tempo, para a prévia. */
export const MARCOS = [
  { id: 'm1', titulo: 'Primeira turma com 20 alunas', data: '2026-03-14' },
  { id: 'm2', titulo: 'Contratou a primeira assistente', data: '2026-06-02' },
  { id: 'm3', titulo: 'Mês de maior faturamento', data: '2026-09-28' },
  { id: 'm4', titulo: 'Separou as contas da empresa', data: '2026-11-10' },
];

const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** Faturamento e lucro de exemplo, para a prévia mostrar o gráfico com números. */
const FATURAMENTO = [38000, 42500, 61000, 47000, 52000, 58500, 44000, 69000, 81000, 73500, 64000, null];
const LUCRO = [9200, 11800, 21400, 12600, 15000, 19800, 10100, 25600, 33200, 27900, 21500, null];
const DESPESAS = [26300, 28200, 36100, 31900, 34500, 36200, 31400, 40100, 45300, 42600, 39200, null];
const INVESTIMENTO = [2500, 2500, 3500, 2500, 2500, 2500, 2500, 3300, 2500, 3000, 3300, null];

export const RESULTADOS = {
  ano: '2026',
  meses: MESES_CURTOS.map((rotulo, i) => ({
    rotulo,
    faturamento: FATURAMENTO[i],
    lucro: LUCRO[i],
    id: FATURAMENTO[i] === null ? undefined : `m${i + 1}`,
    despesas: DESPESAS[i],
    investimento: INVESTIMENTO[i],
  })),
  trimestres: [
    { rotulo: '1º tri', faturamento: 141500, lucro: 42400 },
    { rotulo: '2º tri', faturamento: 157500, lucro: 47400 },
    { rotulo: '3º tri', faturamento: 194000, lucro: 68900 },
    { rotulo: '4º tri', faturamento: 137500, lucro: 49400 },
  ],
  anos: [
    { rotulo: '2024', faturamento: 312000, lucro: 71000 },
    { rotulo: '2025', faturamento: 468000, lucro: 134000 },
    { rotulo: '2026', faturamento: 630500, lucro: 208100 },
  ],
  resumo: {
    faturamento: 630500,
    lucro: 208100,
    margem: 0.33,
    melhorMes: { rotulo: 'set', valor: 81000 },
  },
};

/** O banco de horas com a Fernanda, para a prévia. */
/**
 * Um encontro com a Fernanda, do jeito que o banco de horas lê.
 *
 * `realizadas` nulo é encontro que ainda não aconteceu: é o que separa a hora
 * gasta da hora reservada, e as duas pintam o anel de cores diferentes.
 */
function enc(id: string, nome: string, data: string, previstas: number, realizadas: number | null) {
  return {
    id,
    nome,
    tipo: nome.startsWith('Planejamento') ? 'Planejamento' : 'Check-in',
    data,
    previstas,
    realizadas,
    realizado: realizadas !== null,
    // A call SOS existe no controle e o app sabe ler; a prévia não usa nenhuma.
    ehSos: false,
  };
}

export const BANCO = {
  modo: 'horas' as const,
  // A prévia mostra uma cliente My Partner HUB: banco de horas, calls SOS e
  // HUB de tutoras, que é a área completa.
  produto: 'partner-hub' as const,
  ciclo: 'Ciclo 2',
  ciclos: ['Ciclo 2', 'Ciclo 1'],
  cotas: [] as Cota[],
  total: 15,
  usadas: 5,
  agendadas: 4,
  livres: 6,
  sosUsados: 1,
  sosTotal: 4,
  encontros: [
    enc('e1', 'Planejamento 2026', '2026-06-12', 2, 2),
    enc('e2', 'Check-in 1', '2026-07-24', 1, 1),
    enc('e3', 'Check-in 2', '2026-09-11', 1, 1),
    enc('e4', 'Check-in 3', '2026-10-02', 1, 1),
    enc('e5', 'Check-in 4', '2026-11-22', 1, null),
    enc('e6', 'Planejamento 2027', '2026-12-04', 2, null),
    enc('e7', 'Check-in 5', '2026-12-18', 1, null),
  ],
};

const COR = (i: number) => `var(--serie-${i})`;

/**
 * Quem conduziu as sessões já realizadas do ciclo.
 *
 * A Fernanda entra aqui como qualquer tutora: os check-ins e o planejamento
 * com ela são sessões realizadas, e deixá-la de fora fazia a conta da rosca
 * não bater com a lista de sessões logo abaixo.
 */
export const REALIZADAS = [
  { rotulo: 'Fernanda', total: 4, cor: COR(8) },
  { rotulo: 'Allana', total: 3, cor: COR(1) },
  { rotulo: 'Carolina Silva', total: 2, cor: COR(2) },
  { rotulo: 'Thana', total: 2, cor: COR(3) },
  { rotulo: 'Nadjia', total: 1, cor: COR(4) },
];

/**
 * As tutorias do ciclo por tutora, realizadas e a realizar juntas: é o que a
 * rosca da coluna das tutorias mostra na área de verdade.
 */
export const POR_TUTORA = [
  { rotulo: 'Allana', total: 4, cor: COR(1) },
  { rotulo: 'Carolina Silva', total: 3, cor: COR(2) },
  { rotulo: 'Thana', total: 3, cor: COR(3) },
  { rotulo: 'Nadjia', total: 2, cor: COR(4) },
];

/** O que ainda falta no ciclo, por tipo de encontro. */
export const A_REALIZAR = [
  { rotulo: 'Tutoria', total: 4, cor: COR(5) },
  { rotulo: 'Check-in', total: 2, cor: COR(6) },
  { rotulo: 'Planejamento', total: 1, cor: COR(7) },
];

/** As realizadas mês a mês, com a cor de cada tutora. */
export const POR_MES = [
  { rotulo: 'jun', porTutora: [{ rotulo: 'Allana', total: 1, cor: COR(1) }] },
  { rotulo: 'jul', porTutora: [{ rotulo: 'Thana', total: 1, cor: COR(3) }] },
  {
    rotulo: 'ago',
    porTutora: [
      { rotulo: 'Allana', total: 1, cor: COR(1) },
      { rotulo: 'Carolina Silva', total: 1, cor: COR(2) },
    ],
  },
  { rotulo: 'set', porTutora: [{ rotulo: 'Nadjia', total: 1, cor: COR(4) }] },
  {
    rotulo: 'out',
    porTutora: [
      { rotulo: 'Allana', total: 1, cor: COR(1) },
      { rotulo: 'Thana', total: 1, cor: COR(3) },
    ],
  },
  { rotulo: 'nov', porTutora: [{ rotulo: 'Carolina Silva', total: 1, cor: COR(2) }] },
];

/**
 * Sessões e tutorias do ciclo, para a prévia.
 *
 * Os números batem de propósito: as doze realizadas são as mesmas quatro da
 * Fernanda e oito das tutoras que as roscas mostram, e as sete que faltam são
 * as sete de "a realizar". Numa tela de demonstração, conta que não fecha é a
 * primeira coisa que alguém percebe.
 *
 * Fechadas: abrir cada linha leria o controle, que aqui não existe.
 */
const TUTORA: Record<string, { id: string; nome: string }> = {
  allana: { id: ALLANA, nome: 'Allana' },
  carolina: { id: CAROLINA, nome: 'Carolina Silva' },
  thana: { id: THANA, nome: 'Thana' },
  nadjia: { id: NADJIA, nome: 'Nadjia' },
  fernanda: { id: FERNANDA, nome: 'Fernanda' },
};

const MES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

const COR_DO_TIPO: Record<string, string> = {
  'Check-in': 'etiqueta-1',
  Tutoria: 'etiqueta-2',
  Planejamento: 'etiqueta-3',
};

/** Uma linha da lista de sessões, com o que se repete já preenchido. */
function ses(
  id: string,
  sessao: string,
  tipo: 'Check-in' | 'Tutoria' | 'Planejamento',
  quem: keyof typeof TUTORA,
  data: string,
  horas: number,
  feita: boolean,
  projetoId: string | null = null,
) {
  const t = TUTORA[quem];
  return {
    id,
    sessao,
    status: feita ? 'Realizada' : 'Agendar',
    corStatus: feita ? 'green' : 'yellow',
    data,
    realizada: feita,
    tutoras: [t.nome],
    tutoraIds: [t.id],
    equipe: [{ id: t.id, nome: t.nome }],
    ciclo: 'Ciclo 2',
    tipo,
    corTipo: COR_DO_TIPO[tipo],
    tema: tipo === 'Tutoria' ? sessao.split('|')[1]?.trim() ?? t.nome : t.nome,
    mesPrevisto: MES[Number(data.slice(5, 7)) - 1],
    dataPrevista: data,
    dataRealizada: feita ? data : null,
    tempoPrevisto: horas === 1.5 ? '1h30' : `${horas}h`,
    horasRealizadas: feita ? horas : null,
    projetoId,
  };
}

const SESSOES_FORA_DE_ORDEM = [
  // Com a Fernanda: o planejamento que abriu o ciclo e os check-ins.
  ses('f1', 'Planejamento 2026', 'Planejamento', 'fernanda', '2026-06-12', 2, true),
  ses('f2', 'Check-in 1', 'Check-in', 'fernanda', '2026-07-24', 1, true),
  ses('f3', 'Check-in 2', 'Check-in', 'fernanda', '2026-09-11', 1, true),
  ses('f4', 'Check-in 3', 'Check-in', 'fernanda', '2026-10-02', 1, true),
  ses('f5', 'Check-in 4', 'Check-in', 'fernanda', '2026-11-22', 1, false),
  ses('f6', 'Planejamento 2027', 'Planejamento', 'fernanda', '2026-12-04', 2, false),
  ses('f7', 'Check-in 5', 'Check-in', 'fernanda', '2026-12-18', 1, false),

  // As tutorias realizadas, uma por mês do gráfico de barras.
  ses('t1', 'Tutoria 1 | Comercial e vendas', 'Tutoria', 'allana', '2026-06-25', 1.5, true, 'p1'),
  ses('t2', 'Tutoria 2 | Posicionamento', 'Tutoria', 'thana', '2026-07-09', 1.5, true),
  ses('t3', 'Tutoria 3 | Comercial e vendas', 'Tutoria', 'allana', '2026-08-13', 1.5, true, 'p1'),
  ses('t4', 'Tutoria 4 | Processos', 'Tutoria', 'carolina', '2026-08-27', 1.5, true, 'p2'),
  ses('t5', 'Tutoria 5 | Financeiro', 'Tutoria', 'nadjia', '2026-09-24', 1.5, true),
  ses('t6', 'Tutoria 6 | Comercial e vendas', 'Tutoria', 'allana', '2026-10-15', 1.5, true, 'p1'),
  ses('t7', 'Tutoria 7 | Conteúdo', 'Tutoria', 'thana', '2026-10-29', 1.5, true),
  ses('t8', 'Tutoria 8 | Processos', 'Tutoria', 'carolina', '2026-11-06', 1.5, true, 'p2'),

  // E as que ainda vêm.
  ses('t9', 'Tutoria 9 | Conteúdo', 'Tutoria', 'thana', '2026-11-29', 1.5, false),
  ses('t10', 'Tutoria 10 | Comercial e vendas', 'Tutoria', 'allana', '2026-12-03', 1.5, false, 'p1'),
  ses('t11', 'Tutoria 11 | Processos', 'Tutoria', 'carolina', '2026-12-10', 1.5, false, 'p2'),
  ses('t12', 'Tutoria 12 | Financeiro', 'Tutoria', 'nadjia', '2026-12-17', 1.5, false),
];

/**
 * As notas de exemplo, para a coluna das estrelas ter o que mostrar: algumas
 * avaliadas, uma com comentário, e as outras em branco à espera.
 */
export const AVALIACOES_DE_EXEMPLO: Record<string, { nota: number; comentario: string }> = {
  t7: { nota: 5, comentario: 'Saí com o próximo passo escrito, que é o que eu mais precisava.' },
  t6: { nota: 4, comentario: '' },
  t5: { nota: 5, comentario: '' },
  f1: { nota: 5, comentario: '' },
};

/** A mesma ordem da área de verdade: o que vem primeiro em cima, pela data. */
export const SESSOES = [...SESSOES_FORA_DE_ORDEM].sort(
  (a, b) =>
    Number(a.realizada) - Number(b.realizada) ||
    (a.dataRealizada ?? a.dataPrevista ?? '').localeCompare(b.dataRealizada ?? b.dataPrevista ?? ''),
);

const semFoto = (id: string) => `/api/fotos/tutoras/${id}`;

/** As tutoras do HUB, para a prévia. */
export const TUTORAS = [
  {
    id: ALLANA,
    nome: 'Allana Souza',
    foto: semFoto(ALLANA),
    fotoDeReserva: semFoto(ALLANA),
    especialidades: ['Comercial e vendas', 'Processos'],
    legendaEntregaveis: 'Funil, rotina comercial e follow-up.',
    topicos: [],
  },
  {
    id: THANA,
    nome: 'Thana Barcellos',
    foto: semFoto(THANA),
    fotoDeReserva: semFoto(THANA),
    especialidades: ['Posicionamento', 'Conteúdo'],
    legendaEntregaveis: 'Linha editorial e presença digital.',
    topicos: [],
  },
  {
    id: CAROLINA,
    nome: 'Carolina Silva',
    foto: semFoto(CAROLINA),
    fotoDeReserva: semFoto(CAROLINA),
    especialidades: ['Processos', 'Pessoas e liderança'],
    legendaEntregaveis: 'Rotina, delegação e time.',
    topicos: [],
  },
  {
    id: NADJIA,
    nome: 'Nadjia Hilgemann',
    foto: semFoto(NADJIA),
    fotoDeReserva: semFoto(NADJIA),
    especialidades: ['Dinheiro'],
    legendaEntregaveis: 'Fechamento mensal, precificação e pró-labore.',
    topicos: [],
  },
];

/** O cardápio de entregas, para a prévia. */
export const CARDAPIO = [
  {
    id: ALLANA,
    nome: 'Allana Souza',
    foto: semFoto(ALLANA),
    especialidades: ['Comercial e vendas'],
    entregas: [
      {
        id: 'e1',
        nome: 'Desenho do funil de vendas',
        categorias: ['Comercial'],
        online: true,
        presencial: false,
        comAMentorada: true,
        comOTime: true,
        horas: 1.5,
      },
      {
        id: 'e2',
        nome: 'Rotina de follow-up',
        categorias: ['Comercial'],
        online: true,
        presencial: false,
        comAMentorada: false,
        comOTime: true,
        horas: 1,
      },
    ],
  },
  {
    id: THANA,
    nome: 'Thana Barcellos',
    foto: semFoto(THANA),
    especialidades: ['Posicionamento'],
    entregas: [],
  },
  {
    id: CAROLINA,
    nome: 'Carolina Silva',
    foto: semFoto(CAROLINA),
    especialidades: ['Processos'],
    entregas: [],
  },
  {
    id: NADJIA,
    nome: 'Nadjia Hilgemann',
    foto: semFoto(NADJIA),
    especialidades: ['Dinheiro'],
    entregas: [
      {
        id: 'e3',
        nome: 'Fechamento mensal do financeiro',
        categorias: ['Financeiro'],
        online: true,
        presencial: false,
        comAMentorada: true,
        comOTime: false,
        horas: 1.5,
      },
      {
        id: 'e4',
        nome: 'Precificação da oferta',
        categorias: ['Financeiro'],
        online: true,
        presencial: true,
        comAMentorada: true,
        comOTime: false,
        horas: 2,
      },
    ],
  },
];
