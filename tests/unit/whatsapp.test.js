const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizePhone, waLink, pitchText } = require('../../js/core/whatsapp.js');
const { DEFAULT_SETTINGS } = require('../../js/core/store.js');

test('normalizePhone quita el 0 troncal y agrega el código de país', () => {
  assert.equal(normalizePhone('0414-123 4567', '58'), '584141234567');
});

test('normalizePhone con número local brasileño', () => {
  assert.equal(normalizePhone('(11) 98765-4321', '55'), '5511987654321');
});

test('normalizePhone respeta el + internacional', () => {
  assert.equal(normalizePhone('+52 55 1234 5678', '58'), '525512345678');
});

test('normalizePhone respeta el prefijo 00 internacional', () => {
  assert.equal(normalizePhone('0034 612 345 678', '58'), '34612345678');
});

test('normalizePhone no duplica el código si ya viene', () => {
  assert.equal(normalizePhone('58 414 1234567', '58'), '584141234567');
});

test('normalizePhone devuelve null si es muy corto o vacío', () => {
  assert.equal(normalizePhone('12', '58'), null);
  assert.equal(normalizePhone('', '58'), null);
});

test('waLink arma el enlace con texto codificado', () => {
  assert.equal(waLink('584141234567', 'Hola & chao'), 'https://wa.me/584141234567?text=Hola%20%26%20chao');
});

test('pitchText reemplaza negocio, agencia y ciudad', () => {
  const t = pitchText({ name: 'Heladería Sol', address: 'Calle 1, Mérida' },
    { agency: 'Menús Pro', pitch: 'Hola {negocio}, soy de {agencia} en {ciudad}. {negocio}!' });
  assert.equal(t, 'Hola Heladería Sol, soy de Menús Pro en Mérida. Heladería Sol!');
});

test('pitchText sin ciudad deja "tu zona"', () => {
  const t = pitchText({ name: 'A', address: '' }, { agency: 'B', pitch: '{ciudad}' });
  assert.equal(t, 'tu zona');
});

test('Argentina: celular local con 15 pasa a 549 + área + número', () => {
  assert.equal(normalizePhone('011 15-2345-6789', '54'), '5491123456789');
  assert.equal(normalizePhone('0351 15 412-3456', '54'), '5493514123456');
});

test('Argentina: internacional sin el 9 de celulares lo agrega', () => {
  assert.equal(normalizePhone('+54 11 2345-6789', '58'), '5491123456789');
  assert.equal(normalizePhone('+54 9 11 2345-6789', '58'), '5491123456789');
});

test('pitchText pone el enlace del menú de muestra en {menu}', () => {
  const t = pitchText({ name: 'Luna' }, DEFAULT_SETTINGS, { menuUrl: 'https://x.github.io/menus/luna/' });
  assert.ok(t.split('\n')[1].includes('https://x.github.io/menus/luna/'));
  assert.ok(t.includes('Luna'));
});

test('pitchText sin menú publicado quita la línea de {menu}', () => {
  const t = pitchText({ name: 'Luna' }, DEFAULT_SETTINGS);
  assert.ok(!t.includes('{menu}'));
  assert.ok(!t.includes('Te preparé'));
  assert.equal(t.split('\n').length, 3);
});
