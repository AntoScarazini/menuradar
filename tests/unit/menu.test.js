const test = require('node:test');
const assert = require('node:assert/strict');
const { newMenu, sampleMenuFor, formatPrice, slugify, escapeHtml } = require('../../js/core/menu.js');
const { renderMenuHtml } = require('../../js/core/export.js');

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

function menuWith(items) {
  return newMenu({ name: 'Café <b>Sol</b>', currency: '$', whatsapp: '584141234567',
    categories: [{ id: 'c1', name: 'Cafés', items }] });
}

test('renderMenuHtml produce un documento completo con platos y precios', () => {
  const html = renderMenuHtml(menuWith([{ id: 'i1', name: 'Capuchino', desc: 'Con canela', price: 2500, photo: '', available: true }]), { agency: 'Menús Pro' });
  assert.match(html, /^<!DOCTYPE html>/);
  assert.ok(html.includes('Capuchino'));
  assert.ok(html.includes('$2.500'));
  assert.ok(html.includes('Menú digital por Menús Pro'));
  assert.ok(html.includes('https://wa.me/584141234567'));
});

test('renderMenuHtml escapa textos del usuario', () => {
  const html = renderMenuHtml(menuWith([{ id: 'i1', name: '<script>alert(1)</script>', desc: '', price: 1, available: true }]), { agency: 'A' });
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(!html.includes('<script>alert'));
  assert.ok(html.includes('Café &lt;b&gt;Sol&lt;/b&gt;'));
});

test('renderMenuHtml oculta platos no disponibles', () => {
  const html = renderMenuHtml(menuWith([
    { id: 'i1', name: 'Visible', price: 1, available: true },
    { id: 'i2', name: 'Agotado', price: 1, available: false }]), { agency: 'A' });
  assert.ok(html.includes('Visible'));
  assert.ok(!html.includes('Agotado'));
});

test('renderMenuHtml acepta solo fotos en data:image', () => {
  const html = renderMenuHtml(menuWith([
    { id: 'i1', name: 'A', price: 1, available: true, photo: 'javascript:alert(1)' },
    { id: 'i2', name: 'B', price: 1, available: true, photo: 'data:image/jpeg;base64,AAAA' }]), { agency: 'A' });
  assert.ok(!html.includes('javascript:alert'));
  assert.ok(html.includes('data:image/jpeg;base64,AAAA'));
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

test('renderMenuHtml normaliza el WhatsApp con el código de país', () => {
  const m = newMenu({ name: 'A', whatsapp: '0414 1234567', categories: [{ id: 'c', name: 'C', items: [{ id: 'i', name: 'X', price: 1, available: true }] }] });
  const html = renderMenuHtml(m, { agency: 'A', countryCode: '58' });
  assert.ok(html.includes('https://wa.me/584141234567?text='), 'enlace con código');
  assert.ok(!html.includes('wa.me/0414'));
});

test('renderMenuHtml omite el botón si el WhatsApp no es válido', () => {
  const m = newMenu({ name: 'A', whatsapp: '12', categories: [] });
  assert.ok(!renderMenuHtml(m, { agency: 'A', countryCode: '58' }).includes('wa.me'));
});
