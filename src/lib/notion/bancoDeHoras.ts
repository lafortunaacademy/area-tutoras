import 'server-only';
import { getPage } from './client';
import { normalizarId, type Mentorada } from './carteira';
import { MENTORADA, TUTORIA_REALIZADA } from './config';
import { numero } from './props';
import { sessoesPorCiclo, type SessaoDaLista } from './sessoesDaMentorada';
import { nomeCompletoDaArea } from '@/lib/coresDasAreas';
import { porQuantidade, SOS_NO_ANO, temSos, type Produto } from '@/lib/produto';
import { produtoDaMentorada } from './produtoDaCliente';

/**
 * O banco de horas com a Fernanda.
 *
 * Cada mentorada tem um total de horas no ano para os encontros com ela. O
 * saldo desce pelo que foi REALIZADO; o que está marcado aparece como
 * reservado, porque ainda pode mudar de tamanho ou não acontecer.
 *
 * A call SOS é a exceção combinada: são quatro no ano, contadas uma a uma e
 * não pelo relógio, e nenhuma tira hora do banco. Ela é da My Partner, nas
 * duas versões; na Pronta e na Consultoria não existe.
 */
const TOTAL_PADRAO = 15;

/**
 * O ano em que o combinado virou banco de horas.
 *
 * Antes dele valia a quantidade, como com as tutoras: um número de encontros
 * de cada tipo por ano, sem contar o relógio. Um ciclo antigo precisa continuar
 * sendo lido pela regra dele, senão a mentorada abre o ciclo de 2026 e vê horas
 * que ninguém combinou.
 */
const ANO_DAS_HORAS = 2027;

/**
 * Quantos encontros de cada tipo o ano tinha, antes do banco de horas. Valia
 * igual para todas as clientes.
 *
 * A Call SOS fica de fora de propósito: ela sempre foi à parte, sem cota.
 * Continua sendo contada, como já é no banco de horas, mas não ocupa vaga de
 * ninguém.
 */
const COTAS: { tipo: string; total: number }[] = [
  { tipo: 'Planejamento', total: 4 },
  { tipo: 'Check-in', total: 8 },
];

/** Quanto dura cada tipo de encontro, quando o controle não diz. */
const DURACAO: Record<string, number> = {
  planejamento: 2,
  criação: 1.5,
  criacao: 1.5,
  'criação estratégica': 1.5,
  'check-in': 1,
  checkin: 1,
  'call sos': 0.5,
  sos: 0.5,
};

const SOS = 'call sos';

export type EncontroAdvisor = {
  id: string;
  nome: string;
  tipo: string;
  data: string | null;
  previstas: number;
  realizadas: number | null;
  realizado: boolean;
  /** Não desconta do banco, só conta quantas foram usadas. */
  ehSos: boolean;
};

/** Uma linha do quadro de quantidade: "Planejamento, 2 de 4". */
export type Cota = {
  tipo: string;
  total: number;
  realizados: number;
  /** Marcados e ainda não realizados. Aparecem como reservados, não como feitos. */
  marcados: number;
};

export type BancoDeHoras = {
  /**
   * 'horas' de 2027 em diante; 'quantidade' nos ciclos anteriores.
   *
   * Na Pronta Para Fazer Dinheiro é sempre 'quantidade', em qualquer ano: lá
   * nunca houve banco de horas.
   */
  modo: 'horas' | 'quantidade';
  /** Em que produto a cliente está: é ele que escolhe a régua. */
  produto: Produto;
  /** O ciclo lido, e todos os que a mentorada tem. */
  ciclo: string;
  ciclos: string[];
  total: number;
  usadas: number;
  agendadas: number;
  livres: number;
  sosUsados: number;
  /**
   * Quantas calls SOS o combinado dá no ano. Zero em quem não tem, e zero nos
   * ciclos anteriores a 2027, quando a SOS existia mas sem número fechado: ali
   * vale a contagem do que aconteceu, sem total.
   */
  sosTotal: number;
  /** Só no modo 'quantidade'. */
  cotas: Cota[];
  encontros: EncontroAdvisor[];
};

/**
 * "1h30" vira 1.5. O controle escreve a duração como gente escreve, não como
 * número, então quem traduz é o app.
 */
export function horasDoTexto(texto: string): number | null {
  const limpo = texto.trim().toLowerCase();
  if (!limpo) return null;

  const min = /^(\d+)\s*min/.exec(limpo);
  if (min) return Number(min[1]) / 60;

  const comMinutos = /^(\d+)\s*h\s*(\d+)/.exec(limpo);
  if (comMinutos) return Number(comMinutos[1]) + Number(comMinutos[2]) / 60;

  const soHoras = /^(\d+(?:[.,]\d+)?)\s*h/.exec(limpo);
  if (soHoras) return Number(soHoras[1].replace(',', '.'));

  return null;
}

/**
 * Qual o tipo do encontro.
 *
 * O campo "Tipo de sessão" é novo e ainda está vazio na maior parte das
 * linhas. Enquanto não estiver preenchido, o nome da sessão responde: quem
 * escreveu "Check-in 3" ou "Planejamento" já disse o que era. O campo, quando
 * existe, sempre manda.
 */
export function tipoDoEncontro(s: Pick<SessaoDaLista, 'tipo' | 'sessao'>): string {
  if (s.tipo.trim()) return s.tipo.trim();

  const nome = s.sessao.toLowerCase();
  if (nome.includes('sos')) return 'Call SOS';
  if (nome.includes('check')) return 'Check-in';
  if (nome.includes('planejamento')) return 'Planejamento';
  if (nome.includes('criaç') || nome.includes('criac')) return 'Criação';
  if (nome.includes('tutoria')) return 'Tutoria';
  return '';
}

/**
 * O que o encontro é, na linha dos próximos encontros.
 *
 * Numa tutoria o tipo sozinho não informa nada, então vem a área junto:
 * "Tutoria | Comercial e vendas". A área sai da fórmula do controle, na
 * versão curta, e volta por extenso pelo nome que ela tem no mapa.
 *
 * Nos encontros com a Fernanda fica só o tipo (Check-in, Planejamento): ali a
 * fórmula devolve o nome dela, que repetiria a linha de baixo.
 */
export function assuntoDoEncontro(
  s: Pick<SessaoDaLista, 'tipo' | 'sessao' | 'tema'>,
  areas: { nome: string }[] = [],
): string {
  const tipo = tipoDoEncontro(s) || s.sessao;
  if (ehDoAdvisor(s)) return tipo;

  const area = s.tema.trim();
  if (!area || area.toLowerCase() === 'fernanda') return tipo;

  return `${tipo} | ${nomeCompletoDaArea(areas, area)}`;
}

/** É encontro com a Fernanda? Tutoria é das tutoras e não entra no banco. */
export function ehDoAdvisor(s: Pick<SessaoDaLista, 'tipo' | 'sessao'>): boolean {
  const tipo = tipoDoEncontro(s).toLowerCase();
  return Boolean(tipo) && tipo !== 'tutoria';
}

/** As horas previstas de um encontro: o que o controle diz, ou o padrão do tipo. */
export function horasPrevistas(s: Pick<SessaoDaLista, 'tipo' | 'sessao' | 'tempoPrevisto'>): number {
  const doControle = horasDoTexto(s.tempoPrevisto);
  if (doControle !== null) return doControle;
  return DURACAO[tipoDoEncontro(s).toLowerCase()] ?? 0;
}

/**
 * O ano a que um ciclo pertence: aquele em que cai a maior parte das sessões
 * dele. Ciclo sem data nenhuma é o ciclo que está começando, e segue a regra
 * nova.
 */
function anoDoCiclo(sessoes: { data: string | null }[]): number {
  const porAno = new Map<number, number>();
  for (const s of sessoes) {
    const ano = Number(s.data?.slice(0, 4));
    if (ano) porAno.set(ano, (porAno.get(ano) ?? 0) + 1);
  }
  if (porAno.size === 0) return ANO_DAS_HORAS;

  // Empate vai para o ano mais recente: um ciclo que atravessa a virada já
  // está vivendo a regra nova.
  return [...porAno.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0];
}

export async function bancoDeHoras(mentorada: Mentorada, cicloPedido?: string): Promise<BancoDeHoras> {
  const [dados, total, produto] = await Promise.all([
    sessoesPorCiclo(mentorada).catch(() => null),
    totalDaMentorada(mentorada.id),
    produtoDaMentorada(mentorada.mentoria, mentorada.produtoIds).catch(() => 'outro' as const),
  ]);

  // O banco é do ciclo, não da vida inteira: somar todos os ciclos contra um
  // total só fazia o combinado de um ano comer o do outro.
  const ciclos = dados?.ciclos ?? [];
  const ciclo = cicloPedido ?? ciclos[0] ?? '';
  const doCiclo = (dados?.sessoes ?? []).filter((s) => (s.ciclo || ciclo) === ciclo);

  const encontros: EncontroAdvisor[] = doCiclo
    .filter(ehDoAdvisor)
    .map((s) => {
      const tipo = tipoDoEncontro(s);
      const previstas = horasPrevistas(s);
      const realizado = s.status === TUTORIA_REALIZADA;
      return {
        id: s.id,
        nome: s.sessao || tipo,
        tipo,
        data: s.dataRealizada ?? s.dataPrevista,
        previstas,
        // Sem o lançamento da equipe, vale o previsto: melhor uma conta certa
        // por aproximação do que um encontro que não contou.
        realizadas: realizado ? (s.horasRealizadas ?? previstas) : s.horasRealizadas,
        realizado,
        ehSos: tipo.toLowerCase() === SOS,
      };
    })
    .sort((a, b) => (a.data ?? '9999').localeCompare(b.data ?? '9999'));

  const doBanco = encontros.filter((e) => !e.ehSos);
  const usadas = doBanco.filter((e) => e.realizado).reduce((t, e) => t + (e.realizadas ?? 0), 0);
  const agendadas = doBanco.filter((e) => !e.realizado).reduce((t, e) => t + e.previstas, 0);
  // A Pronta e a Consultoria não têm banco de horas em ano nenhum: ali o
  // combinado sempre foi a quantidade de sessões com a Fernanda. Nos outros
  // produtos continua valendo a régua do ano do ciclo.
  const modo =
    porQuantidade(produto) || anoDoCiclo(encontros) < ANO_DAS_HORAS ? 'quantidade' : 'horas';

  return {
    modo,
    produto,
    ciclo,
    ciclos,
    total,
    usadas,
    agendadas,
    livres: Math.max(total - usadas - agendadas, 0),
    sosUsados: encontros.filter((e) => e.ehSos && e.realizado).length,
    sosTotal: temSos(produto) && modo === 'horas' ? SOS_NO_ANO : 0,
    cotas:
      modo !== 'quantidade'
        ? []
        : porQuantidade(produto)
          ? cotasDoQueExiste(doBanco)
          : cotasDoCiclo(encontros),
    encontros,
  };
}

/**
 * As cotas da Pronta Para Fazer Dinheiro: saem do que existe no ciclo.
 *
 * Aqui não há uma tabela de combinado como a do ano antigo, então o total de
 * cada tipo é quantas sessões daquele tipo o controle tem no ciclo. A conta
 * responde "quantas já aconteceram, de quantas estão previstas", sem afirmar
 * um número que ninguém combinou.
 *
 * A call SOS não entra, pela mesma razão de sempre: já aparece à parte.
 */
function cotasDoQueExiste(encontros: EncontroAdvisor[]): Cota[] {
  const tipos: string[] = [];
  for (const e of encontros) {
    const tipo = e.tipo.trim() || 'Sessão';
    if (!tipos.includes(tipo)) tipos.push(tipo);
  }

  return tipos.map((tipo) => {
    const deste = encontros.filter((e) => (e.tipo.trim() || 'Sessão') === tipo);
    return {
      tipo,
      total: deste.length,
      realizados: deste.filter((e) => e.realizado).length,
      marcados: deste.filter((e) => !e.realizado).length,
    };
  });
}

/** As cotas do ano antigo, com o que já foi feito e o que está marcado. */
function cotasDoCiclo(encontros: EncontroAdvisor[]): Cota[] {
  return COTAS.map(({ tipo, total }) => {
    const deste = encontros.filter((e) => e.tipo.trim().toLowerCase() === tipo.toLowerCase());
    return {
      tipo,
      total,
      realizados: deste.filter((e) => e.realizado).length,
      marcados: deste.filter((e) => !e.realizado).length,
    };
  });
}

/**
 * O total é por mentorada: o campo "Banco de horas" da página dela no
 * controle manda, e quem não tem o campo preenchido fica no padrão de 15h.
 */
async function totalDaMentorada(mentoradaId: string): Promise<number> {
  const pagina = await getPage(normalizarId(mentoradaId)).catch(() => null);
  return (pagina && numero(pagina, MENTORADA.bancoDeHoras)) || TOTAL_PADRAO;
}

export { emHoras } from '@/lib/horas';
