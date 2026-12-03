// prepararOffline(): deixa no cache as telas principais e o detalhe de cada treino. O único dublê é o fetch.
import assert from 'node:assert/strict';
import { afterEach, describe, test } from 'node:test';

delete process.env.EXPO_PUBLIC_API_URL;
const { chaves, criarClienteCache } = await import('../src/cache.js');
const { prepararOffline } = await import('../src/offline/preparo.js');

const fetchOriginal = globalThis.fetch;
afterEach(() => { globalThis.fetch = fetchOriginal; });

function apiDeMentira(respostas, falhas = []) {
  const chamadas = [];
  globalThis.fetch = async (url) => {
    const caminho = new URL(url).pathname.replace('/api', '');
    chamadas.push(caminho);
    if (falhas.includes(caminho)) throw new TypeError('Failed to fetch');
    return { status: 200, ok: true, json: async () => respostas[caminho] ?? [] };
  };
  return chamadas;
}

describe('prepararOffline()', () => {
  test('guarda as telas principais e o detalhe de cada treino da lista', async () => {
    const chamadas = apiDeMentira({ '/treinos': [{ id: 1 }, { id: 2 }], '/treinos/1': { id: 1, exercicios: [] }, '/treinos/2': { id: 2, exercicios: [] } });
    const cliente = criarClienteCache();
    await prepararOffline(cliente);
    for (const chave of [chaves.treinar, chaves.treinos, chaves.tipos, chaves.exercicios, chaves.perfil, chaves.medidas, chaves.progressoes, chaves.historico(30), chaves.estatisticas(8)]) {
      assert.notEqual(cliente.getQueryData(chave), undefined, JSON.stringify(chave));
    }
    assert.deepEqual(cliente.getQueryData(chaves.treino(2)), { id: 2, exercicios: [] });
    assert.ok(chamadas.includes('/treinos/1') && chamadas.includes('/treinos/2'));
  });

  test('sem conexão não lança erro e não apaga o que já estava guardado', async () => {
    const cliente = criarClienteCache();
    cliente.setQueryData(chaves.treinos, [{ id: 9 }]);
    apiDeMentira({}, ['/treinos', '/perfil']);
    await prepararOffline(cliente);   // não deve rejeitar
    assert.deepEqual(cliente.getQueryData(chaves.treinos), [{ id: 9 }]);
  });

  test('o que ainda está fresco no cache não é buscado de novo', async () => {
    const cliente = criarClienteCache();
    cliente.setQueryData(chaves.treinos, []);
    const chamadas = apiDeMentira({});
    await prepararOffline(cliente);
    assert.ok(!chamadas.includes('/treinos'));
    assert.ok(chamadas.includes('/perfil'));
  });
});
