// Cache de leituras: usa o QueryClient de verdade (sem react); o único dublê dos testes de frontend é o fetch.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { chaves, criarClienteCache, invalidarTudo, TEMPO_FRESCO_MS } from '../src/cache.js';

describe('cache de leituras', () => {
  test('segunda leitura da mesma chave vem do cache, sem chamar a API de novo', async () => {
    const cliente = criarClienteCache();
    let chamadas = 0;
    const buscar = async () => ({ n: ++chamadas });
    assert.deepEqual(await cliente.fetchQuery({ queryKey: chaves.exercicios, queryFn: buscar }), { n: 1 });
    assert.deepEqual(await cliente.fetchQuery({ queryKey: chaves.exercicios, queryFn: buscar }), { n: 1 });
    assert.equal(chamadas, 1);
  });

  test('chaves diferentes não se misturam (cada treino e cada exercício têm a sua)', async () => {
    const cliente = criarClienteCache();
    for (const id of [1, 2]) await cliente.fetchQuery({ queryKey: chaves.treino(id), queryFn: async () => id });
    assert.equal(cliente.getQueryData(chaves.treino(1)), 1);
    assert.equal(cliente.getQueryData(chaves.treino(2)), 2);
    assert.notDeepEqual(chaves.progressao(1), chaves.progressao(2));
    assert.notDeepEqual(chaves.historico(10), chaves.historico(30));
  });

  test('uma gravação invalida o cache todo, sem recarregar sozinha; a próxima leitura busca de novo', async () => {
    const cliente = criarClienteCache();
    let chamadas = 0;
    const buscar = async () => ++chamadas;
    await cliente.fetchQuery({ queryKey: chaves.tipos, queryFn: buscar });
    await cliente.fetchQuery({ queryKey: chaves.treinar, queryFn: buscar });
    assert.equal(cliente.getQueryCache().find({ queryKey: chaves.tipos }).isStale(), false);

    await invalidarTudo(cliente);
    assert.equal(chamadas, 2);   // nada foi recarregado
    assert.equal(cliente.getQueryCache().find({ queryKey: chaves.tipos }).isStale(), true);
    assert.equal(cliente.getQueryCache().find({ queryKey: chaves.treinar }).isStale(), true);

    assert.equal(await cliente.fetchQuery({ queryKey: chaves.tipos, queryFn: buscar }), 3);
    assert.equal(cliente.getQueryCache().find({ queryKey: chaves.tipos }).isStale(), false);
  });

  test('falha na busca não deixa dado velho passar por novo e é repassada a quem pediu', async () => {
    const cliente = criarClienteCache();
    await assert.rejects(
      cliente.fetchQuery({ queryKey: chaves.perfil, queryFn: async () => { throw new Error('Não foi possível conectar ao servidor'); }, retry: false }),
      /Não foi possível conectar/,
    );
    assert.equal(cliente.getQueryData(chaves.perfil), undefined);
  });

  test('o tempo de frescor é de 30 s', () => {
    assert.equal(TEMPO_FRESCO_MS, 30_000);
    assert.equal(criarClienteCache().getDefaultOptions().queries.staleTime, 30_000);
  });
});
