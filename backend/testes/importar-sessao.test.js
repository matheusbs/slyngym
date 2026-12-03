// importarSessao(): treino concluído sem conexão que chega depois ao servidor. Banco SQLite temporário de verdade.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, beforeEach, describe, test } from 'node:test';

const pasta = mkdtempSync(join(tmpdir(), 'slyngym-importar-'));
process.env.DB_PATH = join(pasta, 'importar.db');

const { db } = await import('../src/db.js');
const { ErroHttp } = await import('../src/erros.js');
const { importarSessao } = await import('../src/servicos/sessoes.js');

after(() => { db.close(); rmSync(pasta, { recursive: true, force: true }); });
const erroHttp = (status, trecho) => (e) => e instanceof ErroHttp && e.status === status && (!trecho || e.message.includes(trecho));

describe('importarSessao()', () => {
  let treinoId, itens, n = 0;
  const base = () => ({
    origem_id: `local-${++n}-abcdefgh`, treino_id: treinoId,
    iniciado_em: '2026-01-10 18:00:00', finalizado_em: '2026-01-10 18:45:00',
    series: [
      { treino_exercicio_id: itens[0], carga_kg: 40, repeticoes: 10 },
      { treino_exercicio_id: itens[0], carga_kg: 42.5, repeticoes: 8 },
      { treino_exercicio_id: itens[1], carga_kg: 20, repeticoes: 12 },
    ],
  });
  const contar = (tabela) => db.prepare(`SELECT COUNT(*) AS n FROM ${tabela}`).get().n;

  beforeEach(() => {
    const tipoId = Number(db.prepare("INSERT INTO tipos_treino (nome, divisoes) VALUES (?, 'A')").run(`T${Math.random()}`).lastInsertRowid);
    treinoId = Number(db.prepare("INSERT INTO treinos (nome, tipo_id, divisao) VALUES ('Teste', ?, 'A')").run(tipoId).lastInsertRowid);
    const exercicios = db.prepare('SELECT id FROM exercicios LIMIT 2').all();
    itens = [2, 1].map((series, i) => Number(db.prepare(
      'INSERT INTO treino_exercicios (treino_id, exercicio_id, series, ordem) VALUES (?, ?, ?, ?)',
    ).run(treinoId, exercicios[i].id, series, i).lastInsertRowid));
  });

  test('grava a sessão já concluída, com as datas do aparelho e as séries numeradas por exercício', () => {
    const r = importarSessao(base());
    assert.equal(r.criada, true);
    assert.equal(r.descartadas, 0);
    const s = db.prepare('SELECT treino_id, iniciado_em, finalizado_em FROM sessoes_treino WHERE id = ?').get(r.id);
    assert.deepEqual({ ...s }, { treino_id: treinoId, iniciado_em: '2026-01-10 18:00:00', finalizado_em: '2026-01-10 18:45:00' });
    const series = db.prepare('SELECT treino_exercicio_id AS i, numero, carga_kg, repeticoes FROM series_executadas WHERE sessao_id = ? ORDER BY id').all(r.id)
      .map((l) => ({ ...l }));
    assert.deepEqual(series, [
      { i: itens[0], numero: 1, carga_kg: 40, repeticoes: 10 },
      { i: itens[0], numero: 2, carga_kg: 42.5, repeticoes: 8 },
      { i: itens[1], numero: 1, carga_kg: 20, repeticoes: 12 },
    ]);
  });

  test('é idempotente: reenviar o mesmo origem_id devolve a sessão existente e não duplica nada', () => {
    const corpo = base();
    const a = importarSessao(corpo);
    const antes = [contar('sessoes_treino'), contar('series_executadas')];
    const b = importarSessao(corpo);
    assert.equal(b.criada, false);
    assert.equal(b.id, a.id);
    assert.deepEqual([contar('sessoes_treino'), contar('series_executadas')], antes);
  });

  test('não mexe no treino que está em andamento no servidor', () => {
    const aberta = Number(db.prepare('INSERT INTO sessoes_treino (treino_id) VALUES (?)').run(treinoId).lastInsertRowid);
    importarSessao(base());
    assert.ok(db.prepare('SELECT 1 FROM sessoes_treino WHERE id = ? AND finalizado_em IS NULL').get(aberta));
  });

  test('descarta séries de exercício removido ou além do planejado, sem perder o treino todo', () => {
    db.prepare('UPDATE treino_exercicios SET ativo = 0 WHERE id = ?').run(itens[1]);
    const corpo = base();
    corpo.series.push({ treino_exercicio_id: itens[0], carga_kg: 50, repeticoes: 5 });   // 3ª série de um exercício com 2
    const r = importarSessao(corpo);
    assert.equal(r.descartadas, 2);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM series_executadas WHERE sessao_id = ?').get(r.id).n, 2);
  });

  test('sem nenhuma série aproveitável responde 409 e não cria sessão', () => {
    db.prepare('UPDATE treino_exercicios SET ativo = 0 WHERE treino_id = ?').run(treinoId);
    const antes = contar('sessoes_treino');
    assert.throws(() => importarSessao(base()), erroHttp(409));
    assert.equal(contar('sessoes_treino'), antes);
  });

  test('treino inexistente: 404', () => {
    assert.throws(() => importarSessao({ ...base(), treino_id: 999999 }), erroHttp(404, 'Treino'));
  });

  test('valida origem_id, treino_id, datas, ordem das datas e futuro', () => {
    assert.throws(() => importarSessao({ ...base(), origem_id: 'curto' }), erroHttp(400, 'origem_id'));
    assert.throws(() => importarSessao({ ...base(), origem_id: undefined }), erroHttp(400, 'origem_id'));
    assert.throws(() => importarSessao({ ...base(), treino_id: undefined }), erroHttp(400, 'treino_id'));
    assert.throws(() => importarSessao({ ...base(), iniciado_em: '10/01/2026' }), erroHttp(400, 'iniciado_em'));
    assert.throws(() => importarSessao({ ...base(), finalizado_em: '2026-02-30 10:00:00' }), erroHttp(400, 'finalizado_em'));
    assert.throws(() => importarSessao({ ...base(), finalizado_em: '2026-01-10 17:00:00' }), erroHttp(400, 'anterior'));
    assert.throws(() => importarSessao({ ...base(), iniciado_em: '1970-01-01 10:00:00', finalizado_em: '1970-01-01 11:00:00' }), erroHttp(400, 'antigo'));
    assert.throws(() => importarSessao({ ...base(), iniciado_em: '2999-01-01 10:00:00', finalizado_em: '2999-01-01 11:00:00' }), erroHttp(400, 'futuro'));
  });

  test('valida a lista de séries e os valores de carga e repetições', () => {
    assert.throws(() => importarSessao({ ...base(), series: 'x' }), erroHttp(400, 'series'));
    assert.throws(() => importarSessao({ ...base(), series: new Array(501).fill({}) }), erroHttp(400, 'series'));
    const ruim = (s) => ({ ...base(), series: [{ treino_exercicio_id: itens[0], ...s }] });
    assert.throws(() => importarSessao(ruim({ carga_kg: -1 })), erroHttp(400));
    assert.throws(() => importarSessao(ruim({ carga_kg: 5000 })), erroHttp(400));
    assert.throws(() => importarSessao(ruim({ repeticoes: 1.5 })), erroHttp(400));
  });
});
