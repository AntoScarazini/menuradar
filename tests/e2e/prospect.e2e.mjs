import { chromium, startServer, openApp, check } from './helpers.mjs';

const server = await startServer();
const browser = await chromium.launch();
try {
  console.log('Prospección: búsqueda completa');
  {
    const { page, errors, overpassBodies, context } = await openApp(browser, server);
    await page.fill('#place-q', 'Campos do Jordão');
    await page.press('#place-q', 'Enter');
    await page.click('.place-opt >> nth=0');
    check((await page.textContent('#place-picked')).includes('Campos do Jordão'), 'lugar elegido visible');
    await page.click('[data-cat="bar"]');
    await page.click('#map-go');
    await page.waitForSelector('.mr-pin');
    const layers = () => page.evaluate(() => MR.views.prospeccion._pins.getLayers().length);
    check(await layers() === 22, '22 pines en el mapa (agrupados o sueltos)');
    check(overpassBodies[0].includes('area(id:3600298038)') && overpassBodies[0].includes('ice_cream') && !overpassBodies[0].includes('"bar"'),
      'consulta usa la localidad y respeta los tipos elegidos');
    check((await page.textContent('#result-sum')).includes('22 negocios'), 'resumen con cantidad');
    check(await page.locator('#result-list li').count() === 22, 'lista de resultados');
    check((await page.textContent('#result-list')).includes('Truta & Cia'), 'nombres con & se ven literales');
    check(!(await page.textContent('#result-list')).includes("McDonald's"), 'las cadenas no aparecen en la lista');
    check((await page.textContent('#result-sum')).includes('1 cadena oculta'), 'el resumen dice cuántas cadenas se ocultaron');
    await page.evaluate(() => MR.views.prospeccion._map.setZoom(10));
    await page.waitForSelector('.mr-cluster');
    check(true, 'con el mapa alejado los pines cercanos se agrupan');
    await page.click('#result-list li:first-child');
    await page.waitForSelector('#biz-card:not([hidden])');
    await page.waitForSelector('.mr-pin.sel');
    check(true, 'al elegir un negocio de la lista su pin queda visible y marcado');
    const firstName = await page.textContent('#result-list li:first-child .rn');
    check((await page.textContent('#biz-card h3')) === firstName, 'tarjeta del negocio con el primero del ranking');
    const chips = await page.textContent('#biz-card .chips');
    check(!chips.includes('Sin web') && (chips.includes('Web no registrada') || chips.includes('Tiene web')), 'con datos de OSM no afirma "Sin web"');
    await page.click('#biz-save');
    await page.waitForSelector('#toast.show');
    check((await page.textContent('#toast')).includes('Guardado'), 'aviso de guardado');
    await page.fill('#place-q', 'Campos');
    await page.press('#place-q', 'Enter');
    await page.waitForSelector('.place-opt');
    const hit = await page.evaluate(() => {
      const r = document.querySelector('.place-opt').getBoundingClientRect();
      const el = document.elementFromPoint(r.left + 24, r.top + r.height / 2);
      return !!(el && el.closest('.place-opt'));
    });
    check(hit, 'las sugerencias de lugar quedan por encima del recuadro de cobertura');
    await page.uncheck('#hide-chains');
    check((await page.textContent('#result-list')).includes("McDonald's"), 'al desmarcar, aparecen las cadenas');
    check(await page.locator('#result-list li').count() === 23, 'la lista crece en uno');
    await page.reload();
    await page.waitForSelector('#result-list li');
    check(!(await page.isChecked('#hide-chains')), 'la casilla de cadenas se recuerda');
    await page.check('#hide-chains');
    check(await layers() === 22, 'al recargar se conservan los resultados');
    check(await page.evaluate(() => MR.views.prospeccion._pins.getLayers().filter(m => /\bsaved\b/.test(m.options.icon.options.className)).length) === 1, 'el prospecto guardado queda marcado');
    check(errors.length === 0, 'sin errores de JavaScript: ' + errors.join(' | '));
    await context.close();
  }

  console.log('Prospección: sin resultados');
  {
    const { page, context } = await openApp(browser, server, { overpass: () => ({ status: 200, json: { elements: [] } }) });
    await page.evaluate(() => localStorage.clear());
    await page.fill('#place-q', 'Campos');
    await page.press('#place-q', 'Enter');
    await page.click('.place-opt >> nth=0');
    await page.click('#map-go');
    await page.waitForFunction(() => document.querySelector('#search-msg').textContent.includes('No encontramos'));
    check(true, 'mensaje de 0 resultados');
    await context.close();
  }

  console.log('Prospección: servidores caídos');
  {
    const { page, context, overpassBodies } = await openApp(browser, server, { overpass: () => ({ status: 504, json: {} }) });
    await page.fill('#place-q', 'Campos');
    await page.press('#place-q', 'Enter');
    await page.click('.place-opt >> nth=0');
    await page.click('#map-go');
    await page.waitForFunction(() => document.querySelector('#search-msg').textContent.includes('servidor de mapas'));
    check(overpassBodies.length === 3, 'probó los 3 servidores');
    check(!(await page.isDisabled('#map-go')), 'el botón vuelve a estar activo');
    await context.close();
  }
} finally {
  await browser.close();
  server.close();
}
