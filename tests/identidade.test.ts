import { test } from 'node:test';
import assert from 'node:assert/strict';
import { identificar, tokenDoCabecalho, type AcessoDoApp, type Dependencias } from '../src/lib/app/identidade';

const ana: AcessoDoApp = { email: 'ana@x.com', nome: 'Ana', notionPageId: 'pagina-da-ana' };
const bia: AcessoDoApp = { email: 'bia@x.com', nome: 'Bia', notionPageId: 'pagina-da-bia' };

const deps = (extra: Partial<Dependencias> = {}): Dependencias => ({
  emailDoToken: async (jwt) => ({ 'token-ana': 'Ana@X.com', 'token-bia': 'bia@x.com' })[jwt] ?? null,
  acessoDoEmail: async (email) => [ana, bia].find((a) => a.email === email) ?? null,
  ...extra,
});

test('extrai o token só de "Bearer x"', () => {
  assert.equal(tokenDoCabecalho('Bearer abc'), 'abc');
  assert.equal(tokenDoCabecalho('bearer abc'), 'abc');
  for (const ruim of [null, undefined, '', 'abc', 'Basic abc', 'Bearer', 'Bearer a b']) {
    assert.equal(tokenDoCabecalho(ruim), null);
  }
});

test('cada token entrega só a própria mentorada', async () => {
  assert.deepEqual(await identificar('Bearer token-ana', deps()), ana);
  assert.deepEqual(await identificar('Bearer token-bia', deps()), bia);
});

test('token inválido ou sem cabeçalho não entra', async () => {
  assert.equal(await identificar('Bearer falso', deps()), null);
  assert.equal(await identificar(null, deps()), null);
});

test('e-mail sem cadastro ativo não entra', async () => {
  const semCadastro = deps({ acessoDoEmail: async () => null });
  assert.equal(await identificar('Bearer token-ana', semCadastro), null);
});

test('falha ao conferir não vira "sem acesso"', async () => {
  const cai = deps({
    acessoDoEmail: async () => {
      throw new Error('NAO_CONSEGUI_CONFERIR_O_ACESSO');
    },
  });
  await assert.rejects(identificar('Bearer token-ana', cai));
});
