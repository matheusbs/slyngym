// estatisticasDoHistorico() direto no banco, com sessões de datas controladas (o teste via HTTP não consegue
// criar treinos de dias passados nem com duração longa).
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';

const pasta = mkdtempSync(join(tmpdir(), 'slyngym-estat-'));
process.env.DB_PATH = join(pasta, 'estat.db');
const { db } = await import('../src/db.js');
const { estatisticasDoHistorico } = await import('../src/servicos/estatisticas.js');
after(() => { db.close(); rmSync(pasta, { recursive: true, force: true }); });

const treino = db.prepare('SELECT id FROM treinos LIMIT 1').get().id;
const item = db.prepare('SELECT id FROM treino_exercicios WHERE treino_id = ? LIMIT 1').get(treino).id;

// Treino concluído `diasAtras` dias atrás, com `minutos` de duração; devolve o id da sessão
function sessao(diasAtras, minutos) {
  const { id } = db.prepare(`
    INSERT INTO sessoes_treino (treino_id, iniciado_em, finalizado_em)
    VALUES (?, datetime('now', 'localtime', ?), datetime('now', 'localtime', ?)) RETURNING id
  `).get(treino, `-${diasAtras} days`, `-${diasAtras} days`);
  db.prepare("UPDATE sessoes_treino SET iniciado_em = datetime(finalizado_em, ?) WHERE id = ?").run(`-${minutos} minutes`, id);
  return id;
}
const serie = (sessaoId, carga, reps) =>
  db.prepare('INSERT INTO series_executadas (sessao_id, treino_exercicio_id, numero, carga_kg, repeticoes) VALUES (?, ?, 1, ?, ?)').run(sessaoId, item, carga, reps);

describe('estatisticasDoHistorico()', () => {
  test('sem nada concluído: zeros e tempo médio nulo', () => {
    const e = estatisticasDoHistorico(4);
    assert.equal(e.treinos, 0);
    assert.equal(e.tempo_medio_min, null);
    assert.equal(e.volume_total_kg, 0);
  });

  test('conta por semana, tira a média de tempo sem os extremos e soma o volume só do período', () => {
    serie(sessao(0, 30), 100, 10);    // semana atual, 30 min: volume 1000
    serie(sessao(7, 60), 20, 5);      // semana passada, 60 min: volume 100
    sessao(14, 8 * 60);               // há 2 semanas, 8 h: conta como treino, mas fica fora da média de tempo
    serie(sessao(60, 45), 500, 10);   // fora das 4 semanas: não entra em nada

    const e = estatisticasDoHistorico(4);
    assert.equal(e.treinos, 3);
    assert.deepEqual(e.treinos_por_semana.map((s) => s.treinos), [0, 1, 1, 1]);
    assert.equal(e.tempo_medio_min, 45);               // (30 + 60) / 2
    assert.equal(e.volume_total_kg, 1100);
    assert.equal(e.series, 2);
    assert.equal(e.media_treinos_por_semana, 0.8);     // 3 / 4 = 0,75 → 0,8

    // o treino de 60 dias atrás aparece quando o período cobre mais semanas
    assert.equal(estatisticasDoHistorico(12).treinos, 4);
    assert.equal(estatisticasDoHistorico(12).volume_total_kg, 1100 + 5000);
  });

  test('uma semana só: considera apenas a semana atual', () => {
    const e = estatisticasDoHistorico(1);
    assert.equal(e.treinos_por_semana.length, 1);
    assert.equal(e.treinos, 1);
    assert.equal(e.volume_total_kg, 1000);
  });
});
