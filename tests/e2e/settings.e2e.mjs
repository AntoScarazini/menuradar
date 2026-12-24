import fs from 'node:fs';
import { chromium, startServer, openApp, check } from './helpers.mjs';
import { routeGitHub } from './github-fake.mjs';

const server = await startServer();
const browser = await chromium.launch();
try {
  console.log('Ajustes y respaldo');
  const { page, errors, context } = await openApp(browser, server, { hash: '#ajustes' });
  await page.waitForSelector('#s-agency');
  await page.fill('#s-agency', 'Menús Pro');
  await page.selectOption('#s-country', '57');
  await page.locator('#s-agency').blur();
  await page.waitForTimeout(500);
  await page.reload();
  await page.waitForSelector('#s-agency');
  check(await page.inputValue('#s-agency') === 'Menús Pro', 'el nombre de la agencia persiste');
  check(await page.inputValue('#s-country') === '57', 'el país persiste');
  check((await page.textContent('#s-pitch-preview')).includes('Menús Pro'), 'vista previa del mensaje usa la agencia');

  await page.click('#s-google');
  check((await page.textContent('#s-google-msg')).includes('clave'), 'pide la clave al activar Google sin clave');
  check(!(await page.isChecked('#s-google')), 'Google queda apagado sin clave');

  check((await page.textContent('#s-pitch-preview')).includes('Querés'), 'el mensaje por defecto va en "vos"');
  await page.evaluate(() => MR.app.saveSettings({ github: { token: 'ghp_secreto123', repo: 'prueba/menus' } }));
  await page.evaluate(() => MR.app.store.put('prospects', { id: 'osm:node/5', name: 'Respaldo Café', status: 'nuevo' }));
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#bk-download')]);
  check(/^menuradar-respaldo-\d{4}-\d{2}-\d{2}\.json$/.test(dl.suggestedFilename()), 'nombre del respaldo: ' + dl.suggestedFilename());
  const file = await dl.path();
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  check(data.version === 1 && data.prospects.some(p => p.name === 'Respaldo Café'), 'el respaldo contiene los prospectos');
  check(!fs.readFileSync(file, 'utf8').includes('ghp_'), 'el respaldo no contiene la clave de GitHub');
  check(data.settings[0].github.repo === 'prueba/menus', 'el respaldo conserva el repositorio');

  await page.evaluate(() => MR.app.store.del('prospects', 'osm:node/5'));
  await page.setInputFiles('#bk-file', file);
  await page.waitForSelector('#dlg:not([hidden])');
  await page.click('#dlg-ok');
  await page.waitForFunction(async () => !!(await MR.app.store.get('prospects', 'osm:node/5')));
  check(true, 'restaurar recupera los prospectos');
  check(await page.inputValue('#s-agency') === 'Menús Pro', 'los ajustes restaurados se muestran');
  check(await page.evaluate(() => MR.app.settings.github.token) === 'ghp_secreto123', 'restaurar conserva la clave de GitHub del dispositivo');

  await page.setInputFiles('#bk-file', { name: 'otro.json', mimeType: 'application/json', buffer: Buffer.from('{"hola":1}') });
  await page.waitForSelector('#dlg:not([hidden])');
  await page.click('#dlg-ok');
  await page.waitForFunction(() => document.querySelector('#toast').textContent.includes('no es un respaldo válido'));
  check(true, 'un archivo que no es respaldo se rechaza con aviso');

  const gh = await routeGitHub(page);
  await page.fill('#s-gh-repo', 'prueba/menus');
  await page.fill('#s-gh-token', 'ghp_mala');
  await page.click('#s-gh-test');
  await page.waitForFunction(() => document.querySelector('#s-gh-msg').textContent.includes('no es válida'));
  check(true, 'probar conexión con una clave mala da el error en español');
  await page.fill('#s-gh-token', ' ' + gh.token + ' ');
  await page.click('#s-gh-test');
  await page.waitForFunction(() => document.querySelector('#s-gh-msg').textContent.includes('Conectado'));
  check((await page.textContent('#s-gh-msg')) === 'Conectado a prueba/menus', 'probar conexión: ' + await page.textContent('#s-gh-msg'));
  await page.waitForTimeout(600);
  await page.reload();
  await page.waitForSelector('#s-gh-repo');
  check(await page.inputValue('#s-gh-repo') === 'prueba/menus', 'el repositorio se guarda');
  check(await page.evaluate(() => MR.app.settings.github.token) === 'ghp_prueba', 'la clave se guarda sin espacios');
  check(await page.getAttribute('#s-gh-token', 'type') === 'password', 'la clave no se muestra');
  check(errors.length === 0, 'sin errores de JavaScript: ' + errors.join(' | '));
  await context.close();
} finally {
  await browser.close();
  server.close();
}
