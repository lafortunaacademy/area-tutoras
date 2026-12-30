import { test } from 'node:test';
import assert from 'node:assert/strict';
import { visaoDaMentora } from '../src/lib/app/mentora';

const carteira = [{ id: 'aa-1', nome: 'Bia' }, { id: 'bb2', nome: 'Ana' }, { id: 'cc3', nome: 'Outra' }];

test('só entram as mentoradas que ela atendeu, sem valores', () => {
  const visao = visaoDaMentora(
    [{ id: 's1', sessao: 'Check-in', status: 'Agendado', data: '2027-01-10', mentoradaIds: ['bb-2'], mentoria: 'My Partner' }],
    [
      { data: '2026-10-01', mentoradaIds: ['aa1'], mentoria: 'Antiga' },
      { data: '2026-11-01', mentoradaIds: ['aa1', 'bb2'], mentoria: 'Nova' },
    ],
    carteira,
  );
  assert.equal(visao.proximas[0].mentorada, 'Ana');
  assert.deepEqual(visao.mentoradas.map((m) => [m.nome, m.sessoes, m.ultima, m.mentoria]), [
    ['Ana', 1, '2026-11-01', 'Nova'],
    ['Bia', 2, '2026-11-01', 'Nova'],
  ]);
  assert.ok(!JSON.stringify(visao).includes('valor'));
});
