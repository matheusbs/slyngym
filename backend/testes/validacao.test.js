import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

// validacao.js importa o banco: aponta para um arquivo temporário antes de carregar o módulo
process.env.DB_PATH = join(mkdtempSync(join(tmpdir(), 'slyngym-val-')), 'teste.db');
const v = await import('../src/validacao.js');
const { ErroHttp } = await import('../src/erros.js');

const recusa = (fn, status, trecho) => assert.throws(fn, (e) => {
  assert.ok(e instanceof ErroHttp, 'deve ser ErroHttp');
  assert.equal(e.status, status);
  if (trecho) assert.match(e.message, trecho);
  return true;
});

test('inteiro: aceita inteiros dentro da faixa, inclusive como texto e nos limites', () => {
  assert.equal(v.inteiro(5, 'Séries', 1, 20), 5);
  assert.equal(v.inteiro('12', 'Séries', 1, 20), 12);
  assert.equal(v.inteiro(1, 'Séries', 1, 20), 1);
  assert.equal(v.inteiro(20, 'Séries', 1, 20), 20);
  assert.equal(v.inteiro(0, 'Descanso', 0, 600), 0);
});

test('inteiro: recusa negativo, zero fora da faixa, decimal, faixa de texto, vazio e nulos', () => {
  for (const ruim of [-1, 0, 21, '8-12', '30s', 2.5, '2.5', '', null, undefined, NaN, true, [], {}]) {
    recusa(() => v.inteiro(ruim, 'Séries', 1, 20), 400, /Séries deve ser um número inteiro entre 1 e 20/);
  }
});

test('inteiro: sem máximo, a mensagem diz "maior que zero" ou "maior ou igual a zero"', () => {
  recusa(() => v.inteiro(0, 'Itens'), 400, /maior que zero/);
  recusa(() => v.inteiro(-1, 'Itens', 0), 400, /maior ou igual a zero/);
});

test('inteiroDe: usa os limites de séries (1-20) e repetições (1-100)', () => {
  assert.equal(v.inteiroDe('20', 'series'), 20);
  assert.equal(v.inteiroDe(100, 'repeticoes'), 100);
  recusa(() => v.inteiroDe(21, 'series'), 400, /Séries/);
  recusa(() => v.inteiroDe(101, 'repeticoes'), 400, /Repetições/);
  recusa(() => v.inteiroDe(0, 'series'), 400);
});

test('decimalOpcional: vazio vira null; número válido volta como Number; fora da faixa é recusado', () => {
  for (const vazio of [null, undefined, '']) assert.equal(v.decimalOpcional(vazio, '% de gordura', 1, 70), null);
  assert.equal(v.decimalOpcional('22.5', '% de gordura', 1, 70), 22.5);
  assert.equal(v.decimalOpcional(1, '% de gordura', 1, 70), 1);
  assert.equal(v.decimalOpcional(70, '% de gordura', 1, 70), 70);
  for (const ruim of [0.9, 70.1, 'abc', Infinity]) recusa(() => v.decimalOpcional(ruim, '% de gordura', 1, 70), 400, /% de gordura/);
});

test('texto: apara espaços e troca caracteres de controle por espaço', () => {
  assert.equal(v.texto('  Supino reto  ', 'nome'), 'Supino reto');
  assert.equal(v.texto('Supino\u0007reto', 'nome'), 'Supino reto');
});

test('texto: vazio vira null, ou erro quando obrigatório (inclusive nulo e só espaços)', () => {
  for (const vazio of ['', '   ', null, undefined]) {
    assert.equal(v.texto(vazio, 'descricao'), null);
    recusa(() => v.texto(vazio, 'nome', true), 400, /Nome é obrigatório/);
  }
});

test('texto: respeita o máximo de caracteres e recusa tipos que não são texto', () => {
  assert.equal(v.texto('a'.repeat(60), 'nome'), 'a'.repeat(60));
  recusa(() => v.texto('a'.repeat(61), 'nome'), 400, /no máximo 60/);
  for (const naoTexto of [123, true, {}, []]) recusa(() => v.texto(naoTexto, 'nome'), 400, /deve ser um texto/);
});

test('numeroDe: vazio vira null, valores nos limites passam, decimais só quando permitido', () => {
  for (const vazio of [null, undefined, '']) assert.equal(v.numeroDe(vazio, 'peso'), null);
  assert.equal(v.numeroDe('72.5', 'peso'), 72.5);
  assert.equal(v.numeroDe(20, 'peso'), 20);
  assert.equal(v.numeroDe(400, 'peso'), 400);
  assert.equal(v.numeroDe(0, 'carga'), 0);
  assert.equal(v.numeroDe(36, 'idade', true), 36);
  recusa(() => v.numeroDe(36.5, 'idade', true), 400, /inteiro/);
});

test('numeroDe: recusa fora da faixa, texto, booleano e infinito', () => {
  for (const ruim of [19.9, 400.1, -5, 'abc', true, false, Infinity, NaN]) {
    recusa(() => v.numeroDe(ruim, 'peso'), 400, /Peso deve ser um número entre 20 e 400/);
  }
  recusa(() => v.numeroDe(1001, 'carga'), 400, /Carga/);
});

test('dataPassada: aceita hoje e datas passadas reais (inclusive 29/02 de ano bissexto)', () => {
  const d = new Date();
  const hoje = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  assert.equal(v.dataPassada(hoje, 'Data'), hoje);
  assert.equal(v.dataPassada('2024-02-29', 'Data'), '2024-02-29');
  assert.equal(v.dataPassada('2000-01-01', 'Data'), '2000-01-01');
});

test('dataPassada: recusa formato errado, data inexistente, nulos e futuro', () => {
  for (const ruim of ['banana', '2026-02-31', '2023-02-29', '2026-13-01', '2026-1-1', '01/12/2026', '', null, undefined, 20260101]) {
    recusa(() => v.dataPassada(ruim, 'Data'), 400, /Data deve ser uma data no formato AAAA-MM-DD/);
  }
  recusa(() => v.dataPassada('2099-01-01', 'Data'), 400, /não pode ser no futuro/);
});

test('exigirExistente: passa quando o registro existe e responde com o status pedido quando não', () => {
  v.exigirExistente('treinos', 1, 404, 'Treino não encontrado');   // o banco novo já vem com treinos de exemplo
  recusa(() => v.exigirExistente('treinos', 999999, 404, 'Treino não encontrado'), 404, /Treino não encontrado/);
  recusa(() => v.exigirExistente('tipos_treino', 999999, 400, 'Tipo inexistente'), 400, /Tipo inexistente/);
  recusa(() => v.exigirExistente('treinos', '999999', 404, 'x'), 404);   // ids de rota chegam como texto
});

test('exigirExistente: nome de tabela fora da lista é recusado (nunca vai para o SQL)', () => {
  assert.throws(() => v.exigirExistente('treinos; DROP TABLE treinos', 1, 404, 'x'), /Tabela não permitida/);
  assert.throws(() => v.exigirExistente('sqlite_master', 1, 404, 'x'), /Tabela não permitida/);
});

test('separarDivisoes: tira espaços e itens vazios', () => {
  assert.deepEqual(v.separarDivisoes('A,B,C'), ['A', 'B', 'C']);
  assert.deepEqual(v.separarDivisoes(' A , B ,, C '), ['A', 'B', 'C']);
  assert.deepEqual(v.separarDivisoes(''), []);
  assert.deepEqual(v.separarDivisoes(' , '), []);
});

test('limiteDe: usa o padrão quando ausente/inválido e segura entre 1 e o máximo', () => {
  assert.equal(v.limiteDe(undefined, 10, 100), 10);
  assert.equal(v.limiteDe('abc', 10, 100), 10);
  assert.equal(v.limiteDe('0', 10, 100), 10);
  assert.equal(v.limiteDe('-5', 10, 100), 1);
  assert.equal(v.limiteDe('5', 10, 100), 5);
  assert.equal(v.limiteDe('100', 10, 100), 100);
  assert.equal(v.limiteDe('9999', 10, 100), 100);
});
