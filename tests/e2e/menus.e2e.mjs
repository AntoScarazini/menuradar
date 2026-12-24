import fs from 'node:fs';
import { chromium, startServer, openApp, check } from './helpers.mjs';
import { routeGitHub } from './github-fake.mjs';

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
  check(size.w === 600 && size.h === 400 && size.jpeg, `foto comprimida a ${size.w}x${size.h}`);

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

  await page.fill('#m-whatsapp', '094 123 456');
  await page.waitForTimeout(500);
  await page.reload();
  await page.click('.menu-card');
  await page.waitForSelector('#m-name');
  await page.click('details.other-pub summary');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#m-download')]);
  check(dl.suggestedFilename() === 'heladeria-prueba.html', 'nombre del archivo: ' + dl.suggestedFilename());
  const html = fs.readFileSync(await dl.path(), 'utf8');
  check(html.startsWith('<!DOCTYPE html>') && html.includes('Copa doble') && html.includes('data:image/jpeg'), 'menú descargado con platos y foto');
  check(html.includes('https://wa.me/59894123456?text='), 'WhatsApp del menú exportado con código de país aunque no se salió del campo');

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
  console.log('Menús: carta premium en el editor');
  {
    const { page, errors, context } = await openApp(browser, server, { hash: '#menus' });
    await page.addInitScript(() => {
      self.Translator = { availability: async () => 'available', create: async () => ({ translate: async t => '[' + t + ']' }) };
    });
    await page.reload();
    await page.waitForSelector('#menu-new');
    await page.click('#menu-new');
    await page.fill('#m-name', 'Heladería Sol');
    await page.click('.cat:first-child .add-item');
    await page.locator('.cat:first-child .item').last().locator('.i-name').fill('Helado');
    await page.click('.cat:first-child .add-item');
    await page.locator('.cat:first-child .item').last().locator('.i-name').fill('Batido');
    const frame = page.frameLocator('#m-preview');
    const prevStyle = () => frame.locator('style').first().textContent();

    await page.click('[data-theme-opt="claro"]');
    await frame.locator('html[data-theme="claro"]').waitFor();
    check(true, 'el tema claro llega a la vista previa');
    await page.click('[data-accent="#0f766e"]');
    await page.waitForFunction(() => document.querySelector('#m-preview').srcdoc.includes('--accent:#0f766e'));
    check((await prevStyle()).includes('--accent:#0f766e'), 'el acento elegido llega a la vista previa');
    check(await page.inputValue('#m-accent') === '#0f766e', 'el selector de color muestra el acento');

    const cover = await page.evaluate(() => {
      const c = document.createElement('canvas'); c.width = 2000; c.height = 1333;
      const g = c.getContext('2d'); g.fillStyle = '#0f766e'; g.fillRect(0, 0, 2000, 1333);
      return c.toDataURL('image/jpeg', .9);
    });
    await page.setInputFiles('#m-cover', { name: 'portada.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(cover.split(',')[1], 'base64') });
    await frame.locator('.hero img.cover').waitFor();
    const cs = await page.evaluate(async () => {
      const m = (await MR.app.store.all('menus'))[0];
      const img = new Image(); img.src = m.cover; await img.decode();
      return { w: img.naturalWidth, h: img.naturalHeight, jpeg: m.cover.startsWith('data:image/jpeg') };
    });
    check(cs.w === 1400 && cs.h === 933 && cs.jpeg, `portada comprimida a ${cs.w}x${cs.h}`);

    await page.fill('.sched-day[data-d="1"]', '12-15, 19-23');
    await page.click('#sched-copy');
    const days = await page.$$eval('.sched-day', ns => ns.map(n => n.value));
    check(days.length === 7 && days.every(v => v === '12-15, 19-23'), 'copiar el lunes llena los 7 días');
    await page.fill('.sched-day[data-d="2"]', 'mediodía');
    check((await page.textContent('.sched-row:has(.sched-day[data-d="2"]) .sched-msg')).includes('No entiendo este horario'), 'avisa cuando no entiende un horario');
    check(!(await page.textContent('.sched-row:has(.sched-day[data-d="3"]) .sched-msg')).trim(), 'los días bien escritos no tienen aviso');

    await page.check('#lang-pt');
    const helado = page.locator('.cat:first-child .item').first();
    await helado.locator('details.tr summary').click();
    await helado.locator('.t-name[data-l="pt"]').fill('Sorvete');
    await page.click('[data-prev-lang="pt"]');
    await frame.locator('text=Sorvete').waitFor();
    check((await frame.locator('body').textContent()).includes('Batido'), 'un plato sin traducción sigue en español');

    check(await page.isVisible('#m-translate'), 'con traductor en el navegador aparece "Traducir lo que falta"');
    await page.click('#m-translate');
    await page.waitForFunction(() => /\d/.test(document.querySelector('#translate-msg').textContent));
    const batido = page.locator('.cat:first-child .item').last();
    check(await batido.locator('.t-name[data-l="pt"]').inputValue() === '[Batido]', 'traduce lo que estaba vacío');
    check(await helado.locator('.t-name[data-l="pt"]').inputValue() === 'Sorvete', 'no pisa lo que ya estaba traducido');
    check((await page.textContent('#translate-msg')).includes('2'), 'dice cuántos textos tradujo: ' + await page.textContent('#translate-msg'));

    await helado.locator('.i-tag[data-tag="veg"]').click();
    check(await helado.locator('.i-tag[data-tag="veg"]').getAttribute('aria-pressed') === 'true', 'la etiqueta queda marcada');
    await page.click('[data-prev-lang="es"]');
    await frame.locator('.tag.veg').waitFor();
    check((await frame.locator('.tag.veg').textContent()) === 'Vegetariano', 'la vista previa muestra "Vegetariano"');

    await page.click('#loc-add');
    await page.fill('.loc .l-name', 'Punta del Este');
    await page.fill('.loc .l-address', 'Calle 8 y 9, Punta del Este');
    await frame.locator('.place a[href*="google.com/maps/search"]').waitFor();
    check((await frame.locator('.place').textContent()).includes('Cómo llegar'), 'el local muestra "Cómo llegar" con Google Maps');

    await page.waitForTimeout(600);
    await page.reload();
    await page.click('.menu-card');
    await page.waitForSelector('#m-name');
    check(await page.getAttribute('[data-theme-opt="claro"]', 'aria-pressed') === 'true', 'el tema se guarda');
    check(await page.inputValue('#m-accent') === '#0f766e', 'el acento se guarda');
    check(await page.inputValue('.sched-day[data-d="5"]') === '12-15, 19-23', 'el horario se guarda');
    check(await page.isChecked('#lang-pt'), 'los idiomas se guardan');
    check(await page.locator('.cat:first-child .item').first().locator('.t-name[data-l="pt"]').inputValue() === 'Sorvete', 'las traducciones se guardan');
    check(await page.locator('.cat:first-child .item').first().locator('.i-tag[data-tag="veg"]').getAttribute('aria-pressed') === 'true', 'las etiquetas se guardan');
    check(await page.inputValue('.loc .l-address') === 'Calle 8 y 9, Punta del Este', 'los locales se guardan');
    await page.frameLocator('#m-preview').locator('.hero img.cover').waitFor();
    check(true, 'la portada se guarda');
    check(errors.length === 0, 'sin errores de JavaScript: ' + errors.join(' | '));
    await context.close();
  }

  console.log('Menús: el traductor del navegador no responde');
  {
    const { page, errors, context } = await openApp(browser, server, { hash: '#menus' });
    await page.addInitScript(() => {
      self.Translator = { availability: () => new Promise(() => {}), create: async () => ({ translate: async t => t }) };
      self.MR_TRANSLATE_TIMEOUT = 300;
    });
    await page.reload();
    await page.waitForSelector('#menu-new');
    await page.click('#menu-new');
    await page.check('#lang-pt');
    await page.click('#m-translate');
    await page.waitForFunction(() => document.querySelector('#translate-msg').textContent.includes('No se pudo traducir'));
    check(!(await page.isDisabled('#m-translate')), 'si el traductor no responde, avisa y el botón vuelve a funcionar');
    check(errors.length === 0, 'sin errores de JavaScript: ' + errors.join(' | '));
    await context.close();
  }

  console.log('Menús: sin traductor en el navegador');
  {
    const { page, errors, context } = await openApp(browser, server, { hash: '#menus' });
    await page.addInitScript(() => { delete self.Translator; });
    await page.reload();
    await page.waitForSelector('#menu-new');
    await page.click('#menu-new');
    await page.check('#lang-en');
    check(await page.locator('#m-translate').count() === 0, 'sin traductor no aparece el botón');
    check((await page.textContent('#langs-box')).includes('Chrome'), 'avisa que la traducción automática es en Chrome');
    check(errors.length === 0, 'sin errores de JavaScript: ' + errors.join(' | '));
    await context.close();
  }
  console.log('Menús: publicar en GitHub');
  {
    const { page, errors, context } = await openApp(browser, server, { hash: '#menus' });
    const gh = await routeGitHub(page);
    await page.waitForSelector('#menu-new');
    await page.evaluate(t => MR.app.saveSettings({ github: { token: t, repo: 'prueba/menus' } }), gh.token);
    await page.click('#menu-new');
    await page.fill('#m-name', 'Heladería Prueba');
    await page.click('.cat:first-child .add-item');
    await page.locator('.cat:first-child .item').last().locator('.i-name').fill('Copa');
    check((await page.textContent('#m-publish')).trim() === 'Publicar', 'el botón dice "Publicar"');
    await page.click('#m-publish');
    await page.waitForFunction(() => { const a = document.querySelector('#m-public-link'); return a && a.offsetParent && a.textContent.includes('github.io'); });
    check((await page.textContent('#m-public-link')) === 'https://prueba.github.io/menus/heladeria-prueba/', 'muestra el enlace público: ' + await page.textContent('#m-public-link'));
    check((await page.textContent('#toast')).includes('Publicado. Puede tardar un minuto en verse.'), 'aviso de publicado');
    await page.waitForSelector('#qr svg');
    check(true, 'muestra el QR del enlace publicado');
    check((gh.filesNow()['heladeria-prueba/index.html'] || '').includes('Copa'), 'la carta quedó en el repositorio');
    const saved = await page.evaluate(async () => (await MR.app.store.all('menus'))[0]);
    check(saved.slug === 'heladeria-prueba' && saved.publishedAt > 0 && saved.publicUrl.endsWith('/heladeria-prueba/'), 'el menú guarda slug, enlace y fecha');
    check((await page.textContent('#m-publish')).trim() === 'Publicar cambios', 'después dice "Publicar cambios"');

    await page.evaluate(() => {
      const all = MR.app.store.all.bind(MR.app.store);
      window.__menuReads = 0;
      MR.app.store.all = t => { if (t === 'menus') window.__menuReads++; return all(t); };
    });
    await page.locator('.cat:first-child .item').last().locator('.i-name').fill('Copa grande');
    await page.locator('.cat:first-child .item').last().locator('.i-desc').fill('Tres bochas');
    await page.waitForTimeout(700);
    check(await page.evaluate(() => window.__menuReads) === 0, 'guardar mientras se edita no vuelve a leer todos los menús');
    await page.fill('#m-name', 'Heladería Prueba Centro');
    const commits = () => gh.calls.filter(c => c.method === 'PATCH').length;
    await page.click('#m-publish');
    await page.waitForFunction(() => !document.querySelector('#m-publish').disabled);
    await page.waitForTimeout(100);
    check(commits() === 2, 'publicar cambios hace un commit nuevo');
    const files = gh.filesNow();
    check(files['heladeria-prueba/index.html'].includes('Centro') && !Object.keys(files).some(f => f.startsWith('heladeria-prueba-centro/')), 'publicar cambios usa la misma dirección');

    await page.fill('#m-tagline', 'Helados de verdad');
    await page.locator('#m-publish').dblclick();
    await page.waitForFunction(() => !document.querySelector('#m-publish').disabled);
    await page.waitForTimeout(300);
    check(commits() === 3 && !(await page.textContent('#pub-msg')).trim(), 'un doble toque publica una sola vez y sin error');

    gh.state.status = 401;
    await page.click('#m-publish');
    await page.waitForFunction(() => document.querySelector('#pub-msg').textContent.includes('no es válida'));
    check((await page.textContent('#pub-msg')) === 'La clave de GitHub no es válida o venció. Crea una nueva en Ajustes.', 'error 401 en español');
    check(!(await page.isDisabled('#m-publish')) && (await page.textContent('#m-publish')).trim() === 'Publicar cambios', 'el botón vuelve a estar activo');
    gh.state.status = null;

    await page.evaluate(() => MR.app.saveSettings({ github: { token: '', repo: '' } }));
    await page.click('#m-publish');
    await page.waitForFunction(() => location.hash === '#ajustes');
    check((await page.textContent('#toast')).includes('Configura GitHub en Ajustes para publicar.'), 'sin configurar, lleva a Ajustes con aviso');
    check(errors.length === 0, 'sin errores de JavaScript: ' + errors.join(' | '));
    await context.close();
  }
} finally {
  await browser.close();
  server.close();
}
