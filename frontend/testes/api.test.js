import assert from 'node:assert/strict';
import { afterEach, describe, test } from 'node:test';

// A única dependência externa do cliente HTTP é o fetch: ele é substituído por um dublê.
delete process.env.EXPO_PUBLIC_API_TOKEN;
delete process.env.EXPO_PUBLIC_API_URL;
const { api, definirAoGravar } = await import('../src/api.js');

const fetchOriginal = globalThis.fetch;
afterEach(() => { globalThis.fetch = fetchOriginal; definirAoGravar(null); });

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

  test('os erros dizem se nem chegaram ao servidor (rede) ou qual foi o status: a fila offline decide por isso', async () => {
    globalThis.fetch = async () => { throw new TypeError('Failed to fetch'); };
    await assert.rejects(() => api.perfil(), { rede: true, status: null });
    globalThis.fetch = async () => { throw Object.assign(new Error('abortado'), { name: 'AbortError' }); };
    await assert.rejects(() => api.perfil(), { rede: true });
    responder(404, { erro: 'Treino não encontrado' });
    await assert.rejects(() => api.perfil(), { rede: false, status: 404, message: 'Treino não encontrado' });
    responder(503, null, { json: false });
    await assert.rejects(() => api.perfil(), { rede: false, status: 503 });
  });

  test('importarSessao envia o treino concluído offline para /sessoes/importar', async () => {
    const chamadas = responder(201, { id: 9 });
    await api.importarSessao({ origem_id: 'local-abc12345', treino_id: 1, series: [] });
    assert.equal(chamadas[0].method, 'POST');
    assert.equal(chamadas[0].url, 'http://localhost:3001/api/sessoes/importar');
    assert.equal(JSON.parse(chamadas[0].body).origem_id, 'local-abc12345');
  });

  test('a chamada leva um sinal de cancelamento (o tempo limite aborta a requisição)', async () => {
    const chamadas = responder(200, {});
    await api.perfil();
    assert.ok(chamadas[0].signal instanceof AbortSignal);
    assert.equal(chamadas[0].signal.aborted, false);
  });
  test('rotas novas: editar exercício, renomear treino, reordenar e estatísticas', async () => {
    let chamadas = responder(200, {});
    await api.atualizarExercicio(7, { nome: 'Supino 30°', grupo_muscular: 'Peito' });
    assert.equal(chamadas[0].url, 'http://localhost:3001/api/exercicios/7');
    assert.equal(chamadas[0].method, 'PUT');
    assert.deepEqual(JSON.parse(chamadas[0].body), { nome: 'Supino 30°', grupo_muscular: 'Peito' });

    chamadas = responder(200, {});
    await api.renomearTreino(3, 'Superiores pesado');
    assert.equal(chamadas[0].url, 'http://localhost:3001/api/treinos/3');
    assert.deepEqual(JSON.parse(chamadas[0].body), { nome: 'Superiores pesado' });

    chamadas = responder(204);
    assert.equal(await api.reordenarTreino(3, [5, 4, 6]), null);
    assert.equal(chamadas[0].url, 'http://localhost:3001/api/treinos/3/ordem');
    assert.deepEqual(JSON.parse(chamadas[0].body), { ids: [5, 4, 6] });

    chamadas = responder(200, {});
    await api.estatisticas();
    await api.estatisticas(12);
    assert.deepEqual(chamadas.map((c) => c.url), [
      'http://localhost:3001/api/sessoes/estatisticas?semanas=8',
      'http://localhost:3001/api/sessoes/estatisticas?semanas=12',
    ]);
  });

  test('avisa o cache só depois de gravação bem-sucedida (POST/PUT/DELETE), nunca em GET nem em erro', async () => {
    let avisos = 0;
    definirAoGravar(() => { avisos++; });
    responder(200, {});
    await api.perfil();
    assert.equal(avisos, 0);
    await api.salvarPerfil({ nome: 'Ana' });
    responder(204);
    await api.removerExercicio(1);
    responder(201, { id: 1 });
    await api.criarTipo({ nome: 'X' });
    assert.equal(avisos, 3);

    responder(409, { erro: 'em uso' });
    await assert.rejects(api.removerExercicio(1), /em uso/);
    globalThis.fetch = async () => { throw new TypeError('Failed to fetch'); };
    await assert.rejects(api.criarTipo({ nome: 'Y' }), /conectar/);
    assert.equal(avisos, 3);
  });
});
