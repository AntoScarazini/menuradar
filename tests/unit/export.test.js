const test = require('node:test');
const assert = require('node:assert/strict');
const { newMenu, newLocation } = require('../../js/core/menu.js');
const { renderMenuHtml } = require('../../js/core/export.js');

const OPTS = { agency: 'Menús Digitales UY', countryCode: '598' };
const A = '12-15, 19-23', B = '12-15, 19-23:30';

function menuWith(items, extra = {}) {
  return newMenu(Object.assign({ name: 'Café <b>Sol</b>', currency: '$', whatsapp: '094 823 963',
    categories: [{ id: 'c1', name: 'Cafés', i18n: {}, items }] }, extra));
}
const item = (o = {}) => Object.assign({ id: 'i' + Math.random(), name: 'Capuchino', desc: 'Con canela', price: 2500, photo: '', available: true, tags: [], i18n: {} }, o);

test('documento completo con tema, acento, platos y precios', () => {
  const html = renderMenuHtml(menuWith([item()]), OPTS);
  assert.match(html, /^<!DOCTYPE html>/);
  assert.ok(html.includes('<html lang="es"'));
  assert.ok(html.includes('data-theme="oscuro"'));
  assert.ok(html.includes('--accent:#e9b63b'));
  assert.ok(html.includes('Capuchino') && html.includes('$2.500'));
  assert.ok(html.includes('Carta digital por'));
  assert.ok(html.includes('Menús Digitales UY'));
});

test('tema claro y lang pt-BR', () => {
  const html = renderMenuHtml(menuWith([item()], { theme: 'claro' }), Object.assign({ lang: 'pt' }, OPTS));
  assert.ok(html.includes('data-theme="claro"'));
  assert.ok(html.includes('<html lang="pt-BR"'));
});

test('escapa textos del usuario y el JSON embebido no cierra el script', () => {
  const html = renderMenuHtml(menuWith([item({ name: '<img src=x onerror=1></script>' })]), OPTS);
  assert.ok(!html.includes('<img src=x'));
  assert.ok(html.includes('&lt;img src=x onerror=1&gt;'));
  assert.equal(html.split('</script>').length - 1, (html.match(/<script\b/g) || []).length);
  assert.ok(html.includes('Café &lt;b&gt;Sol&lt;/b&gt;'));
});

test('oculta platos no disponibles', () => {
  const html = renderMenuHtml(menuWith([item({ name: 'Visible' }), item({ name: 'Agotado', available: false })]), OPTS);
  assert.ok(html.includes('Visible') && !html.includes('Agotado'));
});

test('traducción a medias: lo que falta va en español', () => {
  const m = menuWith([item({ name: 'Helado', desc: 'De crema', i18n: { pt: { name: 'Sorvete' } } })], {
    langs: ['pt'], tagline: 'Rico', i18n: { pt: { tagline: '' } } });
  m.categories[0].i18n = { pt: { name: 'Cafés PT' } };
  const html = renderMenuHtml(m, Object.assign({ lang: 'pt' }, OPTS));
  assert.ok(html.includes('Sorvete'));
  assert.ok(html.includes('De crema'));
  assert.ok(html.includes('Cafés PT'));
  assert.ok(html.includes('Rico'));
});

test('selector de idioma solo si hay idiomas activos', () => {
  assert.ok(!renderMenuHtml(menuWith([item()]), OPTS).includes('class="langs"'));
  const html = renderMenuHtml(menuWith([item()], { langs: ['pt', 'en'] }), OPTS);
  assert.ok(html.includes('class="langs"'));
  for (const l of ['ES', 'PT', 'EN']) assert.ok(html.includes(`>${l}</button>`), l);
});

test('etiquetas traducidas y desconocidas ignoradas', () => {
  const m = menuWith([item({ tags: ['veg', 'raro'] })]);
  assert.ok(renderMenuHtml(m, OPTS).includes('Vegetariano'));
  assert.ok(renderMenuHtml(m, Object.assign({ lang: 'en' }, OPTS)).includes('Vegetarian'));
  assert.ok(!renderMenuHtml(m, OPTS).includes('raro'));
});

test('horario: tabla agrupada y estado lo llena el script', () => {
  const html = renderMenuHtml(menuWith([item()], { schedule: [A, A, A, A, A, B, B] }), OPTS);
  assert.ok(html.includes('Domingo a jueves'));
  assert.ok(html.includes('Viernes y sábado'));
  assert.ok(html.includes('12–15 · 19–23 h'));
  assert.match(html, /id="status"[^>]*hidden/);
});

test('sin horario por día se muestra el texto libre y no hay estado', () => {
  const html = renderMenuHtml(menuWith([item()], { hours: 'Lun a Dom 11-22' }), OPTS);
  assert.ok(html.includes('Lun a Dom 11-22'));
  assert.ok(!html.includes('id="status"'));
});

test('locales con enlace a Google Maps', () => {
  const html = renderMenuHtml(menuWith([item()], { name: 'Atrevida', locations: [newLocation({ name: 'Punta del Este', address: 'Calle 8 y 9, Punta del Este' })] }), OPTS);
  assert.ok(html.includes('https://www.google.com/maps/search/?api=1&amp;query=' + encodeURIComponent('Atrevida, Calle 8 y 9, Punta del Este')));
  assert.ok(html.includes('Cómo llegar'));
});

test('botones de WhatsApp e Instagram', () => {
  const html = renderMenuHtml(menuWith([item()], { instagram: '@atrevida.pizzeria' }), OPTS);
  assert.ok(html.includes('https://wa.me/59894823963'));
  assert.ok(html.includes('https://www.instagram.com/atrevida.pizzeria/'));
  const full = renderMenuHtml(menuWith([item()], { instagram: 'https://www.instagram.com/otra/' }), OPTS);
  assert.ok(full.includes('href="https://www.instagram.com/otra/"'));
  const bad = renderMenuHtml(menuWith([item()], { instagram: 'javascript:alert(1)', whatsapp: '12' }), OPTS);
  assert.ok(!bad.includes('javascript:'));
  assert.ok(!bad.includes('wa.me') && !bad.includes('class="fab'));
});

test('muestra: banda y noindex; menú real sin ellas', () => {
  const s = renderMenuHtml(menuWith([item()], { name: 'Atrevida', isSample: true }), OPTS);
  assert.ok(s.includes('Propuesta de carta digital para Atrevida · Menús Digitales UY'));
  assert.ok(s.includes('<meta name="robots" content="noindex">'));
  const r = renderMenuHtml(menuWith([item()], { name: 'Atrevida' }), OPTS);
  assert.ok(!r.includes('Propuesta de carta') && !r.includes('noindex'));
});

test('imágenes: solo data:image o las rutas de assetFor', () => {
  const m = menuWith([item({ photo: 'data:image/jpeg;base64,AAAA' }), item({ name: 'B', photo: 'javascript:alert(1)' })], { cover: 'data:image/jpeg;base64,BBBB' });
  const inline = renderMenuHtml(m, OPTS);
  assert.ok(inline.includes('data:image/jpeg;base64,AAAA') && inline.includes('data:image/jpeg;base64,BBBB'));
  assert.ok(!inline.includes('javascript:alert'));
  const files = renderMenuHtml(m, Object.assign({ assetFor: () => 'img/abc.jpg' }, OPTS));
  assert.ok(files.includes('src="img/abc.jpg"'));
  assert.ok(!files.includes('data:image'));
});

test('menú viejo se ve en la plantilla nueva', () => {
  const old = { id: 'm1', name: 'Café', currency: '$', whatsapp: '', colors: { primary: '#7c4a2d', bg: '#fbf6ef', text: '#2b1d14' },
    address: 'Calle 1, Mérida', hours: 'Lun a Dom 11-22', isSample: false,
    categories: [{ id: 'c', name: 'Cafés', items: [{ id: 'i', name: 'Latte', desc: '', price: 3, photo: '', available: true }] }] };
  const html = renderMenuHtml(old, OPTS);
  assert.ok(html.includes('data-theme="claro"'));
  assert.ok(html.includes('--accent:#7c4a2d'));
  assert.ok(html.includes('Lun a Dom 11-22'));
  assert.ok(html.includes('Calle 1, Mérida'));
  assert.ok(html.includes('Latte'));
});

test('el script embebido corre y calcula el estado', () => {
  const html = renderMenuHtml(menuWith([item()], { schedule: [A, A, A, A, A, B, B] }), OPTS);
  const data = JSON.parse(html.match(/<script type="application\/json" id="mr-data">([\s\S]*?)<\/script>/)[1]);
  assert.equal(data.tz, 'America/Montevideo');
  assert.equal(data.sched.length, 7);
  assert.ok(data.t && Object.keys(data.t).length > 0);
});

test('vista previa: sin scripts (el iframe no los permite) y el resto igual', () => {
  const m = menuWith([item()], { schedule: [A, A, A, A, A, B, B], langs: ['pt'] });
  const html = renderMenuHtml(m, Object.assign({ preview: true }, OPTS));
  assert.ok(!/<script\b/.test(html));
  assert.ok(html.includes('Capuchino') && html.includes('class="langs"') && html.includes('Domingo a jueves'));
});
