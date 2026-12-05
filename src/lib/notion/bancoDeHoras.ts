import 'server-only';
import { getPage } from './client';
import { normalizarId, type Mentorada } from './carteira';
import { MENTORADA, TUTORIA_REALIZADA } from './config';
import { numero } from './props';
import { sessoesPorCiclo, type SessaoDaLista } from './sessoesDaMentorada';
import { nomeCompletoDaArea } from '@/lib/coresDasAreas';

/**
 * O banco de horas com a Fernanda.
 *
 * Cada mentorada tem um total de horas no ano para os encontros com ela. O
 * saldo desce pelo que foi REALIZADO; o que está marcado aparece como
 * reservado, porque ainda pode mudar de tamanho ou não acontecer.
 *
 * A call SOS é a exceção combinada: acontece, é contada, e não tira hora do
 * banco.
 */
const TOTAL_PADRAO = 15;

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

export type BancoDeHoras = {
  total: number;
  usadas: number;
  agendadas: number;
  livres: number;
  sosUsados: number;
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

export async function bancoDeHoras(mentorada: Mentorada): Promise<BancoDeHoras> {
  const [dados, total] = await Promise.all([
    sessoesPorCiclo(mentorada).catch(() => null),
    totalDaMentorada(mentorada.id),
  ]);

  const encontros: EncontroAdvisor[] = (dados?.sessoes ?? [])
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

  return {
    total,
    usadas,
    agendadas,
    livres: Math.max(total - usadas - agendadas, 0),
    sosUsados: encontros.filter((e) => e.ehSos && e.realizado).length,
    encontros,
  };
}

/**
 * O total é por mentorada: o campo "Banco de horas" da página dela no
 * controle manda, e quem não tem o campo preenchido fica no padrão de 15h.
 */
async function totalDaMentorada(mentoradaId: string): Promise<number> {
  const pagina = await getPage(normalizarId(mentoradaId)).catch(() => null);
  return (pagina && numero(pagina, MENTORADA.bancoDeHoras)) || TOTAL_PADRAO;
}

/** "1,5" vira "1h30". É assim que a mentorada lê o próprio saldo. */
export function emHoras(horas: number): string {
  const inteiras = Math.floor(horas);
  const minutos = Math.round((horas - inteiras) * 60);
  if (!minutos) return `${inteiras}h`;
  return inteiras ? `${inteiras}h${String(minutos).padStart(2, '0')}` : `${minutos} min`;
}
