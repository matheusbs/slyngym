// Exclusão lógica (ativo), reordenação dos exercícios do treino e renomear treino.
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { iniciarServidor } from './servidor.js';

let api;
before(async () => { api = await iniciarServidor(); });
after(() => api.parar());

let contador = 0;
// Tipo ativo novo com um treino A e `qtd` exercícios novos dentro dele
async function cenario(qtd = 3) {
  const n = ++contador;
  const aberta = (await api.get('/sessoes/andamento')).corpo;
  if (aberta) await api.del(`/sessoes/${aberta.id}`);
  const { corpo: tipo } = await api.post('/tipos-treino', { nome: `Tipo L${n}`, divisoes: 'A,B' });
  await api.put(`/tipos-treino/${tipo.id}/ativar`);
  const { corpo: treino } = await api.post('/treinos', { nome: `Treino L${n}`, tipo_id: tipo.id, divisao: 'A' });
  const itens = [];
  for (let i = 1; i <= qtd; i++) {
    const { corpo: ex } = await api.post('/exercicios', { nome: `Ex L${n}-${i}`, grupo_muscular: 'Teste' });
    const { corpo: item } = await api.post(`/treinos/${treino.id}/exercicios`, { exercicio_id: ex.id, series: 2 });
    itens.push({ ...item, exercicio: ex });
  }
  return { tipo, treino, itens };
}
const detalhe = async (id) => (await api.get(`/treinos/${id}`)).corpo;

// Faz um treino: inicia, marca uma série do item e conclui
async function treinarUmaSerie(treinoId, itemId, carga = 30) {
  const { corpo: sessao } = await api.post('/sessoes', { treino_id: treinoId });
  await api.post(`/sessoes/${sessao.id}/series`, { treino_exercicio_id: itemId, carga_kg: carga, repeticoes: 10 });
  await api.post(`/sessoes/${sessao.id}/concluir`);
  return sessao.id;
}

describe('remover exercício do treino (exclusão lógica)', () => {
  test('o exercício some do treino, mas as séries e cargas antigas continuam no histórico', async () => {
    const { treino, itens } = await cenario(2);
    const sessaoId = await treinarUmaSerie(treino.id, itens[0].id, 55);
    await api.post(`/treino-exercicios/${itens[0].id}/cargas`, { carga_kg: 57.5 });

    assert.equal((await api.del(`/treino-exercicios/${itens[0].id}`)).status, 204);

    const t = await detalhe(treino.id);
    assert.deepEqual(t.exercicios.map((e) => e.id), [itens[1].id]);
    assert.equal((await api.get('/treinos')).corpo.find((x) => x.id === treino.id).total_exercicios, 1);

    const sessao = (await api.get(`/sessoes/${sessaoId}`)).corpo;
    assert.equal(sessao.series.length, 1);
    assert.equal(sessao.exercicios[0].nome, itens[0].exercicio.nome);

    const prog = (await api.get(`/exercicios/${itens[0].exercicio.id}/progressao`)).corpo;
    assert.equal(prog.resumo.recorde_kg, 57.5);
  });

  test('item já removido responde 404 em todas as rotas e não aceita série nova', async () => {
    const { treino, itens } = await cenario(2);
    await api.del(`/treino-exercicios/${itens[0].id}`);
    assert.equal((await api.del(`/treino-exercicios/${itens[0].id}`)).status, 404);
    assert.equal((await api.put(`/treino-exercicios/${itens[0].id}`, { series: 4 })).status, 404);
    assert.equal((await api.post(`/treino-exercicios/${itens[0].id}/cargas`, { carga_kg: 10 })).status, 404);
    const { corpo: sessao } = await api.post('/sessoes', { treino_id: treino.id });
    assert.equal((await api.post(`/sessoes/${sessao.id}/series`, { treino_exercicio_id: itens[0].id })).status, 400);
  });

  test('adicionar de novo o mesmo exercício reaproveita o registro, mantendo o histórico de cargas', async () => {
    const { treino, itens } = await cenario(2);
    await api.post(`/treino-exercicios/${itens[0].id}/cargas`, { carga_kg: 40 });
    await api.del(`/treino-exercicios/${itens[0].id}`);
    const volta = await api.post(`/treinos/${treino.id}/exercicios`, { exercicio_id: itens[0].exercicio.id, series: 5 });
    assert.equal(volta.status, 201);
    assert.equal(volta.corpo.id, itens[0].id);
    assert.equal(volta.corpo.series, 5);
    const t = await detalhe(treino.id);
    assert.deepEqual(t.exercicios.map((e) => e.id), [itens[1].id, itens[0].id]);   // volta no fim da lista
    assert.equal(t.exercicios[1].ultima_carga, 40);
  });
});

describe('excluir exercício do catálogo', () => {
  test('em uso por um treino: 409', async () => {
    const { itens } = await cenario(1);
    assert.equal((await api.del(`/exercicios/${itens[0].exercicio.id}`)).status, 409);
  });

  test('sem uso e sem histórico: apaga de vez', async () => {
    const { corpo: ex } = await api.post('/exercicios', { nome: 'Efêmero', grupo_muscular: 'Teste' });
    assert.equal((await api.del(`/exercicios/${ex.id}`)).status, 204);
    assert.equal((await api.get(`/exercicios/${ex.id}/progressao`)).status, 404);
    assert.equal((await api.del(`/exercicios/${ex.id}`)).status, 404);
  });

  test('com histórico: é só arquivado, some do catálogo e a evolução continua acessível', async () => {
    const { treino, itens } = await cenario(1);
    await treinarUmaSerie(treino.id, itens[0].id, 70);
    await api.del(`/treino-exercicios/${itens[0].id}`);
    const id = itens[0].exercicio.id;

    assert.equal((await api.del(`/exercicios/${id}`)).status, 204);
    assert.ok(!(await api.get('/exercicios')).corpo.some((e) => e.id === id));
    assert.ok(!(await api.get('/exercicios?grupo=Teste')).corpo.some((e) => e.id === id));
    assert.equal((await api.get(`/exercicios/${id}/progressao`)).corpo.resumo.recorde_kg, 70);
    assert.equal((await api.del(`/exercicios/${id}`)).status, 404);
    assert.equal((await api.put(`/exercicios/${id}`, { nome: 'Novo nome', grupo_muscular: 'Teste' })).status, 404);
  });

  test('arquivado não entra em treino; criar de novo com o mesmo nome traz o antigo de volta', async () => {
    const { treino, itens } = await cenario(1);
    const outro = await api.post('/treinos', { nome: 'Outro', tipo_id: treino.tipo_id, divisao: 'B' });
    await treinarUmaSerie(treino.id, itens[0].id);
    await api.del(`/treino-exercicios/${itens[0].id}`);
    const { exercicio } = itens[0];
    await api.del(`/exercicios/${exercicio.id}`);

    assert.equal((await api.post(`/treinos/${outro.corpo.id}/exercicios`, { exercicio_id: exercicio.id })).status, 400);

    const volta = await api.post('/exercicios', { nome: exercicio.nome, grupo_muscular: 'Outro grupo' });
    assert.equal(volta.status, 201);
    assert.equal(volta.corpo.id, exercicio.id);
    assert.equal(volta.corpo.grupo_muscular, 'Outro grupo');
    assert.ok((await api.get('/exercicios')).corpo.some((e) => e.id === exercicio.id));
  });
});

describe('reordenar exercícios do treino', () => {
  const ordem = async (treinoId) => (await detalhe(treinoId)).exercicios.map((e) => e.id);

  test('grava a nova ordem e a lista do treino volta nessa ordem', async () => {
    const { treino, itens } = await cenario(3);
    const [a, b, c] = itens.map((i) => i.id);
    assert.deepEqual(await ordem(treino.id), [a, b, c]);
    assert.equal((await api.put(`/treinos/${treino.id}/ordem`, { ids: [c, a, b] })).status, 204);
    assert.deepEqual(await ordem(treino.id), [c, a, b]);
  });

  test('exercício novo entra no fim e remover um não quebra a ordem dos outros', async () => {
    const { treino, itens } = await cenario(3);
    const [a, b, c] = itens.map((i) => i.id);
    await api.put(`/treinos/${treino.id}/ordem`, { ids: [b, c, a] });
    await api.del(`/treino-exercicios/${c}`);
    assert.deepEqual(await ordem(treino.id), [b, a]);
    const { corpo: ex } = await api.post('/exercicios', { nome: `Extra ${contador}`, grupo_muscular: 'Teste' });
    const { corpo: novo } = await api.post(`/treinos/${treino.id}/exercicios`, { exercicio_id: ex.id });
    assert.deepEqual(await ordem(treino.id), [b, a, novo.id]);
    assert.equal((await api.put(`/treinos/${treino.id}/ordem`, { ids: [novo.id, a, b] })).status, 204);
  });

  test('lista incompleta, repetida, com id de outro treino ou sem lista: 400 e a ordem não muda', async () => {
    const { treino, itens } = await cenario(3);
    const outro = await cenario(1);
    const [a, b, c] = itens.map((i) => i.id);
    for (const ids of [[a, b], [a, a, b], [a, b, c, c], [a, b, outro.itens[0].id], [], 'a,b,c', null, [a, b, 'x']]) {
      assert.equal((await api.put(`/treinos/${treino.id}/ordem`, { ids })).status, 400, JSON.stringify(ids));
    }
    assert.equal((await api.chamar('PUT', `/treinos/${treino.id}/ordem`)).status, 400);
    assert.deepEqual(await ordem(treino.id), [a, b, c]);
  });

  test('treino inexistente: 404', async () => {
    assert.equal((await api.put('/treinos/999999/ordem', { ids: [] })).status, 404);
  });
});

describe('renomear treino', () => {
  test('só com o nome: renomeia e mantém tipo e divisão', async () => {
    const { treino } = await cenario(1);
    const r = await api.put(`/treinos/${treino.id}`, { nome: '  Superiores pesado  ' });
    assert.equal(r.status, 200);
    assert.equal(r.corpo.nome, 'Superiores pesado');
    assert.equal(r.corpo.tipo_id, treino.tipo_id);
    assert.equal(r.corpo.divisao, 'A');
  });

  test('o corpo completo (tipo e divisão) continua funcionando', async () => {
    const { treino } = await cenario(1);
    const r = await api.put(`/treinos/${treino.id}`, { nome: 'Completo', tipo_id: treino.tipo_id, divisao: 'A' });
    assert.equal(r.status, 200);
    assert.equal(r.corpo.nome, 'Completo');
  });

  test('nome vazio, longo demais ou divisão já ocupada são recusados; treino inexistente dá 404', async () => {
    const { treino } = await cenario(1);
    const b = await api.post('/treinos', { nome: 'B do tipo', tipo_id: treino.tipo_id, divisao: 'B' });
    assert.equal((await api.put(`/treinos/${treino.id}`, { nome: '   ' })).status, 400);
    assert.equal((await api.put(`/treinos/${treino.id}`, { nome: 'x'.repeat(61) })).status, 400);
    assert.equal((await api.put(`/treinos/${b.corpo.id}`, { nome: 'B', divisao: 'A' })).status, 409);
    assert.equal((await api.put(`/treinos/${treino.id}`, { nome: 'X', tipo_id: 999999 })).status, 400);
    assert.equal((await api.put('/treinos/999999', { nome: 'X' })).status, 404);
    assert.equal((await detalhe(treino.id)).nome, treino.nome);
  });
});
