import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { iniciarServidor } from './servidor.js';

let api;
before(async () => { api = await iniciarServidor(); });
after(() => api.parar());

describe('perfil', () => {
  test('GET devolve o perfil com os valores derivados da composição corporal', async () => {
    const { status, corpo } = await api.get('/perfil');
    assert.equal(status, 200);
    assert.equal(typeof corpo.nome, 'string');
    // massa livre = peso * (1 - %gordura/100); basal (Katch-McArdle) = 370 + 21,6 * massa livre
    const livre = corpo.peso_kg * (1 - corpo.percentual_gordura / 100);
    assert.ok(Math.abs(corpo.massa_livre_gordura_kg - livre) < 0.1);
    assert.ok(Math.abs(corpo.basal_kcal - (370 + 21.6 * livre)) < 2);
  });

  test('PUT salva o perfil e registra a medida do dia (salvar de novo no dia atualiza, não duplica)', async () => {
    const dados = { nome: 'Ana', idade: 30, peso_kg: 70, altura_cm: 170, objetivo: 'Saúde', percentual_gordura: 20 };
    assert.equal((await api.put('/perfil', dados)).status, 200);
    assert.equal((await api.get('/perfil')).corpo.nome, 'Ana');
    const antes = (await api.get('/perfil/medidas')).corpo.length;
    await api.put('/perfil', { ...dados, peso_kg: 69 });
    const medidas = (await api.get('/perfil/medidas')).corpo;
    assert.equal(medidas.length, antes);
    assert.equal(medidas.at(-1).peso_kg, 69);
  });

  test('PUT aceita só o nome (demais campos vazios ou nulos)', async () => {
    const { status } = await api.put('/perfil', { nome: 'Só nome', idade: '', peso_kg: null, objetivo: '   ' });
    assert.equal(status, 200);
    const perfil = (await api.get('/perfil')).corpo;
    assert.equal(perfil.nome, 'Só nome');
    assert.equal(perfil.peso_kg, null);
    assert.equal(perfil.objetivo, null);
  });

  test('PUT aceita os valores exatamente nos limites', async () => {
    for (const dados of [
      { nome: 'Min', idade: 10, peso_kg: 20, altura_cm: 100, percentual_gordura: 1 },
      { nome: 'Max', idade: 120, peso_kg: 400, altura_cm: 260, percentual_gordura: 70 },
    ]) assert.equal((await api.put('/perfil', dados)).status, 200);
  });

  test('PUT recusa campos fora dos limites, textos longos e tipos errados com 400 e mensagem clara', async () => {
    const base = { nome: 'Ana', idade: 30, peso_kg: 70, altura_cm: 170 };
    const casos = [
      [{ ...base, nome: '' }, /Nome é obrigatório/],
      [{ ...base, nome: 'x'.repeat(61) }, /Nome deve ter no máximo 60/],
      [{ ...base, idade: 9 }, /Idade/],
      [{ ...base, idade: 30.5 }, /Idade deve ser um número inteiro/],
      [{ ...base, peso_kg: 19 }, /Peso/],
      [{ ...base, peso_kg: -70 }, /Peso/],
      [{ ...base, altura_cm: 261 }, /Altura/],
      [{ ...base, percentual_gordura: 71 }, /% de gordura/],
      [{ ...base, percentual_gordura: 0 }, /% de gordura/],
      [{ ...base, objetivo: 123 }, /Objetivo deve ser um texto/],
    ];
    for (const [corpo, msg] of casos) {
      const r = await api.put('/perfil', corpo);
      assert.equal(r.status, 400, JSON.stringify(corpo));
      assert.match(r.corpo.erro, msg);
    }
  });

  test('PUT sem corpo ou com JSON quebrado responde 400, nunca 500', async () => {
    assert.equal((await api.chamar('PUT', '/perfil')).status, 400);
    const res = await fetch(`${api.base}/api/perfil`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: '{quebrado' });
    assert.equal(res.status, 400);
    assert.match((await res.json()).erro, /JSON inválido/);
  });
});

describe('exercícios', () => {
  test('cria, lista, edita e exclui', async () => {
    const criado = await api.post('/exercicios', { nome: '  Supino inclinado ', grupo_muscular: 'Peito' });
    assert.equal(criado.status, 201);
    assert.equal(criado.corpo.nome, 'Supino inclinado');
    const id = criado.corpo.id;
    assert.ok((await api.get('/exercicios')).corpo.some((e) => e.id === id));
    const editado = await api.put(`/exercicios/${id}`, { nome: 'Supino 30°', grupo_muscular: 'Peito' });
    assert.equal(editado.corpo.nome, 'Supino 30°');
    assert.equal((await api.del(`/exercicios/${id}`)).status, 204);
    assert.equal((await api.del(`/exercicios/${id}`)).status, 404);
  });

  test('nome e grupo são obrigatórios e têm limite de tamanho', async () => {
    for (const corpo of [{}, { nome: 'X' }, { grupo_muscular: 'Y' }, { nome: '   ', grupo_muscular: 'Y' }, { nome: 'x'.repeat(61), grupo_muscular: 'Y' }, { nome: 'X', grupo_muscular: 'y'.repeat(41) }]) {
      assert.equal((await api.post('/exercicios', corpo)).status, 400, JSON.stringify(corpo));
    }
  });

  test('nome repetido responde 409', async () => {
    await api.post('/exercicios', { nome: 'Duplicado', grupo_muscular: 'Teste' });
    const r = await api.post('/exercicios', { nome: 'Duplicado', grupo_muscular: 'Teste' });
    assert.equal(r.status, 409);
    assert.match(r.corpo.erro, /Já existe/);
  });

  test('editar ou excluir id inexistente responde 404', async () => {
    assert.equal((await api.put('/exercicios/999999', { nome: 'X', grupo_muscular: 'Y' })).status, 404);
    assert.equal((await api.del('/exercicios/999999')).status, 404);
  });

  test('não exclui exercício que está em um treino (409)', async () => {
    const treino = (await api.get('/treinos')).corpo[0];
    const item = (await api.get(`/treinos/${treino.id}`)).corpo.exercicios[0];
    const r = await api.del(`/exercicios/${item.exercicio_id}`);
    assert.equal(r.status, 409);
  });

  test('progressão de exercício sem nenhuma carga registrada vem vazia, não com erro', async () => {
    const { corpo: criado } = await api.post('/exercicios', { nome: 'Sem histórico', grupo_muscular: 'Teste' });
    const r = await api.get(`/exercicios/${criado.id}/progressao`);
    assert.equal(r.status, 200);
    assert.deepEqual(r.corpo.pontos, []);
  });
});
