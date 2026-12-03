// Recomendação no aparelho (a mesma regra do servidor) e treinos concluídos que ainda esperam envio.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { aplicarPendentes, recomendar } from '../src/offline/recomendacao.js';

const A = { id: 1, tipo_id: 10, divisao: 'A', nome: 'Treino A' };
const B = { id: 2, tipo_id: 10, divisao: 'B', nome: 'Treino B' };
const C = { id: 3, tipo_id: 10, divisao: 'C', nome: 'Treino C' };
const concluido = (t) => ({ treino_id: t.id, tipo_id: t.tipo_id, treino_nome: t.nome });

describe('recomendar()', () => {
  test('sem treinos não há o que recomendar; sem histórico começa pelo primeiro', () => {
    assert.equal(recomendar([], null), null);
    assert.equal(recomendar([A, B], null).treino, A);
  });

  test('segue a sequência A → B → C → A dentro do tipo', () => {
    assert.equal(recomendar([A, B, C], concluido(A)).treino, B);
    assert.equal(recomendar([A, B, C], concluido(C)).treino, A);
    assert.match(recomendar([A, B], concluido(A)).motivo, /Treino A/);
  });

  test('último de outro tipo ou treino já excluído: recomeça pelo primeiro', () => {
    assert.match(recomendar([A, B], { treino_id: 99, tipo_id: 77, treino_nome: 'X' }).motivo, /trocou de tipo/);
    assert.equal(recomendar([A, B], { treino_id: 555, tipo_id: 10, treino_nome: 'Apagado' }).treino, A);
  });
});

describe('aplicarPendentes()', () => {
  const dados = () => ({
    recomendado: B, motivo: 'O último treino concluído foi "Treino A".',
    ultimo: { id: 5, ...concluido(A), finalizado_em: '2026-01-05 10:00:00' },
    historico: [{ id: 5, ...concluido(A), finalizado_em: '2026-01-05 10:00:00' }],
    treinos: [A, B, C], emAndamento: null, tipoAtivo: { id: 10 },
  });
  const pendente = (t, quando) => ({
    origem_id: `local-${t.id}-${quando}`, tipo: 'sessao',
    corpo: { treino_id: t.id, iniciado_em: quando, finalizado_em: quando },
    meta: { treino_nome: t.nome, divisao: t.divisao, tipo_id: t.tipo_id },
  });

  test('sem pendentes devolve os dados como vieram', () => {
    const d = dados();
    assert.equal(aplicarPendentes(d, []), d);
    assert.equal(aplicarPendentes(null, [pendente(B, '2026-01-06 10:00:00')]), null);
  });

  test('um treino feito offline entra no histórico (marcado), vira o último e a recomendação avança', () => {
    const r = aplicarPendentes(dados(), [pendente(B, '2026-01-06 10:00:00')]);
    assert.equal(r.recomendado, C);
    assert.equal(r.ultimo.treino_nome, 'Treino B');
    assert.equal(r.ultimo.pendente, true);
    assert.deepEqual(r.historico.map((h) => [h.treino_nome, !!h.pendente]), [['Treino B', true], ['Treino A', false]]);
    assert.match(r.motivo, /Treino B/);
  });

  test('vários pendentes: vale o mais recente, não o último que entrou na fila', () => {
    const r = aplicarPendentes(dados(), [pendente(C, '2026-01-07 10:00:00'), pendente(B, '2026-01-06 10:00:00')]);
    assert.equal(r.ultimo.treino_nome, 'Treino C');
    assert.equal(r.recomendado, A);
    assert.equal(r.historico.length, 3);
  });

  test('não altera o objeto recebido', () => {
    const d = dados();
    aplicarPendentes(d, [pendente(B, '2026-01-06 10:00:00')]);
    assert.equal(d.historico.length, 1);
    assert.equal(d.recomendado, B);
  });
});
