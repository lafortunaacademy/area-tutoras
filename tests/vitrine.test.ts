import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cicloDoApp, resultadosDoApp, secoesDaTutora, textoDaVisao } from '../src/lib/app/vitrine';
import type { BlocoSimples } from '../src/lib/notion/blocks';
import type { GestaoDeResultados } from '../src/lib/notion/gestao';

const b = (tipo: string, texto: string, filhos: BlocoSimples[] = []): BlocoSimples => ({ id: texto, tipo, texto, filhos });

test('lê a caixa Visão, mesmo dentro de colunas', () => {
  const blocos = [b('column_list', '', [b('column', '', [b('callout', 'Visão', [b('paragraph', 'um'), b('bulleted_list_item', 'dois')])])])];
  assert.equal(textoDaVisao(blocos), 'um\n\n• dois');
});

test('lê a Visão como cabeçalho solto, até o próximo título', () => {
  const blocos = [b('heading_2', 'Visão'), b('paragraph', 'um'), b('heading_2', 'Cardápio'), b('paragraph', 'fora')];
  assert.equal(textoDaVisao(blocos), 'um');
});

test('sem caixa Visão, não mostra nada', () => {
  assert.equal(textoDaVisao([b('callout', 'Cardápio', [b('paragraph', 'x')])]), '');
});

test('resultados: só o negócio, lucro com investimento e o melhor mês', () => {
  const mes = (ordem: number, categoria: string, faturamento: number, lucro: number) =>
    ({ ordem, ano: '2027', categoria, faturamento, lucroComInvestimento: lucro }) as GestaoDeResultados['meses'][number];
  const gestao = {
    anos: [{ ano: '2027', faturamento: 300, lucro: 120, percentualLucro: 0.4 }],
    meses: [mes(1, 'Negócio', 100, 40), mes(2, 'Negócio', 200, -5), mes(2, 'Pessoal', 999, 999)],
    trimestres: [],
    marcos: [],
  } as unknown as GestaoDeResultados;

  const r = resultadosDoApp(gestao, '2027');
  assert.equal(r.meses.length, 12);
  assert.deepEqual(r.meses[1], { rotulo: 'fev', faturamento: 200, lucro: -5 });
  assert.deepEqual(r.resumo, { faturamento: 300, lucro: 120, margem: 0.4, melhorMes: { rotulo: 'fev', valor: 200 } });
});

test('o ciclo é sempre um dos dela', () => {
  assert.equal(cicloDoApp(['Ciclo 2', 'Ciclo 1']), 'Ciclo 2');
  assert.equal(cicloDoApp(['Ciclo 2', 'Ciclo 1'], 'Ciclo 1'), 'Ciclo 1');
  assert.equal(cicloDoApp(['Ciclo 2', 'Ciclo 1'], 'Ciclo 5'), 'Ciclo 2');
});

test('as seções são as caixas da página, na ordem, sem as vazias', () => {
  const blocos = [
    b('heading_2', 'Visão'),
    b('paragraph', 'um'),
    b('divider', ''),
    b('column_list', '', [b('column', '', [b('callout', 'O que não é', [b('paragraph', 'dois')])])]),
    b('callout', 'Cardápio', [b('table', 'New database')]),
    b('callout', 'Duração típica da sessão\n1h30'),
  ];
  assert.deepEqual(secoesDaTutora(blocos), [
    { titulo: 'Visão', texto: 'um' },
    { titulo: 'O que não é', texto: 'dois' },
    { titulo: 'Duração típica da sessão', texto: '1h30' },
  ]);
});

test('linhas soltas viram tópicos; frases com ponto não', () => {
  const [lista, prosa] = secoesDaTutora([
    b('callout', 'O que não é', [b('paragraph', 'Não é isso\nNão é aquilo')]),
    b('callout', 'Sobre', [b('paragraph', 'Uma frase.\nOutra frase.')]),
  ]);
  assert.equal(lista.texto, '• Não é isso\n• Não é aquilo');
  assert.equal(prosa.texto, 'Uma frase.\nOutra frase.');
});

test('o cardápio sai da tabela: nome, detalhes e só as marcações com sim', () => {
  const linha = (celulas: string[]): BlocoSimples => ({ ...b('table_row', ''), celulas });
  const tabela = b('table', 'New database', [
    linha(['Tutoria', 'O que se trabalha', 'Individual', 'Time']),
    linha(['Guarda-roupa', 'Looks\nCores', 'sim', 'não']),
    linha(['', 'sem nome', 'sim', 'sim']),
  ]);
  assert.deepEqual(secoesDaTutora([b('callout', 'Cardápio', [tabela])]), [
    {
      titulo: 'Cardápio',
      texto: '',
      cardapio: [
        { nome: 'Guarda-roupa', detalhes: [{ titulo: 'O que se trabalha', texto: '• Looks\n• Cores' }], etiquetas: ['Individual'] },
      ],
    },
  ]);
});
