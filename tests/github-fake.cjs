/* GitHub falso en memoria para las pruebas de publicación (unitarias y e2e).
   Imita la API de datos de Git: repo, ref, commits, árboles (planos, con recursive=1) y blobs. */
function makeGitHub({ owner = 'prueba', name = 'menus', token = 'ghp_prueba', files = { 'README.md': '# menus' }, empty = false } = {}) {
  const full = `${owner}/${name}`;
  let n = 0;
  const sha = () => (++n).toString(16).padStart(40, '0');
  const blobs = {}, trees = {}, commits = {};
  const refs = {};
  const calls = [];
  const state = { failOn: null, status: null, blobs, trees, commits, refs, calls };

  function putBlob(base64) { const s = sha(); blobs[s] = base64; return s; }
  function putTree(entries) { const s = sha(); trees[s] = entries; return s; }
  if (!empty) {
    const t = putTree(Object.entries(files).map(([path, text]) => ({ path, mode: '100644', type: 'blob', sha: putBlob(Buffer.from(text, 'utf8').toString('base64')) })));
    const c = sha(); commits[c] = { tree: t, parents: [], message: 'Initial commit' };
    refs.main = c;
  }

  /* Árbol con las carpetas implícitas, como lo devuelve GitHub con recursive=1. */
  function withDirs(entries) {
    const dirs = new Set();
    for (const e of entries) { const parts = e.path.split('/'); for (let i = 1; i < parts.length; i++) dirs.add(parts.slice(0, i).join('/')); }
    return [...dirs].map(path => ({ path, mode: '040000', type: 'tree', sha: '0'.repeat(40) })).concat(entries);
  }

  function handle({ method, url, headers = {}, body }) {
    const u = new URL(url);
    const path = u.pathname;
    const key = `${method} ${path.replace(`/repos/${full}`, '')}`;
    calls.push({ method, path: path + u.search, body: body ? JSON.parse(body) : null, headers });
    const auth = headers.authorization || headers.Authorization || '';
    if (state.status) return { status: state.status, json: { message: 'forzado' } };
    if (state.failOn && key.startsWith(state.failOn.key)) return { status: state.failOn.status, json: { message: 'falla forzada' } };
    if (auth !== `Bearer ${token}`) return { status: 401, json: { message: 'Bad credentials' } };
    if (!path.startsWith(`/repos/${full}`)) return { status: 404, json: { message: 'Not Found' } };
    const data = body ? JSON.parse(body) : null;
    let m;
    if (method === 'GET' && path === `/repos/${full}`) return { status: 200, json: { full_name: full, default_branch: 'main', private: false } };
    if (method === 'GET' && (m = path.match(/\/git\/ref\/heads\/(.+)$/))) {
      if (!refs[m[1]]) return { status: empty ? 409 : 404, json: { message: empty ? 'Git Repository is empty.' : 'Not Found' } };
      return { status: 200, json: { ref: 'refs/heads/' + m[1], object: { sha: refs[m[1]], type: 'commit' } } };
    }
    if (method === 'GET' && (m = path.match(/\/git\/commits\/(\w+)$/))) {
      const c = commits[m[1]]; if (!c) return { status: 404, json: { message: 'Not Found' } };
      return { status: 200, json: { sha: m[1], tree: { sha: c.tree }, parents: c.parents.map(p => ({ sha: p })), message: c.message } };
    }
    if (method === 'GET' && (m = path.match(/\/git\/trees\/(\w+)$/))) {
      const t = trees[m[1]]; if (!t) return { status: 404, json: { message: 'Not Found' } };
      return { status: 200, json: { sha: m[1], tree: withDirs(t), truncated: false } };
    }
    if (method === 'POST' && path.endsWith('/git/blobs')) {
      if (data.encoding !== 'base64') return { status: 422, json: { message: 'encoding' } };
      return { status: 201, json: { sha: putBlob(data.content) } };
    }
    if (method === 'POST' && path.endsWith('/git/trees')) {
      const base = data.base_tree ? trees[data.base_tree] : [];
      if (!base) return { status: 422, json: { message: 'base_tree' } };
      const map = new Map(base.map(e => [e.path, e]));
      for (const e of data.tree) {
        if (e.sha === null) { if (!map.has(e.path)) return { status: 422, json: { message: 'no existe ' + e.path } }; map.delete(e.path); continue; }
        const s = e.content != null ? putBlob(Buffer.from(e.content, 'utf8').toString('base64')) : e.sha;
        if (!(s in blobs)) return { status: 422, json: { message: 'blob ' + s } };
        map.set(e.path, { path: e.path, mode: e.mode, type: 'blob', sha: s });
      }
      return { status: 201, json: { sha: putTree([...map.values()]) } };
    }
    if (method === 'POST' && path.endsWith('/git/commits')) {
      if (!trees[data.tree]) return { status: 422, json: { message: 'tree' } };
      const c = sha(); commits[c] = { tree: data.tree, parents: data.parents, message: data.message };
      return { status: 201, json: { sha: c } };
    }
    if (method === 'PATCH' && (m = path.match(/\/git\/refs\/heads\/(.+)$/))) {
      const cur = refs[m[1]];
      if (!commits[data.sha] || (cur && !commits[data.sha].parents.includes(cur))) return { status: 422, json: { message: 'Update is not a fast forward' } };
      refs[m[1]] = data.sha;
      return { status: 200, json: { ref: 'refs/heads/' + m[1], object: { sha: data.sha } } };
    }
    return { status: 404, json: { message: 'Not Found: ' + key } };
  }

  /* Archivos de la rama main ahora, con su contenido en texto. */
  function filesNow() {
    const out = {};
    if (!refs.main) return out;
    for (const e of trees[commits[refs.main].tree]) out[e.path] = Buffer.from(blobs[e.sha], 'base64').toString('utf8');
    return out;
  }

  async function fetchImpl(url, init = {}) {
    const r = handle({ method: init.method || 'GET', url, headers: init.headers || {}, body: init.body });
    return new Response(JSON.stringify(r.json), { status: r.status, headers: { 'content-type': 'application/json' } });
  }

  return { handle, fetch: fetchImpl, calls, state, filesNow, full, token };
}

module.exports = { makeGitHub };
