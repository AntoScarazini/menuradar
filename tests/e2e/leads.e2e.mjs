import fs from 'node:fs';
import { chromium, startServer, openApp, check } from './helpers.mjs';

const server = await startServer();
const browser = await chromium.launch();
try {
  console.log('Prospectos');
  const { page, errors, context } = await openApp(browser, server, { hash: '#prospectos' });
  await page.waitForFunction(() => window.MR && MR.app && MR.app.store);
  await page.evaluate(async () => {
    const now = Date.now();
    await MR.app.store.put('prospects', { id: 'osm:node/1', source: 'osm', name: 'Café <b>Sol</b>', cat: 'cafeteria', lat: -22.74, lon: -45.59,
      address: 'Rua 1, Campos do Jordão', phone: '094 123 456', website: '', hasWebsite: false, hours: '', cuisine: '', rating: null, reviews: null,
      score: 85, level: 'alto', reasons: ['Sin web propia'], status: 'nuevo', notes: '', savedAt: now, updatedAt: now, menuId: null });
    await MR.app.store.put('prospects', { id: 'osm:node/2', source: 'osm', name: 'Pizzaria Dois', cat: 'restaurante', lat: -22.75, lon: -45.6,
      address: '', phone: '', website: 'https://x.org', hasWebsite: true, hours: '', cuisine: '', rating: null, reviews: null,
      score: 40, level: 'bajo', reasons: [], status: 'nuevo', notes: '', savedAt: now - 1000, updatedAt: now - 1000, menuId: null });
    const m = MR.newMenu({ name: 'Café Sol', prospectId: 'osm:node/1', isSample: true, publicUrl: 'https://prueba.github.io/menus/cafe-sol/', publishedAt: now });
    await MR.app.store.put('menus', m);
  });
  await page.reload();
  await page.waitForSelector('.lead');
  check(await page.locator('.lead').count() === 2, 'dos prospectos');
  const card = page.locator('.lead[data-id="osm:node/1"]');
  check((await card.locator('h3').textContent()) === 'Café <b>Sol</b>', 'nombre se ve literal, sin HTML');
  check((await card.locator('a.lead-wa').getAttribute('href')).startsWith('https://wa.me/59894123456?text='), 'WhatsApp con código de país');
  check(await page.locator('.lead[data-id="osm:node/2"] a.lead-wa').count() === 0, 'sin teléfono no hay botón de WhatsApp');
  check((await card.locator('a.lead-wa').getAttribute('href')).includes(encodeURIComponent('https://prueba.github.io/menus/cafe-sol/')), 'el WhatsApp lleva el enlace de su menú de muestra');

  await card.locator('select.stage').selectOption('contactado');
  await card.locator('textarea.notes').fill('Llamar el lunes');
  await card.locator('textarea.notes').blur();
  await page.waitForTimeout(300);
  await page.reload();
  await page.waitForSelector('.lead');
  check(await page.locator('.lead[data-id="osm:node/1"] select.stage').inputValue() === 'contactado', 'la etapa persiste');
  check(await page.locator('.lead[data-id="osm:node/1"] textarea.notes').inputValue() === 'Llamar el lunes', 'las notas persisten');
  check((await page.textContent('[data-filter="contactado"]')).includes('1'), 'contador de la etapa');
  await page.click('[data-filter="contactado"]');
  check(await page.locator('.lead').count() === 1, 'filtro por etapa');
  await page.click('[data-filter="todos"]');

  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#leads-csv')]);
  check(dl.suggestedFilename().endsWith('.csv'), 'descarga CSV');
  const csv = fs.readFileSync(await dl.path(), 'utf8');
  check(csv.includes('Nombre;Tipo;Etapa') && csv.includes('Llamar el lunes'), 'CSV con encabezados y notas');

  await page.click('.lead[data-id="osm:node/1"] .lead-menu');
  await page.waitForFunction(() => location.hash === '#menus');
  const linked = await page.evaluate(async () => {
    const p = await MR.app.store.get('prospects', 'osm:node/1');
    const m = p.menuId && await MR.app.store.get('menus', p.menuId);
    return m && { name: m.name, isSample: m.isSample, prospectId: m.prospectId };
  });
  check(linked && linked.name === 'Café <b>Sol</b>' && linked.isSample && linked.prospectId === 'osm:node/1', 'menú de muestra creado y enlazado');

  await page.goto(server.url + '#prospectos');
  await page.waitForSelector('.lead');
  check((await page.textContent('.lead[data-id="osm:node/1"] .lead-menu')).includes('Abrir menú'), 'si ya tiene menú, ofrece abrirlo');
  await page.click('.lead[data-id="osm:node/2"] .lead-del');
  await page.waitForSelector('#dlg:not([hidden])');
  await page.click('#dlg-ok');
  await page.waitForFunction(() => document.querySelectorAll('.lead').length === 1);
  check(true, 'eliminar con confirmación');
  check(errors.length === 0, 'sin errores de JavaScript: ' + errors.join(' | '));
  await context.close();
} finally {
  await browser.close();
  server.close();
}
