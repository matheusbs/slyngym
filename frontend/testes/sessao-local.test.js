// Treino em andamento guardado no aparelho: marcar e desfazer séries, corpo do envio e leitura do que foi guardado.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  dataHoraLocal, dataLocal, desfazerSerieLocal, novaSessao, paraImportacao, podeConcluir,
  registrarSerieLocal, restaurarSessao, serializarSessao,
} from '../src/offline/sessaoLocal.js';

const treino = { id: 7, nome: 'Treino A', divisao: 'A', tipo_id: 2 };
const marcar = (s, itemId, extra = {}) => registrarSerieLocal(s, { itemId, total: 3, carga_kg: 40, repeticoes: 10, ...extra });

describe('datas no formato do banco', () => {
  test('AAAA-MM-DD HH:MM:SS no horário do aparelho, com zeros à esquerda', () => {
    assert.equal(dataHoraLocal(new Date(2026, 0, 5, 7, 4, 9)), '2026-01-05 07:04:09');
    assert.equal(dataLocal(new Date(2026, 11, 31, 23, 59, 59)), '2026-12-31');
  });
});

describe('novaSessao()', () => {
  test('guarda o treino, a hora de início e um origem_id aceito pelo servidor', () => {
    const s = novaSessao(treino, new Date(2026, 0, 5, 18, 0, 0));
    assert.deepEqual({ ...s, id: undefined, origem_id: undefined }, {
      id: undefined, origem_id: undefined, local: true, treino_id: 7, treino_nome: 'Treino A', divisao: 'A', tipo_id: 2,
      iniciado_em: '2026-01-05 18:00:00', series: [],
    });
    assert.match(s.origem_id, /^[\w-]{8,64}$/);
    assert.equal(s.id, s.origem_id);
    assert.notEqual(novaSessao(treino).origem_id, s.origem_id);
  });
});

describe('registrarSerieLocal() e desfazerSerieLocal()', () => {
  test('numera por exercício (1, 2, 3) e não altera a sessão anterior', () => {
    const s0 = novaSessao(treino);
    const s1 = marcar(s0, 10);
    const s2 = marcar(marcar(s1, 10), 11);
    assert.equal(s0.series.length, 0);
    assert.equal(s1.series.length, 1);
    assert.deepEqual(s2.series.map((x) => [x.treino_exercicio_id, x.numero]), [[10, 1], [10, 2], [11, 1]]);
    assert.deepEqual(s1.series[0], { id: '10-1', treino_exercicio_id: 10, numero: 1, carga_kg: 40, repeticoes: 10 });
  });

  test('não passa do número de séries previstas', () => {
    let s = novaSessao(treino);
    for (let i = 0; i < 3; i++) s = marcar(s, 10);
    assert.throws(() => marcar(s, 10), /Todas as séries/);
  });

  test('o número informado precisa ser o da próxima série (toque duplo não conta duas vezes)', () => {
    const s = marcar(novaSessao(treino), 10, { numero: 1 });
    assert.throws(() => marcar(s, 10, { numero: 1 }), /já foi registrada/);
    assert.equal(marcar(s, 10, { numero: 2 }).series.length, 2);
  });

  test('desfaz só a última série do exercício', () => {
    const s = marcar(marcar(novaSessao(treino), 10), 10);
    assert.throws(() => desfazerSerieLocal(s, s.series[0]), /última/);
    const depois = desfazerSerieLocal(s, s.series[1]);
    assert.deepEqual(depois.series.map((x) => x.numero), [1]);
    assert.equal(marcar(depois, 10).series[1].numero, 2);   // a série desfeita pode ser marcada de novo
  });
});

describe('concluir', () => {
  test('sem nenhuma série não dá para concluir', () => {
    const vazia = novaSessao(treino);
    assert.equal(podeConcluir(vazia), false);
    assert.equal(podeConcluir(marcar(vazia, 10)), true);
  });

  test('corpo de /sessoes/importar: identificador, treino, datas e séries na ordem marcada', () => {
    const s = marcar(marcar(novaSessao(treino, new Date(2026, 0, 5, 18, 0, 0)), 10), 11, { carga_kg: null, repeticoes: 12 });
    const corpo = paraImportacao(s, '2026-01-05 18:45:00');
    assert.deepEqual(corpo, {
      origem_id: s.origem_id, treino_id: 7, iniciado_em: '2026-01-05 18:00:00', finalizado_em: '2026-01-05 18:45:00',
      series: [
        { treino_exercicio_id: 10, carga_kg: 40, repeticoes: 10 },
        { treino_exercicio_id: 11, carga_kg: null, repeticoes: 12 },
      ],
    });
  });
});

describe('guardar no aparelho', () => {
  test('ida e volta devolve a mesma sessão', () => {
    const s = marcar(novaSessao(treino), 10);
    assert.deepEqual(restaurarSessao(serializarSessao(s)), s);
  });

  test('nenhuma sessão, texto vazio ou quebrado e formas erradas viram null', () => {
    assert.equal(serializarSessao(null), '');
    const comSeries = (series) => JSON.stringify({ origem_id: 'abc', treino_id: 7, iniciado_em: 'x', series });
    for (const ruim of [null, '', 'x{', '[]', '{}', JSON.stringify({ origem_id: 'abc', treino_id: '7', iniciado_em: 'x', series: [] }), comSeries([null]), comSeries([{ numero: 1 }])]) {
      assert.equal(restaurarSessao(ruim), null, String(ruim));
    }
  });
});
