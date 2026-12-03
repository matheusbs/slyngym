import assert from 'node:assert/strict';
import { afterEach, describe, test } from 'node:test';

// A única dependência externa do cliente HTTP é o fetch: ele é substituído por um dublê.
delete process.env.EXPO_PUBLIC_API_TOKEN;
delete process.env.EXPO_PUBLIC_API_URL;
const { api } = await import('../src/api.js');

const fetchOriginal = globalThis.fetch;
afterEach(() => { globalThis.fetch = fetchOriginal; });

// Devolve a resposta dada e guarda o que foi enviado em `chamadas`
function responder(status, corpo, { json = true } = {}) {
  const chamadas = [];
  globalThis.fetch = async (url, opcoes) => {
    chamadas.push({ url, ...opcoes });
    return {
      status,
      ok: status >= 200 && status < 300,
      json: async () => { if (!json) throw new SyntaxError('não é JSON'); return corpo; },
    };
  };
  return chamadas;
}

describe('cliente da API', () => {
  test('GET devolve o JSON da resposta', async () => {
    const chamadas = responder(200, { nome: 'Ana' });
    assert.deepEqual(await api.perfil(), { nome: 'Ana' });
    assert.equal(chamadas[0].url, 'http://localhost:3001/api/perfil');
    assert.equal(chamadas[0].method, 'GET');
  });

  test('envia corpo como JSON com o método certo', async () => {
    const chamadas = responder(201, { id: 1 });
    await api.criarExercicio({ nome: 'Supino', grupo_muscular: 'Peito' });
    assert.equal(chamadas[0].method, 'POST');
    assert.equal(chamadas[0].headers['Content-Type'], 'application/json');
    assert.deepEqual(JSON.parse(chamadas[0].body), { nome: 'Supino', grupo_muscular: 'Peito' });
  });

  test('sem token configurado não envia o cabeçalho Authorization', async () => {
    const chamadas = responder(200, {});
    await api.perfil();
    assert.equal(chamadas[0].headers.Authorization, undefined);
  });

  test('requisição sem corpo não manda body', async () => {
    const chamadas = responder(200, {});
    await api.ativarTipo(3);
    assert.equal(chamadas[0].method, 'PUT');
    assert.equal(chamadas[0].url, 'http://localhost:3001/api/tipos-treino/3/ativar');
    assert.equal(chamadas[0].body, undefined);
  });

  test('204 (sem conteúdo) vira null', async () => {
    responder(204, undefined, { json: false });
    assert.equal(await api.removerTreino(1), null);
  });

  test('erro da API vira Error com a mensagem do servidor', async () => {
    responder(409, { erro: 'Há um treino em andamento' });
    await assert.rejects(() => api.removerTreino(1), { message: 'Há um treino em andamento' });
  });

  test('erro sem JSON (ex.: página de proxy) mostra o status HTTP', async () => {
    responder(502, null, { json: false });
    await assert.rejects(() => api.perfil(), { message: 'Erro HTTP 502' });
    responder(500, {});
    await assert.rejects(() => api.perfil(), { message: 'Erro HTTP 500' });
  });

  test('servidor fora do ar vira mensagem legível', async () => {
    globalThis.fetch = async () => { throw new TypeError('Failed to fetch'); };
    await assert.rejects(() => api.perfil(), { message: 'Não foi possível conectar ao servidor' });
  });

  test('tempo esgotado vira mensagem própria', async () => {
    globalThis.fetch = async () => { throw Object.assign(new Error('abortado'), { name: 'AbortError' }); };
    await assert.rejects(() => api.perfil(), { message: 'O servidor demorou demais para responder' });
  });

  test('a chamada leva um sinal de cancelamento (o tempo limite aborta a requisição)', async () => {
    const chamadas = responder(200, {});
    await api.perfil();
    assert.ok(chamadas[0].signal instanceof AbortSignal);
    assert.equal(chamadas[0].signal.aborted, false);
  });
});
