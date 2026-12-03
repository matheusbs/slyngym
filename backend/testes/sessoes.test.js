import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { iniciarServidor } from './servidor.js';

let api;
before(async () => { api = await iniciarServidor(); });
after(() => api.parar());

const treinar = async () => (await api.get('/sessoes/treinar')).corpo;
const detalhe = async (id) => (await api.get(`/treinos/${id}`)).corpo;

// Cenário isolado para cada teste que mexe em estado: cancela o que estiver em andamento e cria um tipo
// novo (ativo) com os treinos A e B, cada um com dois exercícios.
let contador = 0;
async function cenario() {
  const aberta = (await api.get('/sessoes/andamento')).corpo;
  if (aberta) await api.del(`/sessoes/${aberta.id}`);
  const n = ++contador;
  const { corpo: tipo } = await api.post('/tipos-treino', { nome: `Tipo ${n}`, divisoes: 'A,B' });
  await api.put(`/tipos-treino/${tipo.id}/ativar`);
  const treinos = [];
  for (const d of ['A', 'B']) {
    const { corpo: treino } = await api.post('/treinos', { nome: `T${n} ${d}`, tipo_id: tipo.id, divisao: d });
    for (const e of [1, 2]) {
      const { corpo: ex } = await api.post('/exercicios', { nome: `Ex ${n}${d}${e}`, grupo_muscular: 'Teste' });
      await api.post(`/treinos/${treino.id}/exercicios`, { exercicio_id: ex.id });
    }
    treinos.push({ ...treino, exercicios: (await detalhe(treino.id)).exercicios });
  }
  return { tipo, treinos };
}

// Marca uma série do primeiro exercício do treino e devolve a resposta
async function marcarSerie(sessaoId, itemId, extra = {}) {
  return api.post(`/sessoes/${sessaoId}/series`, { treino_exercicio_id: itemId, carga_kg: 20, repeticoes: 10, ...extra });
}

describe('fluxo do treino do dia', () => {
  test('sem histórico recomenda o primeiro treino do tipo ativo', async () => {
    const t = await treinar();
    assert.equal(t.ultimo, null);
    assert.equal(t.emAndamento, null);
    assert.deepEqual(t.historico, []);
    assert.equal(t.recomendado.divisao, 'A');
    assert.ok(t.treinos.every((x) => x.tipo_id === t.tipoAtivo.id));
  });

  test('inicia, marca séries, conclui e a recomendação avança para o próximo treino', async () => {
    const { recomendado } = await treinar();
    const inicio = await api.post('/sessoes', { treino_id: recomendado.id });
    assert.equal(inicio.status, 201);
    const sessaoId = inicio.corpo.id;
    assert.equal((await treinar()).emAndamento.id, sessaoId);
    assert.equal((await api.get('/sessoes/andamento')).corpo.id, sessaoId);

    const item = (await detalhe(recomendado.id)).exercicios[0];
    const serie = await marcarSerie(sessaoId, item.id, { numero: 1 });
    assert.equal(serie.status, 201);
    assert.equal(serie.corpo.length, 1);
    assert.equal(serie.corpo[0].numero, 1);

    const fim = await api.post(`/sessoes/${sessaoId}/concluir`);
    assert.equal(fim.status, 200);
    assert.ok(fim.corpo.finalizado_em);

    const depois = await treinar();
    assert.equal(depois.emAndamento, null);
    assert.equal(depois.ultimo.id, sessaoId);
    assert.equal(depois.historico[0].id, sessaoId);
    assert.equal(depois.recomendado.divisao, 'B');
    assert.equal((await api.get('/sessoes/historico')).corpo[0].series_feitas, 1);
  });

  test('depois do último treino do tipo a recomendação volta ao primeiro (rodízio)', async () => {
    const t = await treinar();   // recomendado: B
    const sessao = (await api.post('/sessoes', { treino_id: t.recomendado.id })).corpo;
    const item = (await detalhe(t.recomendado.id)).exercicios[0];
    await marcarSerie(sessao.id, item.id);
    await api.post(`/sessoes/${sessao.id}/concluir`);
    assert.equal((await treinar()).recomendado.divisao, 'A');
  });

  test('iniciar o mesmo treino de novo retoma a sessão aberta; iniciar outro abandona a anterior', async () => {
    const { treinos } = await treinar();
    const primeira = await api.post('/sessoes', { treino_id: treinos[0].id });
    const retomada = await api.post('/sessoes', { treino_id: treinos[0].id });
    assert.equal(retomada.status, 200);
    assert.equal(retomada.corpo.id, primeira.corpo.id);
    const outra = await api.post('/sessoes', { treino_id: treinos[1].id });
    assert.notEqual(outra.corpo.id, primeira.corpo.id);
    assert.equal((await api.get(`/sessoes/${primeira.corpo.id}`)).status, 404);
    assert.equal((await api.del(`/sessoes/${outra.corpo.id}`)).status, 204);   // cancelar
    assert.equal((await api.get('/sessoes/andamento')).corpo, null);
  });
});

describe('séries da sessão', () => {
  let sessao, item, outro, deOutroTreino;
  before(async () => {
    const { treinos } = await cenario();
    sessao = (await api.post('/sessoes', { treino_id: treinos[0].id })).corpo;
    [item, outro] = treinos[0].exercicios;
    deOutroTreino = treinos[1].exercicios[0];
    await api.put(`/treino-exercicios/${item.id}`, { series: 2 });
  });

  test('toque duplicado (mesmo número de série) é recusado com 409', async () => {
    assert.equal((await marcarSerie(sessao.id, item.id, { numero: 1 })).status, 201);
    assert.equal((await marcarSerie(sessao.id, item.id, { numero: 1 })).status, 409);
  });

  test('não passa do número de séries do exercício (409)', async () => {
    assert.equal((await marcarSerie(sessao.id, item.id)).status, 201);   // 2ª e última
    const r = await marcarSerie(sessao.id, item.id);
    assert.equal(r.status, 409);
    assert.match(r.corpo.erro, /já foram registradas/);
  });

  test('carga e repetições opcionais; valida limites', async () => {
    assert.equal((await api.post(`/sessoes/${sessao.id}/series`, { treino_exercicio_id: outro.id })).status, 201);   // sem carga nem reps
    assert.equal((await marcarSerie(sessao.id, outro.id, { carga_kg: -5 })).status, 400);
    assert.equal((await marcarSerie(sessao.id, outro.id, { carga_kg: 1001 })).status, 400);
    assert.equal((await marcarSerie(sessao.id, outro.id, { repeticoes: 0 })).status, 400);
    assert.equal((await marcarSerie(sessao.id, outro.id, { repeticoes: 101 })).status, 400);
    assert.equal((await marcarSerie(sessao.id, outro.id, { repeticoes: '8-12' })).status, 400);
  });

  test('recusa exercício de outro treino e sessão inexistente', async () => {
    assert.equal((await marcarSerie(sessao.id, deOutroTreino.id)).status, 400);
    assert.equal((await marcarSerie(999999, item.id)).status, 404);
  });

  test('desfaz só a última série de um exercício', async () => {
    const { corpo: sessoes } = await api.get(`/sessoes/${sessao.id}`);
    const doItem = sessoes.series.filter((s) => s.treino_exercicio_id === item.id);
    const primeira = doItem.find((s) => s.numero === 1);
    const ultima = doItem.find((s) => s.numero === 2);
    assert.equal((await api.del(`/sessoes/${sessao.id}/series/${primeira.id}`)).status, 409);
    assert.equal((await api.del(`/sessoes/${sessao.id}/series/${ultima.id}`)).status, 200);
    assert.equal((await api.del(`/sessoes/${sessao.id}/series/999999`)).status, 404);
  });
});

describe('regras de conclusão, início e exclusão', () => {
  test('não conclui treino sem nenhuma série (409), mas dá para cancelar', async () => {
    const { treinos } = await cenario();
    const s = (await api.post('/sessoes', { treino_id: treinos[0].id })).corpo;
    const r = await api.post(`/sessoes/${s.id}/concluir`);
    assert.equal(r.status, 409);
    assert.match(r.corpo.erro, /ao menos uma série/);
    assert.equal((await api.del(`/sessoes/${s.id}`)).status, 204);
  });

  test('concluir sessão inexistente ou já concluída dá 404; cancelar sessão concluída dá 404', async () => {
    assert.equal((await api.post('/sessoes/999999/concluir')).status, 404);
    const concluida = (await api.get('/sessoes/historico')).corpo[0];
    assert.equal((await api.post(`/sessoes/${concluida.id}/concluir`)).status, 404);
    assert.equal((await api.del(`/sessoes/${concluida.id}`)).status, 404);
  });

  test('iniciar exige treino existente; treino de tipo inativo é recusado', async () => {
    assert.equal((await api.chamar('POST', '/sessoes')).status, 400);
    assert.equal((await api.post('/sessoes', {})).status, 400);
    assert.equal((await api.post('/sessoes', { treino_id: 999999 })).status, 404);
    const { corpo: tipo } = await api.post('/tipos-treino', { nome: 'Outro tipo' });
    const inativo = (await api.get('/tipos-treino')).corpo.find((t) => !t.ativo && t.id !== tipo.id);
    await api.put(`/tipos-treino/${tipo.id}/ativar`);
    const { corpo: treino } = await api.post('/treinos', { nome: 'Do outro tipo', tipo_id: tipo.id, divisao: 'A' });
    await api.put(`/tipos-treino/${inativo.id}/ativar`);   // o tipo "Outro tipo" deixa de ser o ativo
    const r = await api.post('/sessoes', { treino_id: treino.id });
    assert.equal(r.status, 409);
    assert.match(r.corpo.erro, /tipo ativo/);
  });

  test('não exclui treino nem grupo com sessão em andamento (409)', async () => {
    const { tipo, treinos } = await cenario();
    const treino = treinos[0];
    await api.post('/sessoes', { treino_id: treino.id });
    assert.equal((await api.del(`/treinos/${treino.id}`)).status, 409);
    assert.equal((await api.del(`/tipos-treino/${tipo.id}/grupo`)).status, 409);
    const aberta = (await api.get('/sessoes/andamento')).corpo;
    await api.del(`/sessoes/${aberta.id}`);
    assert.equal((await api.del(`/treinos/${treino.id}`)).status, 204);
  });

  test('histórico respeita o limite pedido e ignora valores inválidos', async () => {
    assert.ok((await api.get('/sessoes/historico?limite=1')).corpo.length <= 1);
    for (const limite of ['abc', '0', '-3', '99999']) {
      const r = await api.get(`/sessoes/historico?limite=${limite}`);
      assert.equal(r.status, 200, limite);
      assert.ok(r.corpo.length <= 100);
    }
  });
});

describe('progressão', () => {
  test('cargas anotadas aparecem na progressão do exercício e do perfil, com a mais recente como atual', async () => {
    const { treinos } = await cenario();
    const item = treinos[0].exercicios[0];
    await api.post(`/treino-exercicios/${item.id}/cargas`, { carga_kg: 30, data: '2026-01-01' });
    await api.post(`/treino-exercicios/${item.id}/cargas`, { carga_kg: 35, data: '2026-02-01' });
    const { status, corpo } = await api.get(`/exercicios/${item.exercicio_id}/progressao`);
    assert.equal(status, 200);
    assert.equal(corpo.pontos.length, 2);
    assert.deepEqual(corpo.pontos.map((p) => p.carga_max_kg), [30, 35]);
    assert.equal(corpo.resumo.variacao_kg, 5);
    const geral = (await api.get('/perfil/progressao')).corpo;
    assert.ok(geral.some((e) => e.exercicio_id === item.exercicio_id || e.id === item.exercicio_id));
  });

  test('exercício sem cargas fica fora da progressão do perfil', async () => {
    const { treinos } = await cenario();
    const item = treinos[0].exercicios[1];
    const geral = (await api.get('/perfil/progressao')).corpo;
    assert.ok(!geral.some((e) => e.exercicio_id === item.exercicio_id || e.id === item.exercicio_id));
  });
});
