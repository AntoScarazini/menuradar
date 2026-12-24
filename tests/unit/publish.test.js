const test = require('node:test');
const assert = require('node:assert/strict');
const { makeGitHub } = require('../github-fake.cjs');
const { newMenu, newItem, newCategory } = require('../../js/core/menu.js');
const { pagesUrl, uniqueSlug, extractAssets, checkAccess, publishMenu, PUBLISH_ERRORS } = require('../../js/core/publish.js');

const RED = 'data:image/jpeg;base64,' + Buffer.from('foto roja').toString('base64');
const BLUE = 'data:image/jpeg;base64,' + Buffer.from('foto azul').toString('base64');

function menu(extra = {}) {
  const c = newCategory('Pizzas');
  c.items.push(newItem({ name: 'Campestre', price: 690, photo: RED }), newItem({ name: 'Atrevida', price: 650, photo: RED }));
  return newMenu(Object.assign({ name: 'Atrevida', whatsapp: '094 823 963', categories: [c] }, extra));
}
const opts = (gh, extra = {}) => Object.assign({ token: gh.token, repo: gh.full, agency: 'Menús Digitales UY', countryCode: '598', fetchImpl: gh.fetch, takenSlugs: new Set() }, extra);
const seq = gh => gh.calls.map(c => `${c.method} ${c.path.replace('/repos/' + gh.full, '')}`.replace(/\/[0-9a-f]{40}/g, '/:sha'));

test('pagesUrl con repo de proyecto y con repo de usuario', () => {
  assert.equal(pagesUrl('AntoScarazini/menus', 'atrevida'), 'https://antoscarazini.github.io/menus/atrevida/');
  assert.equal(pagesUrl('ana/ana.github.io', 'x'), 'https://ana.github.io/x/');
});

test('uniqueSlug evita los tomados y nunca queda vacío', () => {
  assert.equal(uniqueSlug('Atrevida', new Set(['atrevida'])), 'atrevida-2');
  assert.equal(uniqueSlug('Atrevida', new Set(['atrevida', 'atrevida-2'])), 'atrevida-3');
  assert.equal(uniqueSlug('Heladería Sol', new Set()), 'heladeria-sol');
  assert.equal(uniqueSlug('', new Set()), 'menu');
});

test('extractAssets: la misma foto en dos platos es un solo archivo', () => {
  const a = extractAssets(menu());
  assert.equal(a.files.length, 1);
  assert.match(a.files[0].path, /^img\/[0-9a-f]{8}\.jpg$/);
  assert.equal(a.files[0].base64, RED.split(',')[1]);
  assert.equal(a.assetFor(RED), a.files[0].path);
  assert.equal(a.assetFor(BLUE), undefined);
});

test('publishMenu sigue la secuencia de la API de Git y sube carta e imágenes', async () => {
  const gh = makeGitHub();
  const r = await publishMenu(menu(), opts(gh));
  assert.deepEqual(seq(gh), [
    'GET ', 'GET /git/ref/heads/main', 'GET /git/commits/:sha', 'GET /git/trees/:sha?recursive=1',
    'POST /git/blobs', 'POST /git/blobs', 'POST /git/trees', 'POST /git/commits', 'PATCH /git/refs/heads/main'
  ]);
  const files = gh.filesNow();
  const img = Object.keys(files).find(p => p.startsWith('atrevida/img/'));
  assert.match(img, /^atrevida\/img\/[0-9a-f]{8}\.jpg$/);
  assert.ok('atrevida/index.html' in files && '.nojekyll' in files && 'README.md' in files);
  assert.ok(files['atrevida/index.html'].includes('src="img/'));
  assert.ok(!files['atrevida/index.html'].includes('data:image'));
  assert.ok(files['atrevida/index.html'].includes('Campestre'));
  assert.equal(r.url, 'https://prueba.github.io/menus/atrevida/');
  assert.equal(r.slug, 'atrevida');
  assert.match(r.commitSha, /^[0-9a-f]{40}$/);
  const commit = gh.calls.find(c => c.method === 'POST' && c.path.endsWith('/git/commits'));
  assert.equal(commit.body.message, 'Publicar Atrevida');
  assert.equal(gh.calls[0].headers.Authorization, 'Bearer ' + gh.token);
  assert.equal(gh.calls[0].headers['X-GitHub-Api-Version'], '2022-11-28');
});

test('republicar con otra foto borra la vieja y no toca los otros menús', async () => {
  const gh = makeGitHub({ files: { 'README.md': '#', 'otra/index.html': '<p>otra</p>' } });
  const m = menu();
  await publishMenu(m, opts(gh));
  const old = Object.keys(gh.filesNow()).find(p => p.startsWith('atrevida/img/'));
  for (const it of m.categories[0].items) it.photo = BLUE;
  m.slug = 'atrevida';
  gh.calls.length = 0;
  await publishMenu(m, opts(gh));
  const tree = gh.calls.find(c => c.method === 'POST' && c.path.endsWith('/git/trees')).body.tree;
  assert.ok(tree.some(e => e.path === old && e.sha === null), 'borra la imagen vieja');
  assert.ok(!tree.some(e => e.path.startsWith('otra/')), 'no toca otra/');
  assert.ok(!tree.some(e => e.path === '.nojekyll'), '.nojekyll ya estaba');
  const files = gh.filesNow();
  assert.ok(!(old in files));
  assert.equal(files['otra/index.html'], '<p>otra</p>');
});

test('si falla un blob no se mueve la rama', async () => {
  const gh = makeGitHub();
  gh.state.failOn = { key: 'POST /git/blobs', status: 500 };
  await assert.rejects(publishMenu(menu(), opts(gh)), /GitHub/);
  assert.ok(!gh.calls.some(c => c.method === 'PATCH'));
  assert.deepEqual(Object.keys(gh.filesNow()), ['README.md']);
});

test('errores con textos en español', async () => {
  const gh = makeGitHub();
  await assert.rejects(publishMenu(menu(), opts(gh, { token: 'ghp_mala' })), { message: PUBLISH_ERRORS[401] });
  await assert.rejects(publishMenu(menu(), opts(gh, { repo: 'prueba/otro' })), { message: PUBLISH_ERRORS[404].replace('{repo}', 'prueba/otro') });
  const vacio = makeGitHub({ empty: true });
  await assert.rejects(publishMenu(menu(), opts(vacio)), { message: PUBLISH_ERRORS[409] });
  const caido = Object.assign({}, gh, { fetch: async () => { throw new TypeError('Failed to fetch'); } });
  await assert.rejects(publishMenu(menu(), opts(caido)), { message: PUBLISH_ERRORS.net });
  await assert.rejects(publishMenu(menu(), opts(gh, { token: '  ' })), { message: PUBLISH_ERRORS.config });
  await assert.rejects(publishMenu(menu(), opts(gh, { repo: 'sin-barra' })), { message: PUBLISH_ERRORS.config });
  assert.equal(PUBLISH_ERRORS[401], 'La clave de GitHub no es válida o venció. Crea una nueva en Ajustes.');
  assert.equal(PUBLISH_ERRORS[409], 'El repositorio está vacío. Créalo con la casilla «Add a README» marcada.');
});

test('el token se recorta y el menú con slug lo conserva aunque cambie de nombre', async () => {
  const gh = makeGitHub();
  const r = await publishMenu(menu({ name: 'Atrevida Pizzería', slug: 'atrevida' }), opts(gh, { token: '  ' + gh.token + '\n' }));
  assert.equal(r.slug, 'atrevida');
  assert.ok('atrevida/index.html' in gh.filesNow());
});

test('dos menús con el mismo nombre no se pisan', async () => {
  const gh = makeGitHub();
  const r = await publishMenu(menu(), opts(gh, { takenSlugs: new Set(['atrevida']) }));
  assert.equal(r.slug, 'atrevida-2');
});

test('el HTML publicado nunca contiene la clave', async () => {
  const gh = makeGitHub();
  await publishMenu(menu({ tagline: 'x' }), opts(gh));
  for (const [p, text] of Object.entries(gh.filesNow())) assert.ok(!text.includes(gh.token), p);
  for (const c of gh.calls) if (c.body) assert.ok(!JSON.stringify(c.body).includes(gh.token));
});

test('checkAccess devuelve el repo y su rama', async () => {
  const gh = makeGitHub();
  assert.deepEqual(await checkAccess({ token: gh.token, repo: gh.full, fetchImpl: gh.fetch }), { fullName: 'prueba/menus', defaultBranch: 'main' });
  await assert.rejects(checkAccess({ token: 'x', repo: gh.full, fetchImpl: gh.fetch }), { message: PUBLISH_ERRORS[401] });
});
