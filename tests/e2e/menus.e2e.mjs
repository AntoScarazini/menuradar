import fs from 'node:fs';
import { chromium, startServer, openApp, check } from './helpers.mjs';

const server = await startServer();
const browser = await chromium.launch();
try {
  console.log('Menús: crear, editar, vista previa, exportar y QR');
  const { page, errors, context } = await openApp(browser, server, { hash: '#menus' });
  await page.waitForSelector('#menu-new');
  await page.click('#menu-new');
  await page.fill('#m-name', 'Heladería Prueba');
  await page.click('#add-cat');
  await page.fill('.cat:last-child .c-name', 'Helados');
  await page.click('.cat:last-child .add-item');
  const item = page.locator('.cat:last-child .item').last();
  await item.locator('.i-name').fill('Copa de fresa');
  await item.locator('.i-price').fill('2500');
  await item.locator('.i-desc').fill('Con crema <y> fresas');

  const dataUrl = await page.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 3000; c.height = 2000;
    const g = c.getContext('2d'); g.fillStyle = '#e11d48'; g.fillRect(0, 0, 3000, 2000);
    return c.toDataURL('image/jpeg', .9);
  });
  await item.locator('.i-photo').setInputFiles({ name: 'foto.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(dataUrl.split(',')[1], 'base64') });
  await page.waitForSelector('.cat:last-child .item:last-child .thumb img');
  await page.waitForTimeout(700);
  const size = await page.evaluate(async () => {
    const menus = await MR.app.store.all('menus');
    const it = menus[0].categories.at(-1).items.at(-1);
    const img = new Image(); img.src = it.photo; await img.decode();
    return { w: img.naturalWidth, h: img.naturalHeight, jpeg: it.photo.startsWith('data:image/jpeg') };
  });
  check(size.w === 1000 && size.h === 667 && size.jpeg, `foto comprimida a ${size.w}x${size.h}`);

  const frame = page.frameLocator('#m-preview');
  await frame.locator('text=Copa de fresa').waitFor();
  check((await frame.locator('body').textContent()).includes('$2.500'), 'vista previa con plato y precio');
  check((await frame.locator('body').textContent()).includes('Con crema <y> fresas'), 'descripción con < > se ve literal');

  await item.locator('.i-name').fill('Copa doble');
  await page.click('.cat:last-child .add-item');
  await page.locator('.cat:last-child .item').last().locator('.i-name').fill('Barquilla');
  await page.locator('.cat:last-child .item').last().locator('.i-up').click();
  await page.waitForTimeout(600);
  const order = await page.evaluate(async () => (await MR.app.store.all('menus'))[0].categories.at(-1).items.map(i => i.name));
  check(order[0] === 'Barquilla' && order[1] === 'Copa doble', 'subir un plato cambia el orden');

  await page.fill('#m-whatsapp', '0414 1234567');
  await page.waitForTimeout(500);
  await page.reload();
  await page.click('.menu-card');
  await page.waitForSelector('#m-name');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#m-download')]);
  check(dl.suggestedFilename() === 'heladeria-prueba.html', 'nombre del archivo: ' + dl.suggestedFilename());
  const html = fs.readFileSync(await dl.path(), 'utf8');
  check(html.startsWith('<!DOCTYPE html>') && html.includes('Copa doble') && html.includes('data:image/jpeg'), 'menú descargado con platos y foto');
  check(html.includes('https://wa.me/584141234567?text='), 'WhatsApp del menú exportado con código de país aunque no se salió del campo');

  for (let i = 0; i < 6; i++) await page.click('.cat:last-child .add-item');
  const names = page.locator('.cat:last-child .item .i-name');
  for (let i = 2; i < 8; i++) await names.nth(i).fill('Plato ' + i);
  await page.waitForTimeout(600);
  const fr = page.frames().find(f => f !== page.mainFrame());
  await fr.evaluate(() => window.scrollTo({ top: 400, behavior: 'instant' }));
  const before = await fr.evaluate(() => window.scrollY);
  await names.nth(7).fill('Plato final');
  await page.waitForTimeout(900);
  const fr2 = page.frames().find(f => f !== page.mainFrame());
  const after = await fr2.evaluate(() => window.scrollY);
  check(before > 100 && Math.abs(after - before) < 2, `la vista previa conserva su posición al editar (${before} → ${after})`);

  await page.fill('#m-url', 'usuario.github.io/menus/heladeria-prueba.html');
  await page.locator('#m-url').blur();
  check((await page.textContent('#qr-msg')).includes('https://'), 'avisa que el enlace debe empezar con https://');
  await page.fill('#m-url', 'https://usuario.github.io/menus/heladeria-prueba.html');
  await page.locator('#m-url').blur();
  await page.waitForSelector('#qr svg');
  check(true, 'aparece el QR');
  const [qrdl] = await Promise.all([page.waitForEvent('download'), page.click('#qr-download')]);
  check(qrdl.suggestedFilename() === 'qr-heladeria-prueba.png', 'descarga del QR en PNG');

  await page.fill('#m-name', 'Heladería Prueba 2');
  await page.click('[data-act="back"]');
  await page.waitForSelector('.menu-card');
  await page.reload();
  await page.waitForSelector('.menu-card');
  check((await page.textContent('.menu-list')).includes('Heladería Prueba 2'), 'un cambio hecho justo antes de volver a la lista no se pierde');

  console.log('Menús: abrir desde un prospecto');
  const id = await page.evaluate(async () => {
    const m = MR.sampleMenuFor({ id: 'p9', name: 'Café Montaña', cat: 'cafeteria', phone: '' }, MR.app.settings);
    await MR.app.store.put('menus', m);
    MR.app.go('menus', { menuId: m.id });
    return m.id;
  });
  await page.waitForFunction(() => document.querySelector('#m-name') && document.querySelector('#m-name').value === 'Café Montaña');
  check(await page.locator('.cat').count() === 4, 'menú de muestra con 4 categorías de cafetería');
  check(await page.isVisible('.sample-note'), 'aviso de menú de ejemplo');
  check(errors.length === 0, 'sin errores de JavaScript: ' + errors.join(' | '));
  await context.close();
} finally {
  await browser.close();
  server.close();
}
