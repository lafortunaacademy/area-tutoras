/**
 * A página de uma sessão em quadros que o app sabe desenhar. As regras de o que
 * é campo de resposta são as de `FormularioPreSessao`: o app escreve exatamente
 * onde a web escreveria.
 */
import type { BlocoSimples } from '@/lib/notion/blocks';

/** `resposta`: parágrafo que já existe. `nova`: o id é o do callout, que ainda não tem onde escrever. */
export type ItemDaSessao = { id: string; tipo: 'resposta' | 'nova' | 'opcao'; texto: string; marcado: boolean };

export type Quadro = {
  id: string;
  tipo: 'texto' | 'tarefas' | 'gravacao';
  titulo: string;
  /** O que só se lê, um parágrafo por linha. */
  texto: string;
  itens: ItemDaSessao[];
  links: { titulo: string; url: string }[];
  /** Tem algo que só dá para ver ou preencher na plataforma. */
  naWeb: boolean;
};

const ehPergunta = (t: string) => /[?:]\s*$/.test(t.trim());
const ehTarefas = (t: string) => /^(tarefas|pr[óo]ximos passos)/i.test(t.trim());
const ehGravacao = (t: string) => /^grava[çc][ãa]o/i.test(t.trim());
const SO_NA_WEB = new Set(['child_page', 'child_database', 'table']);

const quadro = (id: string, titulo = '', tipo: Quadro['tipo'] = 'texto'): Quadro => ({
  id,
  tipo,
  titulo,
  texto: '',
  itens: [],
  links: [],
  naWeb: false,
});

/** Junta no quadro o que há para ler num bloco e dentro dele. */
function ler(q: Quadro, b: BlocoSimples, linhas: string[]) {
  if (SO_NA_WEB.has(b.tipo)) {
    q.naWeb = true;
    return;
  }
  if (b.url) q.links.push({ titulo: b.legenda || b.texto || '', url: b.url });
  else if (b.texto.trim()) {
    const item = b.tipo === 'bulleted_list_item' || b.tipo === 'numbered_list_item';
    linhas.push(item ? `• ${b.texto.trim()}` : b.texto.trim());
  }
  for (const f of b.filhos) ler(q, f, linhas);
}

function deCallout(b: BlocoSimples): Quadro {
  // A transcrição é um callout sem texto: o nome está no toggle dentro dele.
  const nome = b.texto.trim() ? b : b.filhos.find((f) => f.tipo === 'toggle');
  const titulo = nome?.texto.trim() ?? '';
  const tipo = ehTarefas(titulo) ? 'tarefas' : ehGravacao(titulo) ? 'gravacao' : 'texto';
  const q = quadro(b.id, titulo, tipo);
  const linhas: string[] = [];

  // Tarefas vêm da base dela, não do que está escrito no quadro.
  if (tipo === 'tarefas') return q;

  let temResposta = false;
  for (const f of b.filhos) {
    if (f === nome) {
      for (const dentro of f.filhos) ler(q, dentro, linhas);
    } else if (tipo === 'texto' && f.tipo === 'to_do') {
      temResposta = true;
      q.itens.push({ id: f.id, tipo: 'opcao', texto: f.texto, marcado: Boolean(f.marcado) });
    } else if (tipo === 'texto' && f.tipo === 'paragraph' && !ehPergunta(f.texto)) {
      temResposta = true;
      q.itens.push({ id: f.id, tipo: 'resposta', texto: f.texto, marcado: false });
    } else {
      temResposta ||= SO_NA_WEB.has(f.tipo);
      ler(q, f, linhas);
    }
  }
  if (tipo === 'texto' && !temResposta) q.itens.push({ id: b.id, tipo: 'nova', texto: '', marcado: false });
  q.texto = linhas.join('\n\n');
  return q;
}

export function quadrosDaSessao(blocos: BlocoSimples[]): Quadro[] {
  const quadros: Quadro[] = [];
  let solto: Quadro | null = null;

  for (const b of blocos) {
    if (b.tipo === 'callout') {
      quadros.push(deCallout(b));
      solto = null;
    } else if (b.tipo.startsWith('heading') || b.tipo === 'child_page') {
      solto = quadro(b.id, b.texto.trim());
      solto.naWeb = b.tipo === 'child_page';
      quadros.push(solto);
      if (solto.naWeb) solto = null;
    } else if (b.tipo !== 'divider') {
      if (!solto) quadros.push((solto = quadro(b.id)));
      const linhas = solto.texto ? [solto.texto] : [];
      ler(solto, b, linhas);
      solto.texto = linhas.join('\n\n');
    }
  }

  // O modelo pode não trazer estes dois; eles valem para toda sessão.
  if (!quadros.some((q) => q.tipo === 'tarefas')) quadros.push(quadro('tarefas', 'Tarefas', 'tarefas'));
  if (!quadros.some((q) => q.tipo === 'gravacao')) quadros.push(quadro('gravacao', 'Gravação', 'gravacao'));

  return quadros.filter((q) => q.tipo !== 'texto' || q.titulo || q.texto || q.itens.length || q.links.length || q.naWeb);
}
