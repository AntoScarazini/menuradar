/* Arranque de la app: almacenamiento, ajustes, navegación, avisos y diálogos. */
(function () {
  const MR = window.MR;
  const $ = s => document.querySelector(s);
  const VIEWS = ['prospeccion', 'prospectos', 'menus', 'ajustes'];
  MR.views = MR.views || {};

  const app = MR.app = { store: null, settings: null, current: null, inited: {} };

  app.ls = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sin espacio o bloqueado */ } }
  };

  let toastTimer;
  app.toast = msg => {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  };

  app.confirm = (msg, okLabel = 'Aceptar') => new Promise(done => {
    const d = $('#dlg'), ok = $('#dlg-ok'), no = $('#dlg-no');
    $('#dlg-msg').textContent = msg;
    ok.textContent = okLabel;
    d.hidden = false;
    ok.focus();
    const close = v => { d.hidden = true; ok.onclick = no.onclick = d.onkeydown = null; done(v); };
    ok.onclick = () => close(true);
    no.onclick = () => close(false);
    d.onkeydown = e => { if (e.key === 'Escape') close(false); };
  });

  /* Enlace público del menú de cada prospecto, para ponerlo en el primer WhatsApp. */
  app.menuLinks = new Map();
  app.refreshMenuLinks = async () => {
    const menus = await app.store.all('menus').catch(() => []);
    const links = new Map(), when = new Map();
    for (const m of menus) {
      if (!m.prospectId || !m.publicUrl) continue;
      const t = m.publishedAt || m.updatedAt || 0;
      if (!links.has(m.prospectId) || t > when.get(m.prospectId)) { links.set(m.prospectId, m.publicUrl); when.set(m.prospectId, t); }
    }
    app.menuLinks = links;
  };

  app.saveSettings = async patch => {
    app.settings = Object.assign({}, app.settings, patch, { id: 'main' });
    await app.store.put('settings', app.settings);
    return app.settings;
  };

  /* Descarga un archivo generado (menú, QR, respaldo). */
  app.download = (name, data, type = 'text/plain') => {
    const blob = data instanceof Blob ? data : new Blob([data], { type });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  };

  app.go = (name, params) => {
    if (!VIEWS.includes(name)) name = 'prospeccion';
    app.pending = params || null;
    if (location.hash !== '#' + name) location.hash = name; else show(name);
  };

  function show(name) {
    if (!VIEWS.includes(name)) name = 'prospeccion';
    const params = app.pending; app.pending = null;
    for (const v of VIEWS) document.getElementById('view-' + v).hidden = v !== name;
    for (const b of document.querySelectorAll('.rail-btn')) b.classList.toggle('on', b.dataset.view === name);
    const view = MR.views[name];
    const el = document.getElementById('view-' + name);
    if (view && !app.inited[name]) { app.inited[name] = true; view.init(app, el); }
    app.current = name;
    if (view && view.show) view.show(params);
    document.title = { prospeccion: 'Prospección', prospectos: 'Prospectos', menus: 'Menús', ajustes: 'Ajustes' }[name] + ' · MenuRadar';
  }

  /* Si el navegador no deja usar IndexedDB (modo privado), se guarda solo en memoria. */
  function memoryStore() {
    const db = { prospects: new Map(), menus: new Map(), settings: new Map() };
    const s = {
      get: async (t, id) => db[t].get(id),
      all: async t => [...db[t].values()],
      put: async (t, o) => { db[t].set(o.id, o); },
      del: async (t, id) => { db[t].delete(id); },
      exportAll: async () => ({ version: 1, prospects: await s.all('prospects'), menus: await s.all('menus'), settings: await s.all('settings') }),
      importAll: async d => {
        if (!d || d.version !== 1) throw new Error('Este archivo no es un respaldo válido de MenuRadar.');
        for (const t of Object.keys(db)) { db[t].clear(); for (const r of d[t] || []) db[t].set(r.id, r); }
      }
    };
    return s;
  }

  async function start() {
    try { app.store = await MR.openStore(); } catch (e) {
      app.store = memoryStore();
      setTimeout(() => app.toast('Este navegador no permite guardar datos: lo que hagas se perderá al cerrar.'), 600);
    }
    const stored = (await app.store.get('settings', 'main').catch(() => null)) || null;
    app.settings = MR.migrateSettings(stored);
    if (stored && JSON.stringify(stored) !== JSON.stringify(app.settings)) await app.store.put('settings', app.settings).catch(() => {});
    await app.refreshMenuLinks();
    for (const b of document.querySelectorAll('.rail-btn')) b.addEventListener('click', () => app.go(b.dataset.view));
    window.addEventListener('hashchange', () => show(location.hash.slice(1)));
    show(location.hash.slice(1) || 'prospeccion');
  }

  start();
})();
