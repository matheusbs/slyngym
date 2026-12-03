// Testes diretos das regras em src/servicos/sessoes.js, sem HTTP. O banco é um SQLite de verdade
// (arquivo temporário): ele faz parte do código sob teste, não é uma dependência externa a simular.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, beforeEach, describe, test } from 'node:test';

const pasta = mkdtempSync(join(tmpdir(), 'slyngym-servico-'));
process.env.DB_PATH = join(pasta, 'servico.db');   // precisa valer antes de importar o db.js

const { db } = await import('../src/db.js');
const { ErroHttp } = await import('../src/erros.js');
const { recomendar, registrarSerie } = await import('../src/servicos/sessoes.js');

after(() => { db.close(); rmSync(pasta, { recursive: true, force: true }); });

const erroHttp = (status, trecho) => (e) => e instanceof ErroHttp && e.status === status && (!trecho || e.message.includes(trecho));

describe('recomendar()', () => {
  const A = { id: 1, tipo_id: 10, divisao: 'A', nome: 'Treino A' };
  const B = { id: 2, tipo_id: 10, divisao: 'B', nome: 'Treino B' };
  const C = { id: 3, tipo_id: 10, divisao: 'C', nome: 'Treino C' };
  const concluido = (t) => ({ treino_id: t.id, tipo_id: t.tipo_id, treino_nome: t.nome });

  test('sem treinos não há o que recomendar', () => {
    assert.equal(recomendar([], null), null);
    assert.equal(recomendar([], concluido(A)), null);
  });

  test('sem histórico começa pelo primeiro treino', () => {
    const r = recomendar([A, B], null);
    assert.equal(r.treino, A);
    assert.match(r.motivo, /ainda não concluiu/);
  });

  test('recomenda o treino seguinte ao último concluído e volta ao primeiro depois do último', () => {
    assert.equal(recomendar([A, B, C], concluido(A)).treino, B);
    assert.equal(recomendar([A, B, C], concluido(B)).treino, C);
    assert.equal(recomendar([A, B, C], concluido(C)).treino, A);
  });

  test('o motivo cita o treino que foi concluído por último', () => {
    assert.match(recomendar([A, B], concluido(A)).motivo, /Treino A/);
  });

  test('com um treino só, recomenda sempre ele', () => {
    assert.equal(recomendar([A], concluido(A)).treino, A);
  });

  test('último treino de outro tipo (o tipo ativo mudou): recomeça pelo primeiro do tipo ativo', () => {
    const outro = { id: 99, tipo_id: 77, treino_nome: 'Outro' };
    const r = recomendar([A, B], { treino_id: outro.id, tipo_id: outro.tipo_id, treino_nome: outro.treino_nome });
    assert.equal(r.treino, A);
    assert.match(r.motivo, /trocou de tipo/);
  });

  test('último treino já excluído, mas do mesmo tipo: recomeça pelo primeiro', () => {
    assert.equal(recomendar([A, B], { treino_id: 555, tipo_id: 10, treino_nome: 'Apagado' }).treino, A);
  });
});

describe('registrarSerie()', () => {
  let treinoId, itens, sessaoId;

  // Cada teste ganha um treino novo com 2 exercícios (3 e 2 séries) e uma sessão em andamento
  beforeEach(() => {
    const tipoId = Number(db.prepare("INSERT INTO tipos_treino (nome, divisoes) VALUES (?, 'A')").run(`T${Math.random()}`).lastInsertRowid);
    treinoId = Number(db.prepare("INSERT INTO treinos (nome, tipo_id, divisao) VALUES ('Teste', ?, 'A')").run(tipoId).lastInsertRowid);
    const exercicios = db.prepare('SELECT id FROM exercicios LIMIT 2').all();
    itens = [3, 2].map((series, i) => Number(db.prepare(
      'INSERT INTO treino_exercicios (treino_id, exercicio_id, series, ordem) VALUES (?, ?, ?, ?)',
    ).run(treinoId, exercicios[i].id, series, i).lastInsertRowid));
    sessaoId = Number(db.prepare('INSERT INTO sessoes_treino (treino_id) VALUES (?)').run(treinoId).lastInsertRowid);
  });

  const series = (item = itens[0]) => db.prepare(
    'SELECT numero, carga_kg, repeticoes FROM series_executadas WHERE sessao_id = ? AND treino_exercicio_id = ? ORDER BY numero',
  ).all(sessaoId, item).map((linha) => ({ ...linha }));   // o SQLite devolve objetos sem protótipo

  test('registra a série com carga e repetições, numerando em sequência (1, 2, 3)', () => {
    registrarSerie(sessaoId, { treino_exercicio_id: itens[0], carga_kg: 40, repeticoes: 10 });
    registrarSerie(sessaoId, { treino_exercicio_id: itens[0], carga_kg: 42.5, repeticoes: 8 });
    assert.deepEqual(series(), [
      { numero: 1, carga_kg: 40, repeticoes: 10 },
      { numero: 2, carga_kg: 42.5, repeticoes: 8 },
    ]);
  });

  test('a numeração é por exercício: o segundo exercício também começa na série 1', () => {
    registrarSerie(sessaoId, { treino_exercicio_id: itens[0] });
    registrarSerie(sessaoId, { treino_exercicio_id: itens[1] });
    assert.equal(series(itens[1])[0].numero, 1);
  });

  test('carga e repetições são opcionais (ficam nulas) e aceitam texto numérico', () => {
    registrarSerie(sessaoId, { treino_exercicio_id: itens[0] });
    registrarSerie(sessaoId, { treino_exercicio_id: itens[0], carga_kg: '12.5', repeticoes: '6' });
    assert.deepEqual(series(), [
      { numero: 1, carga_kg: null, repeticoes: null },
      { numero: 2, carga_kg: 12.5, repeticoes: 6 },
    ]);
  });

  test('aceita carga zero e carga no limite de 1000 kg', () => {
    registrarSerie(sessaoId, { treino_exercicio_id: itens[0], carga_kg: 0 });
    registrarSerie(sessaoId, { treino_exercicio_id: itens[0], carga_kg: 1000 });
    assert.deepEqual(series().map((s) => s.carga_kg), [0, 1000]);
  });

  test('o número informado precisa ser o da próxima série; repetir (toque duplo) dá 409 e não grava', () => {
    registrarSerie(sessaoId, { treino_exercicio_id: itens[0], numero: 1 });
    assert.throws(() => registrarSerie(sessaoId, { treino_exercicio_id: itens[0], numero: 1 }), erroHttp(409, 'já foi registrada'));
    assert.throws(() => registrarSerie(sessaoId, { treino_exercicio_id: itens[0], numero: 3 }), erroHttp(409));
    assert.equal(series().length, 1);
    registrarSerie(sessaoId, { treino_exercicio_id: itens[0], numero: 2 });
    assert.equal(series().length, 2);
  });

  test('depois da última série do plano responde 409', () => {
    for (let i = 0; i < 2; i++) registrarSerie(sessaoId, { treino_exercicio_id: itens[1] });
    assert.throws(() => registrarSerie(sessaoId, { treino_exercicio_id: itens[1] }), erroHttp(409, 'Todas as séries'));
    assert.equal(series(itens[1]).length, 2);
  });

  test('sessão inexistente ou já concluída: 404', () => {
    assert.throws(() => registrarSerie(999999, { treino_exercicio_id: itens[0] }), erroHttp(404));
    db.prepare("UPDATE sessoes_treino SET finalizado_em = datetime('now') WHERE id = ?").run(sessaoId);
    assert.throws(() => registrarSerie(sessaoId, { treino_exercicio_id: itens[0] }), erroHttp(404));
  });

  test('exercício ausente, de outro treino ou removido do treino: 400', () => {
    assert.throws(() => registrarSerie(sessaoId, {}), erroHttp(400, 'obrigatório'));
    assert.throws(() => registrarSerie(sessaoId, { treino_exercicio_id: 'abc' }), erroHttp(400));
    assert.throws(() => registrarSerie(sessaoId, { treino_exercicio_id: 999999 }), erroHttp(400));
    const outro = db.prepare('SELECT id FROM treino_exercicios WHERE treino_id <> ? LIMIT 1').get(treinoId).id;
    assert.throws(() => registrarSerie(sessaoId, { treino_exercicio_id: outro }), erroHttp(400, 'não faz parte'));
    db.prepare('UPDATE treino_exercicios SET ativo = 0 WHERE id = ?').run(itens[0]);
    assert.throws(() => registrarSerie(sessaoId, { treino_exercicio_id: itens[0] }), erroHttp(400));
  });

  test('carga e repetições inválidas são recusadas (400) e nada é gravado', () => {
    for (const extra of [{ carga_kg: -1 }, { carga_kg: 1001 }, { carga_kg: 'pesado' }, { repeticoes: 0 }, { repeticoes: 101 }, { repeticoes: 2.5 }, { repeticoes: 'dez' }]) {
      assert.throws(() => registrarSerie(sessaoId, { treino_exercicio_id: itens[0], ...extra }), erroHttp(400), JSON.stringify(extra));
    }
    assert.equal(series().length, 0);
  });
});
