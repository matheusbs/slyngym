import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { restaurarDescanso, serializarDescanso } from '../src/utils/descansoSalvo.js';

const AGORA = 1_700_000_000_000;
const descanso = { fim: AGORA + 45_000, total: 60, titulo: 'Descanso entre séries', detalhe: 'Supino · série 2/4 feita' };

describe('descanso guardado no aparelho', () => {
  test('ida e volta: o que foi guardado volta igual enquanto ainda está correndo', () => {
    assert.deepEqual(restaurarDescanso(serializarDescanso(descanso), AGORA), descanso);
  });

  test('o tempo que passou com a página fechada conta: restam menos segundos, não 60 de novo', () => {
    const depois = restaurarDescanso(serializarDescanso(descanso), AGORA + 30_000);
    assert.equal(Math.ceil((depois.fim - (AGORA + 30_000)) / 1000), 15);
  });

  test('descanso que já terminou não volta (nada de bip ao abrir o app)', () => {
    assert.equal(restaurarDescanso(serializarDescanso(descanso), AGORA + 45_000), null);
    assert.equal(restaurarDescanso(serializarDescanso(descanso), AGORA + 600_000), null);
  });

  test('sem nada guardado, null ou texto vazio: nenhum descanso', () => {
    assert.equal(serializarDescanso(null), '');
    for (const v of [undefined, null, '']) assert.equal(restaurarDescanso(v, AGORA), null);
  });

  test('conteúdo corrompido ou adulterado é ignorado', () => {
    for (const v of ['{quebrado', 'null', '42', '"texto"', '[]', '{}',
      JSON.stringify({ ...descanso, fim: 'amanhã' }),
      JSON.stringify({ ...descanso, total: 0 }),
      JSON.stringify({ ...descanso, total: -5 }),
      JSON.stringify({ ...descanso, fim: AGORA + 10 * 3600_000 })]) {
      assert.equal(restaurarDescanso(v, AGORA), null, v);
    }
  });

  test('título e detalhe ausentes ou de tipo errado ganham valores seguros', () => {
    const d = restaurarDescanso(JSON.stringify({ fim: AGORA + 5000, total: 30, titulo: 7, detalhe: null }), AGORA);
    assert.equal(d.titulo, 'Descanso');
    assert.equal(d.detalhe, '');
  });
});
