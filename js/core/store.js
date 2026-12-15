/* Datos guardados en el navegador (IndexedDB): prospectos, menús y ajustes. */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.MR = root.MR || {}; Object.assign(root.MR, api); }
})(typeof self !== 'undefined' ? self : this, function (root) {
  const TABLES = ['prospects', 'menus', 'settings'];
  const DEFAULT_SETTINGS = {
    id: 'main',
    agency: 'Mi agencia',
    countryCode: '58',
    currency: '$',
    googleKey: '',
    useGoogle: false,
    pitch: 'Hola, {negocio}! Soy de {agencia}. Ayudamos a negocios de {ciudad} a tener su menú digital con código QR: sus clientes lo ven en el celular sin descargar nada y ustedes cambian precios cuando quieran. ¿Les puedo mostrar un ejemplo hecho para ustedes?'
  };

  const idb = () => (typeof indexedDB !== 'undefined' ? indexedDB : root.indexedDB);
  const done = req => new Promise((ok, fail) => {
    req.onsuccess = () => ok(req.result);
    req.onerror = () => fail(req.error);
  });

  function openStore(name = 'menuradar') {
    return new Promise((ok, fail) => {
      let req;
      try { req = idb().open(name, 1); } catch (e) { return fail(e); }
      req.onupgradeneeded = () => {
        for (const t of TABLES) if (!req.result.objectStoreNames.contains(t)) req.result.createObjectStore(t, { keyPath: 'id' });
      };
      req.onerror = () => fail(req.error);
      req.onsuccess = () => ok(makeStore(req.result));
    });
  }

  function makeStore(db) {
    const tx = (t, mode) => db.transaction(t, mode).objectStore(t);
    const store = {
      get: (t, id) => done(tx(t, 'readonly').get(id)),
      all: t => done(tx(t, 'readonly').getAll()),
      del: (t, id) => done(tx(t, 'readwrite').delete(id)),
      put(t, obj) {
        if (!obj || obj.id == null) return Promise.reject(new Error('Falta el id del registro.'));
        return done(tx(t, 'readwrite').put(obj));
      },
      async exportAll() {
        return { version: 1, exportedAt: new Date().toISOString(),
          prospects: await store.all('prospects'), menus: await store.all('menus'), settings: await store.all('settings') };
      },
      importAll(data) {
        if (!data || data.version !== 1) return Promise.reject(new Error('Este archivo no es un respaldo válido de MenuRadar.'));
        return new Promise((ok, fail) => {
          const t = db.transaction(TABLES, 'readwrite');
          for (const name of TABLES) {
            const os = t.objectStore(name);
            os.clear();
            for (const row of data[name] || []) if (row && row.id != null) os.put(row);
          }
          t.oncomplete = () => ok();
          t.onerror = () => fail(t.error);
          t.onabort = () => fail(t.error || new Error('No se pudo restaurar el respaldo.'));
        });
      }
    };
    return store;
  }

  return { openStore, DEFAULT_SETTINGS };
});
