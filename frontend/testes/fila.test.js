// Fila offline: ordem, junção de ajustes, o que espera a rede e o que é recusado de vez. Funções puras: o envio é um dublê.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { enfileirar, novoId, processar, restaurarFila, serializarFila } from '../src/offline/fila.js';

const item = (id, itemId, dados) => ({ id, tipo: 'item', itemId, dados });
const carga = (id, itemId, kg) => ({ id, tipo: 'carga', itemId, dados: { carga_kg: kg } });
const sessao = (id, origem_id) => ({ id, tipo: 'sessao', origem_id, corpo: { treino_id: 1 } });
const erro = (propriedades) => Object.assign(new Error('falhou'), propriedades);

describe('enfileirar()', () => {
  test('mantém a ordem de chegada e não altera a fila recebida', () => {
    const f0 = [];
    const { fila: f1 } = enfileirar(f0, carga('a', 1, 20));
    const { fila: f2 } = enfileirar(f1, sessao('b', 'local-1'));
    assert.deepEqual(f2.map((o) => o.id), ['a', 'b']);
    assert.equal(f0.length, 0);
    assert.equal(f1.length, 1);
  });

  test('ajustes do mesmo exercício viram um só: o último valor de cada campo vence e a posição é a da primeira', () => {
    let fila = [item('a', 1, { series: 3, repeticoes: 10 }), carga('c', 1, 30)];
    const r = enfileirar(fila, item('b', 1, { series: 4 }));
    assert.equal(r.id, 'a');
    assert.deepEqual(r.fila.map((o) => o.id), ['a', 'c']);
    assert.deepEqual(r.fila[0].dados, { series: 4, repeticoes: 10 });
    fila = r.fila;
    assert.equal(enfileirar(fila, item('d', 2, { series: 5 })).fila.length, 3);   // outro exercício não se junta
  });

  test('cargas nunca se juntam (cada anotação é um registro) e a mesma sessão não entra duas vezes', () => {
    let { fila } = enfileirar([], carga('a', 1, 20));
    ({ fila } = enfileirar(fila, carga('b', 1, 25)));
    assert.equal(fila.length, 2);
    ({ fila } = enfileirar(fila, sessao('c', 'local-9')));
    const r = enfileirar(fila, sessao('d', 'local-9'));
    assert.equal(r.fila.length, 3);
    assert.equal(r.id, 'c');
  });
});

describe('processar()', () => {
  test('envia tudo em ordem e esvazia a fila', async () => {
    const enviados = [];
    const fila = [item('a', 1, {}), carga('b', 1, 20), sessao('c', 'x')];
    const r = await processar(fila, async (op) => { enviados.push(op.id); });
    assert.deepEqual(enviados, ['a', 'b', 'c']);
    assert.deepEqual(r.restante, []);
    assert.deepEqual(r.rejeitadas, []);
    assert.equal(r.interrompida, false);
  });

  test('sem rede: para na primeira falha e o resto continua na fila, na mesma ordem', async () => {
    const chamadas = [];
    const fila = [item('a', 1, {}), carga('b', 1, 20), sessao('c', 'x')];
    const r = await processar(fila, async (op) => { chamadas.push(op.id); if (op.id === 'b') throw erro({ rede: true }); });
    assert.deepEqual(chamadas, ['a', 'b']);   // o 'c' nem foi tentado
    assert.deepEqual(r.enviadas.map((o) => o.id), ['a']);
    assert.deepEqual(r.restante.map((o) => o.id), ['b', 'c']);
    assert.equal(r.interrompida, true);
  });

  test('erro do servidor (5xx), tempo esgotado (408) e limite de uso (429) também esperam e tentam de novo', async () => {
    for (const status of [500, 503, 408, 429]) {
      const r = await processar([carga('a', 1, 20)], async () => { throw erro({ status }); });
      assert.equal(r.interrompida, true, String(status));
      assert.equal(r.restante.length, 1);
    }
  });

  test('recusa definitiva (4xx) sai da fila com o motivo e não trava o que vem depois', async () => {
    const fila = [sessao('a', 'x'), carga('b', 1, 20)];
    const r = await processar(fila, async (op) => { if (op.id === 'a') throw erro({ status: 404, message: 'Treino não encontrado' }); });
    assert.deepEqual(r.rejeitadas.map((x) => [x.op.id, x.mensagem]), [['a', 'Treino não encontrado']]);
    assert.deepEqual(r.enviadas.map((o) => o.id), ['b']);
    assert.deepEqual(r.restante, []);
    assert.equal(r.interrompida, false);
  });

  test('erro sem status nem rede (bug no código) também sai da fila, em vez de repetir para sempre', async () => {
    const r = await processar([carga('a', 1, 20)], async () => { throw new TypeError('x'); });
    assert.equal(r.rejeitadas.length, 1);
    assert.deepEqual(r.restante, []);
  });
});

describe('guardar no aparelho', () => {
  test('ida e volta preserva as operações', () => {
    const fila = [item('a', 1, { series: 3 }), sessao('b', 'local-1')];
    assert.deepEqual(restaurarFila(serializarFila(fila)), fila);
  });

  test('texto vazio, quebrado ou de outra forma vira fila vazia; itens que não são operações são descartados', () => {
    assert.deepEqual(restaurarFila(null), []);
    assert.deepEqual(restaurarFila(''), []);
    assert.deepEqual(restaurarFila('{"a":1}'), []);
    assert.deepEqual(restaurarFila(JSON.stringify([null, 3, { id: 'x', tipo: 'outro' }, { tipo: 'item' }, carga('ok', 1, 5)])).map((o) => o.id), ['ok']);
  });

  test('novoId gera ids diferentes', () => {
    assert.notEqual(novoId(), novoId());
    assert.match(novoId('local'), /^local-[a-z0-9]+-[a-z0-9]+$/);
  });
});
