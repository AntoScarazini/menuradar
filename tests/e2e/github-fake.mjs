/* GitHub falso para las pruebas en el navegador: la misma lógica que el de las unitarias. */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { makeGitHub } = require('../github-fake.cjs');

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, accept, content-type, x-github-api-version',
  'access-control-allow-methods': 'GET, POST, PATCH, OPTIONS'
};

export async function routeGitHub(page, opts) {
  const gh = makeGitHub(opts);
  await page.route(/^https:\/\/api\.github\.com\//, async route => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    const r = gh.handle({ method: req.method(), url: req.url(), headers: req.headers(), body: req.postData() });
    return route.fulfill({ status: r.status, headers: Object.assign({ 'content-type': 'application/json' }, CORS), body: JSON.stringify(r.json) });
  });
  return gh;
}
