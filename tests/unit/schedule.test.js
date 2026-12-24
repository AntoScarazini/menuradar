const test = require('node:test');
const assert = require('node:assert/strict');
const { parseDay, statusAt, localNow, groupDays, formatRanges } = require('../../js/core/schedule.js');

const A = '12-15, 19-23', B = '12-15, 19-23:30';
const atrevida = [A, A, A, A, A, B, B].map(parseDay);

test('parseDay entiende franjas con coma y minutos', () => {
  assert.deepEqual(parseDay('12-15, 19-23:30'), [[720, 900], [1140, 1410]]);
});

test('parseDay entiende "a", "y", puntos y h', () => {
  assert.deepEqual(parseDay('12:00 a 15:00 y 19.30 a 23 h'), [[720, 900], [1170, 1380]]);
});

test('parseDay con franja que pasa la medianoche', () => {
  assert.deepEqual(parseDay('20-02'), [[1200, 1560]]);
});

test('parseDay vacío es cerrado y lo que no entiende es null', () => {
  assert.deepEqual(parseDay(''), []);
  assert.deepEqual(parseDay('   '), []);
  assert.equal(parseDay('mediodía'), null);
  assert.equal(parseDay('12 a'), null);
  assert.equal(parseDay('25-26'), null);
});

test('statusAt: viernes 23:10 está abierto hasta las 23:30', () => {
  assert.deepEqual(statusAt(atrevida, { day: 5, min: 1390 }), { open: true, until: 1410 });
});

test('statusAt: jueves 23:10 está cerrado y abre mañana a las 12', () => {
  assert.deepEqual(statusAt(atrevida, { day: 4, min: 1390 }), { open: false, opensAt: 720, tomorrow: true });
});

test('statusAt: lunes 16:00 está cerrado y abre hoy a las 19', () => {
  assert.deepEqual(statusAt(atrevida, { day: 1, min: 960 }), { open: false, opensAt: 1140, tomorrow: false });
});

test('statusAt: franja del sábado que pasa la medianoche sigue abierta el domingo a la 1', () => {
  const days = ['', '', '', '', '', '', '20-02'].map(parseDay);
  assert.deepEqual(statusAt(days, { day: 0, min: 60 }), { open: true, until: 120 });
});

test('statusAt sin datos para hoy o sin aperturas devuelve null', () => {
  const bad = atrevida.slice(); bad[1] = null;
  assert.equal(statusAt(bad, { day: 1, min: 600 }), null);
  assert.equal(statusAt(Array(7).fill([]), { day: 1, min: 600 }), null);
});

test('localNow usa la hora del lugar', () => {
  assert.deepEqual(localNow('America/Montevideo', new Date('2026-12-25T02:30:00Z')), { day: 4, min: 1410 });
});

test('statusAt y localNow se pueden embeber con toString', () => {
  const f = new Function(`${localNow.toString()}; ${statusAt.toString()}; return statusAt;`)();
  assert.deepEqual(f(atrevida, { day: 5, min: 1390 }), { open: true, until: 1410 });
});

test('groupDays agrupa domingo a jueves y viernes con sábado', () => {
  assert.deepEqual(groupDays(atrevida).map(g => g.days), [[0, 1, 2, 3, 4], [5, 6]]);
});

test('groupDays separa días cerrados y omite los que no se entienden', () => {
  const days = ['', '9-18', '9-18', null, '9-18', '9-18', '10-14'].map(d => (d == null ? null : parseDay(d)));
  assert.deepEqual(groupDays(days).map(g => g.days), [[1, 2], [4, 5], [6], [0]]);
  assert.deepEqual(groupDays(days)[3].ranges, []);
});

test('formatRanges', () => {
  assert.equal(formatRanges([[720, 900], [1140, 1410]]), '12–15 · 19–23:30 h');
  assert.equal(formatRanges([[1200, 1560]]), '20–02 h');
});
