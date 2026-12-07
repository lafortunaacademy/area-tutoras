import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quadrosDaSessao } from '../src/lib/app/sessao';
import type { BlocoSimples } from '../src/lib/notion/blocks';

const b = (tipo: string, texto: string, filhos: BlocoSimples[] = [], id = texto): BlocoSimples => ({ id, tipo, texto, filhos });

test('callout vazio vira campo novo; com parágrafo, edita o parágrafo', () => {
  const [anotacoes, resumo] = quadrosDaSessao([
    b('callout', 'Anotações'),
    b('callout', 'Resumo da sessão', [b('divider', ''), b('paragraph', 'feito', [], 'p1')]),
  ]);
  assert.deepEqual(anotacoes.itens, [{ id: 'Anotações', tipo: 'nova', texto: '', marcado: false }]);
  assert.deepEqual(resumo.itens, [{ id: 'p1', tipo: 'resposta', texto: 'feito', marcado: false }]);
});

test('a transcrição toma o nome do toggle e escreve no callout', () => {
  const [q] = quadrosDaSessao([b('callout', '', [b('toggle', 'Transcrição da sessão', [b('divider', '')])], 'c1')]);
  assert.equal(q.titulo, 'Transcrição da sessão');
  assert.deepEqual(q.itens.map((i) => [i.id, i.tipo]), [['c1', 'nova']]);
});

test('tarefas e gravação sempre existem, sem campo de texto', () => {
  const video = { ...b('video', ''), url: 'https://youtu.be/x' };
  const quadros = quadrosDaSessao([b('callout', 'Gravação', [video])]);
  assert.deepEqual(quadros.map((q) => [q.tipo, q.itens.length]), [['gravacao', 0], ['tarefas', 0]]);
  assert.equal(quadros[0].links[0].url, 'https://youtu.be/x');
});

test('página de dentro e tabela ficam para a plataforma', () => {
  const [pre, tabela] = quadrosDaSessao([b('child_page', 'Pré-sessão'), b('callout', 'Metas', [b('table', '')])]);
  assert.equal(pre.naWeb, true);
  assert.equal(tabela.naWeb, true);
  assert.equal(tabela.itens.length, 0);
});
