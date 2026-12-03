import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { LIMITES, mensagemLimite, NUMEROS, TEXTO } from '../src/limites.js';
import { dataCurta, dia, duracao, hora, paraData, quando } from '../src/utils/datas.js';
import { separarDivisoes } from '../src/utils/divisoes.js';
import { formatarCronometro, formatarDescanso } from '../src/utils/tempo.js';

// Data local no formato do SQLite ("AAAA-MM-DD HH:MM:SS"), `diasAtras` dias antes de agora
function sqlite(diasAtras, horario = '10:00:00') {
  const d = new Date();
  d.setDate(d.getDate() - diasAtras);
  const dois = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())} ${horario}`;
}

describe('formatarDescanso', () => {
  test('menos de um minuto mostra segundos; a partir de um minuto mostra m:ss', () => {
    assert.equal(formatarDescanso(0), '0 s');
    assert.equal(formatarDescanso(45), '45 s');
    assert.equal(formatarDescanso(59), '59 s');
    assert.equal(formatarDescanso(60), '1:00');
    assert.equal(formatarDescanso(90), '1:30');
    assert.equal(formatarDescanso(605), '10:05');
  });
});

describe('formatarCronometro', () => {
  test('mm:ss até uma hora e h:mm:ss depois', () => {
    assert.equal(formatarCronometro(0), '00:00');
    assert.equal(formatarCronometro(307), '05:07');
    assert.equal(formatarCronometro(3599), '59:59');
    assert.equal(formatarCronometro(3600), '1:00:00');
    assert.equal(formatarCronometro(3907), '1:05:07');
  });
});

describe('duracao', () => {
  test('segundos, minutos arredondados e horas com minutos de dois dígitos', () => {
    assert.equal(duracao(0), '0 s');
    assert.equal(duracao(40), '40 s');
    assert.equal(duracao(60), '1 min');
    assert.equal(duracao(89), '1 min');
    assert.equal(duracao(90), '2 min');
    assert.equal(duracao(52 * 60), '52 min');
    assert.equal(duracao(3600), '1h 00min');
    assert.equal(duracao(65 * 60), '1h 05min');
  });
});

describe('datas do banco', () => {
  test('lê o formato do SQLite como horário local', () => {
    const d = paraData('2026-12-02 18:30:00');
    assert.equal([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()].join('-'), '2026-11-2-18-30');
    assert.equal(hora('2026-12-02 18:30:00'), '18:30');
    assert.equal(hora('2026-12-02 07:05:00'), '07:05');
    assert.equal(dia('2026-12-02 18:30:00'), '02/12');
  });

  test('dataCurta converte AAAA-MM-DD em DD/MM', () => {
    assert.equal(dataCurta('2026-12-02'), '02/12');
    assert.equal(dataCurta('2026-01-31'), '31/01');
  });

  test('quando: hoje, ontem e há N dias (comparando só as datas, não as horas)', () => {
    assert.equal(quando(sqlite(0, '00:00:01')), 'hoje');
    assert.equal(quando(sqlite(0, '23:59:59')), 'hoje');
    assert.equal(quando(sqlite(1, '23:59:59')), 'ontem');
    assert.equal(quando(sqlite(2)), 'há 2 dias');
    assert.equal(quando(sqlite(30)), 'há 30 dias');
  });
});

describe('separarDivisoes', () => {
  test('lista sem espaços nem itens vazios', () => {
    assert.deepEqual(separarDivisoes('A,B,C'), ['A', 'B', 'C']);
    assert.deepEqual(separarDivisoes(' A , B ,, C '), ['A', 'B', 'C']);
    assert.deepEqual(separarDivisoes('A'), ['A']);
    assert.deepEqual(separarDivisoes(''), []);
    assert.deepEqual(separarDivisoes(' , '), []);
  });
});

describe('limites dos campos', () => {
  test('séries e repetições têm faixas positivas e coerentes', () => {
    for (const { min, max } of Object.values(LIMITES)) {
      assert.ok(min >= 1 && max > min);
    }
    assert.deepEqual([LIMITES.series.min, LIMITES.series.max], [1, 20]);
    assert.deepEqual([LIMITES.repeticoes.min, LIMITES.repeticoes.max], [1, 100]);
  });

  test('números e textos têm limites definidos e nunca negativos', () => {
    for (const n of Object.values(NUMEROS)) assert.ok(n.min >= 0 && n.max > n.min);
    for (const max of Object.values(TEXTO)) assert.ok(Number.isInteger(max) && max > 0);
    assert.equal(NUMEROS.carga.min, 0);   // carga zero é válida (peso do corpo)
  });

  test('mensagemLimite descreve a faixa e diferencia inteiro de decimal', () => {
    assert.equal(mensagemLimite(LIMITES.series), 'Séries: use um número inteiro de 1 a 20');
    assert.equal(mensagemLimite(NUMEROS.carga), 'Carga: use um valor de 0 a 1000');
  });
});
