const test = require('node:test');
const assert = require('node:assert/strict');
const { newMenu, newItem, newCategory, newLocation, sampleMenuFor, formatPrice, slugify, escapeHtml, normalizeMenu, trField, translateMissing, TAGS, LANGS, FONTS } = require('../../js/core/menu.js');

test('slugify quita acentos, ñ y símbolos', () => {
  assert.equal(slugify('Heladería Ñandú & Co'), 'heladeria-nandu-co');
  assert.equal(slugify('  '), 'menu');
});

test('formatPrice con separador de miles y decimales', () => {
  assert.equal(formatPrice(1500, '$'), '$1.500');
  assert.equal(formatPrice(3.5, '$'), '$3,50');
  assert.equal(formatPrice('', '$'), '');
});

test('escapeHtml escapa los cinco caracteres', () => {
  assert.equal(escapeHtml(`<a href="x">'&'</a>`), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
});

test('newMenu completa valores por defecto', () => {
  const m = newMenu({ name: 'Sol' });
  assert.ok(m.id);
  assert.equal(m.name, 'Sol');
  assert.deepEqual(m.categories, []);
  assert.equal(m.isSample, false);
  assert.ok(m.colors.primary && m.colors.bg && m.colors.text);
});

test('sampleMenuFor de heladería usa su plantilla y queda marcado como muestra', () => {
  const m = sampleMenuFor({ id: 'osm:node/1', name: 'Heladería Sol', cat: 'heladeria', address: 'Calle 1', phone: '0414 1234567', hours: '' },
    { currency: 'Bs', countryCode: '58' });
  assert.equal(m.name, 'Heladería Sol');
  assert.equal(m.isSample, true);
  assert.equal(m.prospectId, 'osm:node/1');
  assert.equal(m.currency, 'Bs');
  assert.equal(m.whatsapp, '584141234567');
  assert.deepEqual(m.categories.map(c => c.name), ['Helados', 'Copas', 'Batidos', 'Toppings']);
  assert.ok(m.categories.every(c => c.items.length === 2));
});

const { parsePrice } = require('../../js/core/menu.js');
test('parsePrice entiende formatos latinos', () => {
  assert.equal(parsePrice('2500'), 2500);
  assert.equal(parsePrice('2.500'), 2500);
  assert.equal(parsePrice('1.250.000'), 1250000);
  assert.equal(parsePrice('3,50'), 3.5);
  assert.equal(parsePrice('1.234,5'), 1234.5);
  assert.equal(parsePrice('3.5'), 3.5);
  assert.equal(parsePrice('$ 12'), 12);
  assert.equal(parsePrice(''), '');
  assert.equal(parsePrice('abc'), '');
});


test('newMenu trae los valores de la carta premium', () => {
  const m = newMenu({ name: 'Sol' });
  assert.equal(m.theme, 'oscuro');
  assert.equal(m.accent, '#e9b63b');
  assert.equal(m.font, 'condensada');
  assert.equal(m.timezone, 'America/Montevideo');
  assert.deepEqual(m.schedule, ['', '', '', '', '', '', '']);
  assert.deepEqual(m.locations, []);
  assert.deepEqual(m.langs, []);
  assert.deepEqual(newItem().tags, []);
  assert.deepEqual(newCategory('A').i18n, {});
  assert.deepEqual(Object.keys(newLocation({ address: 'X' })).sort(), ['address', 'id', 'name', 'photo']);
  assert.deepEqual(TAGS, ['casa', 'veg', 'picante', 'nuevo', 'sintacc']);
  assert.deepEqual(LANGS, ['es', 'pt', 'en']);
  assert.equal(FONTS.condensada, 'Barlow Condensed');
});

test('normalizeMenu completa un menú viejo sin pisar lo que tiene', () => {
  const old = { id: 'm1', name: 'Café', colors: { primary: '#7c4a2d', bg: '#fff', text: '#000' }, address: 'Calle 1', hours: 'Lun a Dom 11-22', categories: [{ id: 'c', name: 'A', items: [{ id: 'i', name: 'X' }] }] };
  const m = normalizeMenu(old);
  assert.equal(m.theme, 'claro');
  assert.equal(m.accent, '#7c4a2d');
  assert.equal(m.locations.length, 1);
  assert.equal(m.locations[0].address, 'Calle 1');
  assert.deepEqual(m.categories[0].items[0].tags, []);
  assert.equal(m.hours, 'Lun a Dom 11-22');
  const n = normalizeMenu(newMenu({ theme: 'claro', accent: '#123456', locations: [newLocation({ address: 'B' })] }));
  assert.equal(n.accent, '#123456');
  assert.equal(n.locations[0].address, 'B');
});

test('trField usa la traducción y si falta, el español', () => {
  const it = { name: 'Helado', desc: 'De crema', i18n: { pt: { name: 'Sorvete', desc: '' } } };
  assert.equal(trField(it, 'name', 'pt'), 'Sorvete');
  assert.equal(trField(it, 'desc', 'pt'), 'De crema');
  assert.equal(trField(it, 'name', 'en'), 'Helado');
  assert.equal(trField(it, 'name', 'es'), 'Helado');
});

test('translateMissing llena solo lo vacío y cuenta', async () => {
  const m = newMenu({ tagline: 'Pizzas', categories: [{ id: 'c', name: 'Pizzas', i18n: { pt: { name: 'Pizzas!' } }, items: [
    { id: 'i', name: 'Muzza', desc: 'Con queso', i18n: {} }, { id: 'j', name: 'Fainá', desc: '', i18n: {} }] }] });
  const n = await translateMissing(m, ['pt'], async (t, l) => l + ':' + t);
  assert.equal(n, 4);
  assert.equal(m.i18n.pt.tagline, 'pt:Pizzas');
  assert.equal(m.categories[0].i18n.pt.name, 'Pizzas!');
  assert.equal(m.categories[0].items[0].i18n.pt.name, 'pt:Muzza');
  assert.equal(m.categories[0].items[0].i18n.pt.desc, 'pt:Con queso');
  assert.equal(m.categories[0].items[1].i18n.pt.desc, undefined);
  assert.equal(await translateMissing(m, ['pt'], async t => t), 0);
});

test('sampleMenuFor arma local, zona horaria e Instagram', () => {
  const m = sampleMenuFor({ id: 'osm:node/2', name: 'Atrevida', cat: 'restaurante', address: 'Calle 8, Punta del Este', phone: '094 823 963', social: 'https://instagram.com/atrevida.pizzeria' }, { countryCode: '598', currency: '$' });
  assert.equal(m.timezone, 'America/Montevideo');
  assert.equal(m.locations[0].address, 'Calle 8, Punta del Este');
  assert.equal(m.instagram, 'https://instagram.com/atrevida.pizzeria');
  assert.equal(m.whatsapp, '59894823963');
});
