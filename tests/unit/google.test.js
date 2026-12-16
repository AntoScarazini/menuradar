const test = require('node:test');
const assert = require('node:assert/strict');
const { placeToBusiness, searchBusinesses } = require('../../js/core/google.js');

const place = {
  id: 'ChIJabc', displayName: 'Heladería Polar', formattedAddress: 'Av. 4, Mérida, Venezuela',
  location: { lat: () => 8.59, lng: () => -71.14 }, nationalPhoneNumber: '0274-2521234',
  internationalPhoneNumber: '+58 274-2521234', websiteURI: null, rating: 4.6, userRatingCount: 812,
  regularOpeningHours: { weekdayDescriptions: ['lunes: 10:00–22:00', 'martes: 10:00–22:00'] }, businessStatus: 'OPERATIONAL'
};

test('placeToBusiness convierte un lugar de Google', () => {
  const b = placeToBusiness(place, 'heladeria');
  assert.deepEqual(b, {
    id: 'g:ChIJabc', source: 'google', name: 'Heladería Polar', cat: 'heladeria', lat: 8.59, lon: -71.14,
    address: 'Av. 4, Mérida, Venezuela', phone: '+58 274-2521234', website: '', hasWebsite: false, social: '',
    hours: 'lunes: 10:00–22:00; martes: 10:00–22:00', cuisine: '', rating: 4.6, reviews: 812
  });
});

test('placeToBusiness detecta web propia', () => {
  assert.equal(placeToBusiness({ ...place, websiteURI: 'https://polar.com' }, 'heladeria').hasWebsite, true);
});

const osmResult = { items: [{ id: 'osm:node/1' }], truncated: false };
const googleResult = { items: [{ id: 'g:1' }], truncated: false };
const area = { kind: 'bbox', s: 0, w: 0, n: 1, e: 1 };

test('searchBusinesses usa OpenStreetMap si Google está apagado', async () => {
  const out = await searchBusinesses(['bar'], area, { settings: { useGoogle: false, googleKey: 'k' }, bounds: area },
    { osm: async () => osmResult, google: async () => { throw new Error('no debía llamarse'); } });
  assert.equal(out, osmResult);
});

test('searchBusinesses usa Google si está activo y hay clave', async () => {
  let args;
  const out = await searchBusinesses(['bar'], area, { settings: { useGoogle: true, googleKey: 'k' }, bounds: area },
    { osm: async () => osmResult, google: async (...a) => { args = a; return googleResult; } });
  assert.equal(out, googleResult);
  assert.deepEqual(args.slice(0, 3), [['bar'], area, 'k']);
});

test('searchBusinesses vuelve a OpenStreetMap si Google falla y lo avisa', async () => {
  const out = await searchBusinesses(['bar'], area, { settings: { useGoogle: true, googleKey: 'k' }, bounds: area },
    { osm: async () => ({ ...osmResult }), google: async () => { throw new Error('clave inválida'); } });
  assert.deepEqual(out.items, osmResult.items);
  assert.match(out.note, /clave inválida/);
  assert.match(out.note, /OpenStreetMap/);
});
