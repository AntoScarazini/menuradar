const test = require('node:test');
const assert = require('node:assert/strict');
const { scoreBusiness } = require('../../js/core/score.js');

const base = { name: 'X', source: 'osm', hasWebsite: false, phone: '', hours: '', cuisine: '', rating: null, reviews: null };

test('sin web, con teléfono y horario → 90, alto', () => {
  const r = scoreBusiness({ ...base, phone: '123', hours: 'Mo-Su 10-22' });
  assert.equal(r.score, 90);
  assert.equal(r.level, 'alto');
  assert.ok(r.reasons.includes('Sin web registrada en el mapa'));
  assert.ok(r.reasons.includes('Contacto disponible'));
});

test('con web y sin teléfono → 40, bajo', () => {
  const r = scoreBusiness({ ...base, hasWebsite: true });
  assert.equal(r.score, 40);
  assert.equal(r.level, 'bajo');
  assert.ok(!r.reasons.some(x => x.startsWith('Sin web')));
});

test('sin web y sin teléfono → 70, medio', () => {
  assert.deepEqual(
    (({ score, level }) => ({ score, level }))(scoreBusiness(base)),
    { score: 70, level: 'medio' });
});

test('calificación y reseñas de Google suman y el tope es 100', () => {
  const r = scoreBusiness({ ...base, phone: '1', hours: 'x', cuisine: 'pizza', rating: 4.6, reviews: 320 });
  assert.equal(r.score, 100);
  assert.ok(r.reasons.some(s => s.includes('4.6')));
});

test('con datos de Google, la falta de web se afirma como "Sin web propia"', () => {
  assert.ok(scoreBusiness({ ...base, source: 'google' }).reasons.includes('Sin web propia'));
});

test('webLabel distingue OpenStreetMap de Google', () => {
  const { webLabel } = require('../../js/core/score.js');
  assert.equal(webLabel({ source: 'osm', hasWebsite: false }), 'Web no registrada');
  assert.equal(webLabel({ source: 'google', hasWebsite: false }), 'Sin web');
  assert.equal(webLabel({ source: 'osm', hasWebsite: true }), 'Tiene web');
});
