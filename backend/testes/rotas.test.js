// Rotas que não existem respondem em JSON (não na página HTML padrão do Express) e a importação de treinos offline.
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { iniciarServidor } from './servidor.js';

let api;
before(async () => { api = await iniciarServidor(); });
after(() => api.parar());

describe('rota inexistente', () => {
  test('GET, POST e DELETE em caminhos desconhecidos dão 404 com JSON', async () => {
    for (const [metodo, caminho] of [['GET', '/naoexiste'], ['POST', '/perfil/x/y'], ['DELETE', '/sessoes/andamento/outro/a']]) {
      const res = await fetch(`${api.base}/api${caminho}`, { method: metodo });
      assert.equal(res.status, 404, `${metodo} ${caminho}`);
      assert.match(res.headers.get('content-type'), /application\/json/);
      assert.deepEqual(await res.json(), { erro: 'Rota não encontrada' });
    }
  });

  test('fora de /api também: a raiz responde 404 em JSON, sem página HTML nem nome do framework', async () => {
    const res = await fetch(`${api.base}/`);
    assert.equal(res.status, 404);
    const texto = await res.text();
    assert.equal(JSON.parse(texto).erro, 'Rota não encontrada');
    assert.ok(!/Cannot GET|<html/i.test(texto));
  });

  test('as rotas que existem continuam funcionando, inclusive o 404 de recurso inexistente', async () => {
    assert.equal((await api.get('/perfil')).status, 200);
    assert.equal((await api.get('/treinos/999999')).corpo.erro, 'Treino não encontrado');
  });
});

describe('POST /sessoes/importar', () => {
  test('201 na primeira vez, 200 no reenvio (mesma sessão) e o treino entra no histórico', async () => {
    const treino = (await api.get('/treinos')).corpo[0];
    const detalhe = (await api.get(`/treinos/${treino.id}`)).corpo;
    const item = detalhe.exercicios[0].id;
    const corpo = {
      origem_id: 'offline-http-0001', treino_id: treino.id,
      iniciado_em: '2026-01-10 18:00:00', finalizado_em: '2026-01-10 18:40:00',
      series: [{ treino_exercicio_id: item, carga_kg: 30, repeticoes: 10 }],
    };
    const a = await api.post('/sessoes/importar', corpo);
    assert.equal(a.status, 201);
    assert.equal(a.corpo.finalizado_em, '2026-01-10 18:40:00');
    const b = await api.post('/sessoes/importar', corpo);
    assert.equal(b.status, 200);
    assert.equal(b.corpo.id, a.corpo.id);
    const historico = (await api.get('/sessoes/historico?limite=100')).corpo;
    assert.equal(historico.filter((s) => s.id === a.corpo.id).length, 1);
  });

  test('corpo inválido: 400; treino inexistente: 404', async () => {
    assert.equal((await api.post('/sessoes/importar', {})).status, 400);
    const r = await api.post('/sessoes/importar', {
      origem_id: 'offline-http-0002', treino_id: 999999, iniciado_em: '2026-01-10 18:00:00', finalizado_em: '2026-01-10 18:40:00', series: [],
    });
    assert.equal(r.status, 404);
  });
});
