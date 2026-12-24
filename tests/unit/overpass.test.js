const test = require('node:test');
const assert = require('node:assert/strict');
const fixture = require('../fixtures/overpass-small.json');
const { CATEGORIES } = require('../../js/core/categories.js');
const { buildQuery, parseResponse, fetchBusinesses } = require('../../js/core/overpass.js');

test('categorías: ids esperados y plantilla de menú', () => {
  assert.deepEqual(CATEGORIES.map(c => c.id),
    ['restaurante', 'comida_rapida', 'cafeteria', 'heladeria', 'panaderia', 'bar']);
  for (const c of CATEGORIES) {
    assert.ok(c.label && c.osm.length && c.google && c.template.length, c.id);
  }
});

test('buildQuery con área de localidad', () => {
  const q = buildQuery(['heladeria'], { kind: 'area', osmId: 298038 });
  assert.match(q, /^\[out:json\]\[timeout:\d+\];/);
  assert.ok(q.includes('area(id:3600298038)->.a;'), q);
  assert.ok(q.includes('nwr["amenity"="ice_cream"](area.a);'), q);
  assert.ok(q.includes('nwr["shop"="ice_cream"](area.a);'), q);
  assert.ok(q.trim().endsWith('out center 400;'), q);
});

test('buildQuery con caja (lo que veo en el mapa)', () => {
  const q = buildQuery(['cafeteria'], { kind: 'bbox', s: -22.8, w: -45.7, n: -22.6, e: -45.4 });
  assert.ok(q.includes('nwr["amenity"="cafe"](-22.8,-45.7,-22.6,-45.4);'), q);
  assert.ok(!q.includes('area('), q);
});

test('buildQuery con radio desde un punto', () => {
  const q = buildQuery(['restaurante', 'bar'], { kind: 'around', lat: -22.73, lon: -45.59, radius: 1000 });
  assert.ok(q.includes('nwr["amenity"="restaurant"](around:1000,-22.73,-45.59);'), q);
  assert.ok(q.includes('nwr["amenity"="pub"](around:1000,-22.73,-45.59);'), q);
});

test('buildQuery rechaza categorías vacías', () => {
  assert.throws(() => buildQuery([], { kind: 'bbox', s: 0, w: 0, n: 1, e: 1 }), /tipo de negocio/);
});

test('parseResponse normaliza nodos y ways y descarta sin nombre', () => {
  const list = parseResponse(fixture);
  assert.equal(list.length, 2);
  const [ice, rest] = list;
  assert.deepEqual(
    { id: ice.id, source: ice.source, name: ice.name, cat: ice.cat, lat: ice.lat, lon: ice.lon },
    { id: 'osm:node/1001', source: 'osm', name: 'Sorveteria Montanha', cat: 'heladeria', lat: -22.7389, lon: -45.5912 });
  assert.equal(ice.address, 'Rua Djalma Forjaz 78, Campos do Jordão');
  assert.equal(ice.phone, '+55 12 3663-1234');
  assert.equal(ice.hasWebsite, false);
  assert.equal(ice.hours, 'Mo-Su 10:00-22:00');
  assert.equal(ice.rating, null);
  assert.equal(rest.id, 'osm:way/2001');
  assert.equal(rest.lat, -22.7402);
  assert.equal(rest.cat, 'restaurante');
  assert.equal(rest.hasWebsite, true);
  assert.equal(rest.website, 'https://example.org');
  assert.equal(rest.phone, '(12) 3662-4321');
  assert.equal(rest.cuisine, 'regional, brazilian');
});

function res(status, body) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

test('fetchBusinesses usa el siguiente servidor si el primero está ocupado', async () => {
  const calls = [];
  const fetchImpl = async (url, opts) => {
    calls.push(url);
    assert.equal(opts.method, 'POST');
    assert.match(opts.body, /^data=/);
    return calls.length === 1 ? res(429, {}) : res(200, fixture);
  };
  const out = await fetchBusinesses(['heladeria'], { kind: 'area', osmId: 1 },
    { fetchImpl, endpoints: ['https://a/api', 'https://b/api'] });
  assert.deepEqual(calls, ['https://a/api', 'https://b/api']);
  assert.equal(out.items.length, 2);
  assert.equal(out.truncated, false);
});

test('fetchBusinesses trata un error de red como servidor caído', async () => {
  let n = 0;
  const fetchImpl = async () => { if (n++ === 0) throw new TypeError('Failed to fetch'); return res(200, fixture); };
  const out = await fetchBusinesses(['heladeria'], { kind: 'area', osmId: 1 },
    { fetchImpl, endpoints: ['https://a/api', 'https://b/api'] });
  assert.equal(out.items.length, 2);
});

test('fetchBusinesses falla con mensaje claro si todos los servidores fallan', async () => {
  const fetchImpl = async () => res(504, {});
  await assert.rejects(
    fetchBusinesses(['heladeria'], { kind: 'area', osmId: 1 }, { fetchImpl, endpoints: ['https://a', 'https://b'] }),
    /servidor de mapas/);
});

test('fetchBusinesses marca truncado al llegar al tope de 400', async () => {
  const elements = Array.from({ length: 400 }, (_, i) =>
    ({ type: 'node', id: i + 1, lat: 1, lon: 1, tags: { amenity: 'cafe', name: 'Café ' + i } }));
  const fetchImpl = async () => res(200, { elements });
  const out = await fetchBusinesses(['cafeteria'], { kind: 'area', osmId: 1 }, { fetchImpl, endpoints: ['https://a'] });
  assert.equal(out.items.length, 400);
  assert.equal(out.truncated, true);
});

test('fetchBusinesses pasa al siguiente servidor si uno no responde nunca', async () => {
  let n = 0;
  const fetchImpl = (url, opts) => {
    n++;
    if (url === 'https://colgado') return new Promise(() => {}); /* nunca responde, ignora la señal */
    return Promise.resolve(res(200, fixture));
  };
  const out = await fetchBusinesses(['heladeria'], { kind: 'area', osmId: 1 },
    { fetchImpl, endpoints: ['https://colgado', 'https://b'], timeoutMs: 50 });
  assert.equal(n, 2);
  assert.equal(out.items.length, 2);
});


test('parseResponse marca las cadenas por su marca en OSM', () => {
  const el = (id, tags) => ({ type: 'node', id, lat: -34.9, lon: -54.9, tags: Object.assign({ amenity: 'fast_food' }, tags) });
  const out = parseResponse({ elements: [
    el(1, { name: 'Burger King', brand: 'Burger King' }),
    el(2, { name: "McDonald's", 'brand:wikidata': 'Q38076' }),
    el(3, { name: 'Chivitería Marcos' })
  ] });
  assert.deepEqual(out.map(b => b.chain), [true, true, false]);
});
