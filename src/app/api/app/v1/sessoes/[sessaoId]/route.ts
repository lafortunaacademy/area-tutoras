import type { NextRequest } from 'next/server';
import { comMentorada, json } from '@/lib/app/acesso';
import { quadrosDaSessao } from '@/lib/app/sessao';
import { responderNoBloco, type RespostaEmBloco } from '@/lib/notion/blocos';
import { normalizarId } from '@/lib/notion/carteira';
import { blocoDaSessao, conteudoDaSessao } from '@/lib/notion/sessoesDaMentorada';

type Contexto = { params: Promise<{ sessaoId: string }> };

/** O conteúdo de uma sessão. `conteudoDaSessao` confere que ela é desta mentorada. */
export const GET = (request: NextRequest, { params }: Contexto) =>
  comMentorada(request, async ({ mentorada }) => {
    const { sessaoId } = await params;
    const dados = await conteudoDaSessao(mentorada.id, normalizarId(sessaoId));
    if (!dados) return json({ erro: 'nao_encontrada' }, 404);

    const busca = new URLSearchParams({ sessao: dados.sessao.id });
    if (dados.sessao.ciclo) busca.set('ciclo', dados.sessao.ciclo);
    return json({
      quadros: quadrosDaSessao(dados.blocos),
      endereco: `https://cliente.lafortunaacademy.com.br/mentoradas/${mentorada.id}?${busca}#sessoes`,
    });
  });

/**
 * Grava uma resposta: `{ "acao": "texto" | "adicionar", "blocoId", "texto" }` ou
 * `{ "acao": "marcar", "blocoId", "marcado" }`. `blocoDaSessao` confere que o
 * bloco mora numa sessão desta mentorada.
 */
export const POST = (request: NextRequest, { params }: Contexto) =>
  comMentorada(request, async ({ mentorada }) => {
    const resposta = validar(await request.json().catch(() => null));
    if (!resposta) return json({ erro: 'pedido_invalido' }, 400);

    const { sessaoId } = await params;
    const bloco = await blocoDaSessao(mentorada.id, normalizarId(sessaoId), resposta.blocoId);
    if (!bloco) return json({ erro: 'nao_encontrada' }, 404);

    const id = await responderNoBloco(bloco, resposta);
    return id ? json({ id }) : json({ erro: 'pedido_invalido' }, 400);
  });

function validar(c: Record<string, unknown> | null): RespostaEmBloco | null {
  if (!c || typeof c.blocoId !== 'string' || !c.blocoId) return null;
  const blocoId = normalizarId(c.blocoId);
  if (c.acao === 'marcar' && typeof c.marcado === 'boolean') return { acao: 'marcar', blocoId, marcado: c.marcado };
  if ((c.acao === 'texto' || c.acao === 'adicionar') && typeof c.texto === 'string' && c.texto.length <= 20_000) {
    return { acao: c.acao, blocoId, texto: c.texto };
  }
  return null;
}
