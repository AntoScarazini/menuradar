/* Publicar una carta en un repositorio de GitHub con Pages, con la API de datos de Git.
   Todo en un solo commit: si algo falla antes del final, la rama no se mueve y sigue en línea la versión anterior. */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const api = factory(isNode ? Object.assign({}, require('./menu.js'), require('./export.js')) : root.MR);
  if (isNode) module.exports = api;
  else { root.MR = root.MR || {}; Object.assign(root.MR, api); }
})(typeof self !== 'undefined' ? self : this, function (MR) {
  const API = 'https://api.github.com';
  const REPO = /^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/;
  const IMG = /^data:image\/(png|jpe?g|webp|gif);base64,([A-Za-z0-9+/=]+)$/;
  const EXT = { png: 'png', jpeg: 'jpg', jpg: 'jpg', webp: 'webp', gif: 'gif' };

  const PUBLISH_ERRORS = {
    401: 'La clave de GitHub no es válida o venció. Crea una nueva en Ajustes.',
    403: 'La clave no tiene permiso para escribir en ese repositorio. Revisa que tenga Contents: Read and write.',
    404: 'No encontramos el repositorio «{repo}» o la clave no tiene acceso a él.',
    409: 'El repositorio está vacío. Créalo con la casilla «Add a README» marcada.',
    422: 'El repositorio cambió mientras publicabas. Prueba de nuevo.',
    net: 'No hay conexión con GitHub. Revisa internet y prueba de nuevo.',
    config: 'Configura GitHub en Ajustes para publicar.'
  };

  function fail(code, repo, status) {
    const text = PUBLISH_ERRORS[code] || `GitHub respondió con un error (${status}). Prueba de nuevo en un rato.`;
    const err = new Error(text.replace('{repo}', repo || ''));
    err.code = code;
    return err;
  }

  function pagesUrl(repo, slug) {
    const [owner, name] = String(repo).split('/');
    const host = owner.toLowerCase() + '.github.io';
    return name.toLowerCase() === host ? `https://${host}/${slug}/` : `https://${host}/${name}/${slug}/`;
  }

  function uniqueSlug(name, taken) {
    const base = MR.slugify(name || '');
    if (!taken || !taken.has(base)) return base;
    for (let i = 2; ; i++) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
  }

  /* FNV-1a de 32 bits, en 8 hex. */
  function fnv(s) {
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return (h >>> 0).toString(16).padStart(8, '0');
  }

  /* Las fotos del menú pasan a archivos aparte: la carta pesa menos y carga más rápido. */
  function extractAssets(menu) {
    const byUrl = new Map(), files = [];
    const add = d => {
      const m = IMG.exec(String(d || ''));
      if (!m || byUrl.has(d)) return;
      const path = `img/${fnv(d)}.${EXT[m[1]]}`;
      byUrl.set(d, path);
      if (!files.some(f => f.path === path)) files.push({ path, base64: m[2] });
    };
    add(menu.cover); add(menu.logo);
    for (const l of menu.locations || []) add(l.photo);
    for (const c of menu.categories || []) for (const it of c.items || []) add(it.photo);
    return { assetFor: d => byUrl.get(d), files };
  }

  function b64utf8(s) {
    if (typeof Buffer !== 'undefined') return Buffer.from(s, 'utf8').toString('base64');
    const bytes = new TextEncoder().encode(s);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }

  function client({ token, repo, fetchImpl }) {
    const t = String(token || '').trim(), r = String(repo || '').trim();
    if (!t || !REPO.test(r)) throw fail('config');
    const f = fetchImpl || (typeof fetch === 'function' ? fetch.bind(typeof self !== 'undefined' ? self : globalThis) : null);
    return async (method, path, body) => {
      let res;
      try {
        res = await f(API + `/repos/${r}` + path, {
          method,
          headers: { Authorization: `Bearer ${t}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' },
          body: body ? JSON.stringify(body) : undefined
        });
      } catch (err) { throw fail('net'); }
      if (!res.ok) throw fail(PUBLISH_ERRORS[res.status] ? res.status : 'other', r, res.status);
      return res.json();
    };
  }

  async function checkAccess({ token, repo, fetchImpl }) {
    const gh = client({ token, repo, fetchImpl });
    const info = await gh('GET', '');
    return { fullName: info.full_name, defaultBranch: info.default_branch };
  }

  async function publishMenu(menu, { token, repo, agency, countryCode, fetchImpl, takenSlugs } = {}) {
    const gh = client({ token, repo, fetchImpl });
    const slug = menu.slug || uniqueSlug(menu.name, takenSlugs || new Set());

    const assets = extractAssets(menu), used = new Set();
    const html = MR.renderMenuHtml(menu, { agency, countryCode, assetFor: d => { const p = assets.assetFor(d); if (p) used.add(p); return p; } });
    const files = [{ path: 'index.html', base64: b64utf8(html) }].concat(assets.files.filter(f => used.has(f.path)));

    const info = await gh('GET', '');
    const branch = info.default_branch;
    const ref = await gh('GET', `/git/ref/heads/${branch}`);
    const parent = ref.object.sha;
    const commit = await gh('GET', `/git/commits/${parent}`);
    const base = await gh('GET', `/git/trees/${commit.tree.sha}?recursive=1`);

    const tree = [];
    for (const f of files) {
      const blob = await gh('POST', '/git/blobs', { content: f.base64, encoding: 'base64' });
      tree.push({ path: `${slug}/${f.path}`, mode: '100644', type: 'blob', sha: blob.sha });
    }
    const keep = new Set(tree.map(e => e.path));
    for (const e of base.tree || []) {
      if (e.type === 'blob' && e.path.startsWith(slug + '/') && !keep.has(e.path)) tree.push({ path: e.path, mode: e.mode || '100644', type: 'blob', sha: null });
    }
    if (!(base.tree || []).some(e => e.path === '.nojekyll')) tree.push({ path: '.nojekyll', mode: '100644', type: 'blob', content: '' });

    const newTree = await gh('POST', '/git/trees', { base_tree: commit.tree.sha, tree });
    const newCommit = await gh('POST', '/git/commits', { message: `Publicar ${menu.name || slug}`, tree: newTree.sha, parents: [parent] });
    await gh('PATCH', `/git/refs/heads/${branch}`, { sha: newCommit.sha });
    return { url: pagesUrl(repo.trim(), slug), slug, commitSha: newCommit.sha };
  }

  return { pagesUrl, uniqueSlug, extractAssets, checkAccess, publishMenu, PUBLISH_ERRORS };
});
