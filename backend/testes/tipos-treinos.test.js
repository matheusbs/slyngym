import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { iniciarServidor } from './servidor.js';

let api;
before(async () => { api = await iniciarServidor(); });
after(() => api.parar());

const tipos = async () => (await api.get('/tipos-treino')).corpo;
const ativo = async () => (await tipos()).filter((t) => t.ativo);

describe('tipos de treino', () => {
  test('cria tipo com as divisões normalizadas (sem espaços nem itens vazios); sem divisões vira "A"', async () => {
    const a = await api.post('/tipos-treino', { nome: 'Push Pull', divisoes: ' A , B ' });
    assert.equal(a.status, 201);
    assert.equal(a.corpo.divisoes, 'A,B');
    assert.equal((await api.post('/tipos-treino', { nome: 'Vírgulas', divisoes: 'A,,B,' })).corpo.divisoes, 'A,B');
    const b = await api.post('/tipos-treino', { nome: 'Único' });
    assert.equal(b.corpo.divisoes, 'A');
  });

  test('recusa nome vazio ou repetido e divisões inválidas', async () => {
    assert.equal((await api.post('/tipos-treino', { nome: '' })).status, 400);
    assert.equal((await api.post('/tipos-treino', { nome: 'AB' })).status, 409);   // já existe no banco de exemplo
    for (const divisoes of ['A,A', 'ABCDEFGHIJK', 'A,B,C,D,E,F,G,H,I,J,K', 'x'.repeat(41)]) {
      const r = await api.post('/tipos-treino', { nome: `T ${divisoes.slice(0, 8)}`, divisoes });
      assert.equal(r.status, 400, divisoes);
    }
  });

  test('há sempre um só tipo ativo: ativar um desativa o anterior', async () => {
    const [primeiro] = (await tipos()).filter((t) => !t.ativo);
    assert.equal((await api.put(`/tipos-treino/${primeiro.id}/ativar`)).status, 200);
    const ativos = await ativo();
    assert.equal(ativos.length, 1);
    assert.equal(ativos[0].id, primeiro.id);
  });

  test('ativar tipo inexistente responde 404 e não muda o ativo', async () => {
    const antes = (await ativo())[0].id;
    assert.equal((await api.put('/tipos-treino/999999/ativar')).status, 404);
    assert.equal((await ativo())[0].id, antes);
  });

  test('não permite tirar de um tipo uma divisão que já tem treino', async () => {
    const ab = (await tipos()).find((t) => t.nome === 'AB');
    const r = await api.put(`/tipos-treino/${ab.id}`, { nome: 'AB', descricao: '', divisoes: 'A' });
    assert.equal(r.status, 409);
  });

  test('excluir um tipo ativo passa a ativação para outro (nunca fica sem ativo)', async () => {
    const { corpo: novo } = await api.post('/tipos-treino', { nome: 'Descartável' });
    await api.put(`/tipos-treino/${novo.id}/ativar`);
    assert.equal((await api.del(`/tipos-treino/${novo.id}`)).status, 204);
    assert.equal((await ativo()).length, 1);
    assert.equal((await api.del(`/tipos-treino/${novo.id}`)).status, 404);
  });

  test('excluir grupo apaga o tipo e os treinos dele; id inexistente dá 404', async () => {
    const abc = (await tipos()).find((t) => t.nome === 'ABC');
    await api.put(`/tipos-treino/${abc.id}/ativar`);
    const { corpo: treino } = await api.post('/treinos', { nome: 'ABC - A', tipo_id: abc.id, divisao: 'A' });
    const r = await api.del(`/tipos-treino/${abc.id}/grupo`);
    assert.equal(r.status, 200);
    assert.equal(r.corpo.excluidos, 1);
    assert.equal((await api.get(`/treinos/${treino.id}`)).status, 404);
    assert.ok(!(await tipos()).some((t) => t.id === abc.id));
    assert.equal((await ativo()).length, 1);
    assert.equal((await api.del('/tipos-treino/999999/grupo')).status, 404);
  });
});

describe('treinos', () => {
  test('só o tipo ativo recebe treinos novos (409 nos demais)', async () => {
    const inativo = (await tipos()).find((t) => !t.ativo);
    const r = await api.post('/treinos', { nome: 'Fora', tipo_id: inativo.id, divisao: 'A' });
    assert.equal(r.status, 409);
    assert.match(r.corpo.erro, /tipo ativo/);
  });

  test('as sessões do tipo se cadastram em ordem (A, depois B, depois C)', async () => {
    const { corpo: tipo } = await api.post('/tipos-treino', { nome: 'Trio', divisoes: 'A,B,C' });
    await api.put(`/tipos-treino/${tipo.id}/ativar`);
    const pular = await api.post('/treinos', { nome: 'Treino C', tipo_id: tipo.id, divisao: 'C' });
    assert.equal(pular.status, 409);
    for (const d of ['A', 'B', 'C']) {
      assert.equal((await api.post('/treinos', { nome: `Treino ${d}`, tipo_id: tipo.id, divisao: d })).status, 201, d);
    }
    const repetido = await api.post('/treinos', { nome: 'Outro A', tipo_id: tipo.id, divisao: 'A' });
    assert.equal(repetido.status, 409);   // todas as divisões já têm treino
  });

  test('exige nome, tipo existente e divisão válida', async () => {
    const ativoId = (await ativo())[0].id;
    const casos = [
      [{ tipo_id: ativoId, divisao: 'A' }, 400],               // sem nome
      [{ nome: 'X', divisao: 'A' }, 400],                       // sem tipo
      [{ nome: 'X', tipo_id: 999999, divisao: 'A' }, 400],      // tipo inexistente
      [{ nome: 'X', tipo_id: ativoId }, 400],                   // sem divisão
      [{ nome: 'X', tipo_id: ativoId, divisao: 'Z' }, 400],     // divisão que o tipo não tem
      [{ nome: 'x'.repeat(61), tipo_id: ativoId, divisao: 'A' }, 400],
    ];
    for (const [corpo, status] of casos) assert.equal((await api.post('/treinos', corpo)).status, status, JSON.stringify(corpo));
    assert.equal((await api.chamar('POST', '/treinos')).status, 400);   // sem corpo nenhum
  });

  test('adiciona exercícios com séries/repetições padrão e valida limites', async () => {
    const { corpo: exercicio } = await api.post('/exercicios', { nome: 'Para treino', grupo_muscular: 'Teste' });
    const treino = (await api.get('/treinos')).corpo.find((t) => t.total_exercicios >= 0);
    const ok = await api.post(`/treinos/${treino.id}/exercicios`, { exercicio_id: exercicio.id });
    assert.equal(ok.status, 201);
    assert.equal(ok.corpo.series, 3);
    assert.equal(ok.corpo.repeticoes, 10);
    const limites = await api.post(`/treinos/${treino.id}/exercicios`, { exercicio_id: exercicio.id, series: 20, repeticoes: 100 });
    assert.equal(limites.status, 201);
    for (const corpo of [{ series: 0 }, { series: 21 }, { series: -1 }, { repeticoes: 101 }, { repeticoes: '8-12' }, { series: 2.5 }]) {
      assert.equal((await api.post(`/treinos/${treino.id}/exercicios`, { exercicio_id: exercicio.id, ...corpo })).status, 400, JSON.stringify(corpo));
    }
    assert.equal((await api.post(`/treinos/${treino.id}/exercicios`, {})).status, 400);
    assert.equal((await api.post(`/treinos/${treino.id}/exercicios`, { exercicio_id: 999999 })).status, 400);
    assert.equal((await api.post('/treinos/999999/exercicios', { exercicio_id: exercicio.id })).status, 404);
  });

  test('detalhe traz a duração estimada quando não há treinos concluídos; id inexistente dá 404', async () => {
    const treino = (await api.get('/treinos')).corpo[0];
    const { status, corpo } = await api.get(`/treinos/${treino.id}`);
    assert.equal(status, 200);
    assert.ok(Array.isArray(corpo.exercicios));
    assert.equal(corpo.duracao_media_min ?? null, null);
    assert.equal((await api.get('/treinos/999999')).status, 404);
  });
});

describe('exercício dentro do treino', () => {
  let item;
  before(async () => {
    const treino = (await api.get('/treinos')).corpo[0];
    item = (await api.get(`/treinos/${treino.id}`)).corpo.exercicios[0];
  });

  test('atualização parcial muda só os campos enviados', async () => {
    const r = await api.put(`/treino-exercicios/${item.id}`, { series: 5 });
    assert.equal(r.status, 200);
    assert.equal(r.corpo.series, 5);
    assert.equal(r.corpo.repeticoes, item.repeticoes);
  });

  test('aceita os limites e recusa fora deles, vazio e texto', async () => {
    for (const corpo of [{ series: 1 }, { series: 20 }, { repeticoes: 100 }, { descanso_series_seg: 0 }, { descanso_series_seg: 600 }, { descanso_exercicio_seg: 900 }]) {
      assert.equal((await api.put(`/treino-exercicios/${item.id}`, corpo)).status, 200, JSON.stringify(corpo));
    }
    for (const corpo of [{ series: 0 }, { series: 21 }, { repeticoes: 101 }, { descanso_series_seg: -1 }, { descanso_series_seg: 601 }, { descanso_exercicio_seg: 901 }, { series: '' }, { repeticoes: '8-12' }, { series: null }, {}]) {
      assert.equal((await api.put(`/treino-exercicios/${item.id}`, corpo)).status, 400, JSON.stringify(corpo));
    }
    assert.equal((await api.put('/treino-exercicios/999999', { series: 3 })).status, 404);
  });

  test('anota carga com data de hoje por padrão e lista as mais recentes primeiro', async () => {
    const r = await api.post(`/treino-exercicios/${item.id}/cargas`, { carga_kg: 40 });
    assert.equal(r.status, 201);
    assert.match(r.corpo.data, /^\d{4}-\d{2}-\d{2}$/);
    await api.post(`/treino-exercicios/${item.id}/cargas`, { carga_kg: 42.5, data: '2020-01-01', observacao: ' boa ' });
    const lista = (await api.get(`/treino-exercicios/${item.id}/cargas`)).corpo;
    assert.ok(lista.length >= 2);
    assert.ok(lista[0].data >= lista[1].data);   // mais recente primeiro
    assert.equal((await api.get(`/treino-exercicios/${item.id}/cargas?limite=1`)).corpo.length, 1);
  });

  test('carga: recusa valores inválidos, datas ruins/futuras e item inexistente', async () => {
    const ruins = [{ carga_kg: -1 }, { carga_kg: 1001 }, { carga_kg: 'pesada' }, { carga_kg: 10, data: 'banana' }, { carga_kg: 10, data: '2026-02-31' }, { carga_kg: 10, data: '2099-01-01' }, { carga_kg: 10, observacao: 'x'.repeat(201) }];
    for (const corpo of ruins) assert.equal((await api.post(`/treino-exercicios/${item.id}/cargas`, corpo)).status, 400, JSON.stringify(corpo));
    assert.equal((await api.post('/treino-exercicios/999999/cargas', { carga_kg: 10 })).status, 404);
    assert.equal((await api.post(`/treino-exercicios/${item.id}/cargas`, { carga_kg: 0 })).status, 201);   // limite inferior
    assert.equal((await api.post(`/treino-exercicios/${item.id}/cargas`, { carga_kg: 1000 })).status, 201); // limite superior
  });
});
