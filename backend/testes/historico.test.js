// Estatísticas do histórico (GET /sessoes/estatisticas) e detalhe de um treino concluído (GET /sessoes/:id).
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { iniciarServidor } from './servidor.js';

let api;
before(async () => { api = await iniciarServidor(); });
after(() => api.parar());

const estatisticas = async (q = '') => (await api.get(`/sessoes/estatisticas${q}`)).corpo;

describe('estatísticas do histórico', () => {
  test('sem treinos concluídos: tudo zerado, tempo médio nulo e 8 semanas (padrão) com 0 treinos', async () => {
    const e = await estatisticas();
    assert.equal(e.semanas, 8);
    assert.equal(e.treinos, 0);
    assert.equal(e.series, 0);
    assert.equal(e.tempo_medio_min, null);
    assert.equal(e.volume_total_kg, 0);
    assert.equal(e.media_treinos_por_semana, 0);
    assert.equal(e.treinos_por_semana.length, 8);
    assert.ok(e.treinos_por_semana.every((s) => s.treinos === 0));
  });

  test('as semanas começam numa segunda-feira, em ordem crescente e sem pular nenhuma', async () => {
    const { treinos_por_semana: s } = await estatisticas('?semanas=5');
    assert.equal(s.length, 5);
    for (const { semana } of s) assert.equal(new Date(`${semana}T00:00:00Z`).getUTCDay(), 1, semana);
    for (let i = 1; i < s.length; i++) {
      assert.equal((Date.parse(s[i].semana) - Date.parse(s[i - 1].semana)) / 86_400_000, 7);
    }
  });

  test('limite de semanas: valor inválido usa o padrão e o máximo é 52', async () => {
    assert.equal((await estatisticas('?semanas=abc')).treinos_por_semana.length, 8);
    assert.equal((await estatisticas('?semanas=999')).treinos_por_semana.length, 52);
    assert.equal((await estatisticas('?semanas=1')).treinos_por_semana.length, 1);
  });

  test('conta treino concluído na semana atual, soma o volume (carga × repetições) e ignora o não concluído', async () => {
    const { corpo: tipo } = await api.post('/tipos-treino', { nome: 'Tipo Estatística', divisoes: 'A' });
    await api.put(`/tipos-treino/${tipo.id}/ativar`);
    const { corpo: treino } = await api.post('/treinos', { nome: 'T Est', tipo_id: tipo.id, divisao: 'A' });
    const { corpo: ex } = await api.post('/exercicios', { nome: 'Ex Est', grupo_muscular: 'Teste' });
    const { corpo: item } = await api.post(`/treinos/${treino.id}/exercicios`, { exercicio_id: ex.id, series: 3 });

    const { corpo: sessao } = await api.post('/sessoes', { treino_id: treino.id });
    await api.post(`/sessoes/${sessao.id}/series`, { treino_exercicio_id: item.id, carga_kg: 50, repeticoes: 10 });
    await api.post(`/sessoes/${sessao.id}/series`, { treino_exercicio_id: item.id, carga_kg: 60, repeticoes: 8 });
    await api.post(`/sessoes/${sessao.id}/series`, { treino_exercicio_id: item.id });   // sem carga: não soma volume
    // ainda em andamento: não conta
    assert.equal((await estatisticas()).treinos, 0);
    assert.equal((await estatisticas()).volume_total_kg, 0);

    await api.post(`/sessoes/${sessao.id}/concluir`);
    const e = await estatisticas();
    assert.equal(e.treinos, 1);
    assert.equal(e.series, 3);
    assert.equal(e.volume_total_kg, 50 * 10 + 60 * 8);
    assert.equal(e.treinos_por_semana.at(-1).treinos, 1);   // a última semana da lista é a atual
    assert.equal(e.treinos_por_semana.reduce((t, s) => t + s.treinos, 0), 1);
    assert.equal(e.media_treinos_por_semana, 0.1);          // 1 treino em 8 semanas (arredondado a 1 casa)
    // treino durou menos de 1 min: fora da média de tempo (que ignora registros absurdos)
    assert.equal(e.tempo_medio_min, null);
  });
});

describe('detalhe de um treino do histórico', () => {
  test('devolve os exercícios com as séries (carga e repetições), volume e duração', async () => {
    const { corpo: tipo } = await api.post('/tipos-treino', { nome: 'Tipo Detalhe', divisoes: 'A' });
    await api.put(`/tipos-treino/${tipo.id}/ativar`);
    const { corpo: treino } = await api.post('/treinos', { nome: 'T Det', tipo_id: tipo.id, divisao: 'A' });
    const itens = [];
    for (const nome of ['Primeiro', 'Segundo']) {
      const { corpo: ex } = await api.post('/exercicios', { nome: `${nome} Det`, grupo_muscular: 'Teste' });
      itens.push((await api.post(`/treinos/${treino.id}/exercicios`, { exercicio_id: ex.id, series: 2 })).corpo);
    }
    const { corpo: sessao } = await api.post('/sessoes', { treino_id: treino.id });
    // marca o segundo exercício antes do primeiro: o detalhe segue a ordem do treino
    await api.post(`/sessoes/${sessao.id}/series`, { treino_exercicio_id: itens[1].id, carga_kg: 20, repeticoes: 12 });
    await api.post(`/sessoes/${sessao.id}/series`, { treino_exercicio_id: itens[0].id, carga_kg: 40, repeticoes: 10 });
    await api.post(`/sessoes/${sessao.id}/series`, { treino_exercicio_id: itens[0].id, carga_kg: 42.5, repeticoes: 8 });
    await api.post(`/sessoes/${sessao.id}/concluir`);

    const { status, corpo } = await api.get(`/sessoes/${sessao.id}`);
    assert.equal(status, 200);
    assert.equal(corpo.treino_nome, 'T Det');
    assert.equal(typeof corpo.duracao_seg, 'number');
    assert.deepEqual(corpo.exercicios.map((e) => e.nome), ['Primeiro Det', 'Segundo Det']);
    assert.deepEqual(corpo.exercicios[0].series, [
      { numero: 1, carga_kg: 40, repeticoes: 10 },
      { numero: 2, carga_kg: 42.5, repeticoes: 8 },
    ]);
    assert.equal(corpo.exercicios[0].volume_kg, 40 * 10 + 42.5 * 8);
    assert.equal(corpo.exercicios[1].volume_kg, 240);
    assert.equal(corpo.volume_kg, 400 + 340 + 240);
    assert.equal(corpo.series.length, 3);                    // lista plana original continua
  });

  test('sessão sem séries: lista de exercícios vazia e volume 0; sessão em andamento tem duracao_seg nula', async () => {
    const t = (await api.get('/sessoes/treinar')).corpo.treinos[0];
    const { corpo: sessao } = await api.post('/sessoes', { treino_id: t.id });
    const { corpo } = await api.get(`/sessoes/${sessao.id}`);
    assert.deepEqual(corpo.exercicios, []);
    assert.equal(corpo.volume_kg, 0);
    assert.equal(corpo.duracao_seg, null);
    await api.del(`/sessoes/${sessao.id}`);
  });

  test('sessão inexistente: 404; "estatisticas" não é confundida com um id', async () => {
    assert.equal((await api.get('/sessoes/999999')).status, 404);
    assert.equal((await api.get('/sessoes/estatisticas')).status, 200);
  });
});
