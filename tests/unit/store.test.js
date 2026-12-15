require('fake-indexeddb/auto');
const test = require('node:test');
const assert = require('node:assert/strict');
const { openStore, DEFAULT_SETTINGS } = require('../../js/core/store.js');

test('put, get, all y del en prospectos', async () => {
  const s = await openStore('t-crud');
  await s.put('prospects', { id: 'osm:node/1', name: 'Uno' });
  await s.put('prospects', { id: 'osm:node/2', name: 'Dos' });
  assert.equal((await s.get('prospects', 'osm:node/1')).name, 'Uno');
  assert.equal((await s.all('prospects')).length, 2);
  await s.del('prospects', 'osm:node/1');
  assert.equal(await s.get('prospects', 'osm:node/1'), undefined);
  assert.deepEqual((await s.all('prospects')).map(p => p.id), ['osm:node/2']);
});

test('put exige id', async () => {
  const s = await openStore('t-id');
  await assert.rejects(s.put('menus', { name: 'sin id' }), /id/);
});

test('respaldo: exportAll en una base e importAll en otra', async () => {
  const a = await openStore('t-a');
  await a.put('prospects', { id: 'p1', name: 'Café' });
  await a.put('menus', { id: 'm1', name: 'Menú' });
  await a.put('settings', { ...DEFAULT_SETTINGS, agency: 'Mi marca' });
  const data = await a.exportAll();
  assert.equal(data.version, 1);
  const b = await openStore('t-b');
  await b.put('prospects', { id: 'viejo', name: 'se borra' });
  await b.importAll(JSON.parse(JSON.stringify(data)));
  assert.deepEqual(await b.all('prospects'), [{ id: 'p1', name: 'Café' }]);
  assert.deepEqual(await b.all('menus'), [{ id: 'm1', name: 'Menú' }]);
  assert.equal((await b.get('settings', 'main')).agency, 'Mi marca');
});

test('importAll rechaza un respaldo de otra versión', async () => {
  const s = await openStore('t-v');
  await assert.rejects(s.importAll({ version: 2 }), /respaldo/);
});

test('ajustes por defecto', () => {
  assert.equal(DEFAULT_SETTINGS.id, 'main');
  assert.equal(DEFAULT_SETTINGS.countryCode, '58');
  assert.ok(DEFAULT_SETTINGS.pitch.includes('{negocio}'));
});
