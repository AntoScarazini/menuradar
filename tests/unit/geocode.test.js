const test = require('node:test');
const assert = require('node:assert/strict');
const fixture = require('../fixtures/nominatim-campos.json');
const { geocode } = require('../../js/core/geocode.js');

test('geocode consulta Nominatim y normaliza resultados', async () => {
  let asked;
  const fetchImpl = async url => { asked = url; return { ok: true, json: async () => fixture }; };
  const out = await geocode('Campos do Jordão', { fetchImpl });
  assert.ok(asked.startsWith('https://nominatim.openstreetmap.org/search?'));
  assert.ok(asked.includes('format=jsonv2') && asked.includes('accept-language=es'));
  assert.ok(asked.includes('q=Campos%20do%20Jord%C3%A3o'));
  assert.equal(out.length, 2);
  assert.deepEqual(out[0], {
    label: 'Campos do Jordão, São Paulo, Região Sudeste, Brasil', name: 'Campos do Jordão',
    lat: -22.6929855, lon: -45.5184918, osmType: 'relation', osmId: 298038,
    bbox: [-22.7971684, -22.589536, -45.6763136, -45.3994351]
  });
});

test('geocode con texto vacío no consulta y devuelve []', async () => {
  const out = await geocode('  ', { fetchImpl: async () => { throw new Error('no'); } });
  assert.deepEqual(out, []);
});

test('geocode con error del servidor lanza mensaje en español', async () => {
  await assert.rejects(geocode('x', { fetchImpl: async () => ({ ok: false, status: 503 }) }), /buscador de lugares/);
});

test('geocode no se queda colgado si el servidor no responde', async () => {
  await assert.rejects(geocode('x', { fetchImpl: () => new Promise(() => {}), timeoutMs: 50 }), /buscador de lugares/);
});
