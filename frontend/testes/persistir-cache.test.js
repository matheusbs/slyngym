// Cache de leituras guardado no aparelho: o que entra, o que volta e quando é descartado.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { chaves, criarClienteCache, TEMPO_FRESCO_MS } from '../src/cache.js';
import { IDADE_MAXIMA_MS, persistirCache, restaurarCache, serializarCache } from '../src/offline/persistirCache.js';

const comDados = async () => {
  const c = criarClienteCache();
  await c.fetchQuery({ queryKey: chaves.treinos, queryFn: async () => [{ id: 1, nome: 'Treino A' }] });
  await c.fetchQuery({ queryKey: chaves.treino(1), queryFn: async () => ({ id: 1, exercicios: [{ id: 5, series: 3 }] }) });
  return c;
};

describe('persistência do cache', () => {
  test('o que foi lido volta igual num cliente novo (como ao reabrir o app sem conexão)', async () => {
    const texto = serializarCache(await comDados());
    const novo = criarClienteCache();
    assert.equal(restaurarCache(novo, texto), true);
    assert.deepEqual(novo.getQueryData(chaves.treinos), [{ id: 1, nome: 'Treino A' }]);
    assert.deepEqual(novo.getQueryData(chaves.treino(1)).exercicios, [{ id: 5, series: 3 }]);
  });

  test('consultas com erro ou ainda sem resposta não são guardadas', async () => {
    const c = await comDados();
    await c.fetchQuery({ queryKey: chaves.tipos, queryFn: async () => { throw new Error('x'); }, retry: false }).catch(() => {});
    const novo = criarClienteCache();
    restaurarCache(novo, serializarCache(c));
    assert.equal(novo.getQueryData(chaves.tipos), undefined);
    assert.notEqual(novo.getQueryData(chaves.treinos), undefined);
  });

  test('cache velho demais, de outra versão ou estragado é ignorado', async () => {
    const c = await comDados();
    const agora = Date.now();
    const texto = serializarCache(c, agora);
    assert.equal(restaurarCache(criarClienteCache(), texto, agora + IDADE_MAXIMA_MS - 1000), true);
    assert.equal(restaurarCache(criarClienteCache(), texto, agora + IDADE_MAXIMA_MS + 1000), false);
    assert.equal(restaurarCache(criarClienteCache(), texto.replace('"versao":1', '"versao":99')), false);
    for (const ruim of [null, '', 'x{', '{}', '[]']) assert.equal(restaurarCache(criarClienteCache(), ruim), false, String(ruim));
  });

  test('o que voltou do aparelho já está velho: a tela mostra e busca de novo quando há rede', async () => {
    const novo = criarClienteCache();
    restaurarCache(novo, serializarCache(await comDados()), Date.now());
    assert.equal(novo.getQueryCache().find({ queryKey: chaves.treinos }).isStaleByTime(TEMPO_FRESCO_MS), false);   // recém-guardado
    const consulta = novo.getQueryCache().find({ queryKey: chaves.treinos });
    consulta.state.dataUpdatedAt -= 60_000;   // passou do prazo de frescor (30 s)
    assert.equal(consulta.isStaleByTime(TEMPO_FRESCO_MS), true);
  });

  test('grava depois que o cache muda (uma vez só para várias mudanças seguidas) e para ao desfazer', async () => {
    const c = criarClienteCache();
    const gravacoes = [];
    const parar = persistirCache(c, (t) => gravacoes.push(t), { esperaMs: 20 });
    await c.fetchQuery({ queryKey: chaves.tipos, queryFn: async () => [1] });
    await c.fetchQuery({ queryKey: chaves.exercicios, queryFn: async () => [2] });
    await new Promise((r) => setTimeout(r, 80));
    assert.equal(gravacoes.length, 1);
    const copia = criarClienteCache();
    restaurarCache(copia, gravacoes[0]);
    assert.deepEqual(copia.getQueryData(chaves.exercicios), [2]);
    parar();
    await c.fetchQuery({ queryKey: chaves.perfil, queryFn: async () => ({}) });
    await new Promise((r) => setTimeout(r, 60));
    assert.equal(gravacoes.length, 1);
  });
});
