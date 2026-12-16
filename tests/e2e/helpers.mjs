import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
export const { chromium } = require('playwright');
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const fixture = name => JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/fixtures', name), 'utf8'));

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };

export function startServer() {
  const server = http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.join(ROOT, p === '/' ? 'index.html' : p);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(ok => server.listen(0, '127.0.0.1', () =>
    ok({ url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() })));
}

const TILE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

/* Página con red simulada: mapas, lugares y negocios. overpass(body) => {status, json} */
export async function openApp(browser, server, { viewport = { width: 1440, height: 900 }, overpass, realTiles = false, hash = '#prospeccion', scale = 1 } = {}) {
  const context = await browser.newContext({ viewport, acceptDownloads: true, deviceScaleFactor: scale });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.route(/tile\.openstreetmap\.org/, async route => {
    if (!realTiles) return route.fulfill({ status: 200, contentType: 'image/png', body: TILE });
    return route.continue();
  });
  await page.route(/nominatim\.openstreetmap\.org/, route =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(fixture('nominatim-campos.json')) }));
  const overpassBodies = [];
  await page.route(/interpreter/, route => {
    const body = decodeURIComponent((route.request().postData() || '').replace(/^data=/, ''));
    overpassBodies.push(body);
    const r = overpass ? overpass(body) : { status: 200, json: fixture('overpass-campos.json') };
    return route.fulfill({ status: r.status, contentType: 'application/json', body: JSON.stringify(r.json || {}) });
  });
  await page.goto(server.url + hash);
  return { context, page, errors, overpassBodies };
}

export function check(cond, msg) {
  if (!cond) throw new Error('FALLÓ: ' + msg);
  console.log('  ok -', msg);
}
