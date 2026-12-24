/* Vista Menús: lista, editor con vista previa, exportación y QR. */
(function () {
  const MR = window.MR;
  const e = MR.escapeHtml;
  const PALETTES = [
    { name: 'Rojo', primary: '#e11d2e', bg: '#fffaf5', text: '#1c1917' },
    { name: 'Café', primary: '#7c4a2d', bg: '#fbf6ef', text: '#2b1d14' },
    { name: 'Menta', primary: '#0f766e', bg: '#f0fdf9', text: '#0f1f1c' },
    { name: 'Helado', primary: '#db2777', bg: '#fff5f9', text: '#2a1020' },
    { name: 'Noche', primary: '#f59e0b', bg: '#111113', text: '#f4f4f5' }
  ];
  const ICON = {
    up: '<svg viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
    down: '<svg viewBox="0 0 24 24"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
    del: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
    cam: '<svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>'
  };
  let app, el, menu = null, saveTimer = null;

  function init(a, root) {
    app = a; el = root;
    el.addEventListener('click', onClick);
    el.addEventListener('input', onInput);
    el.addEventListener('change', onChange);
    el.addEventListener('focusout', onBlur);
  }

  async function show(params) {
    await flushSave();
    if (params && params.menuId) {
      const m = await app.store.get('menus', params.menuId);
      if (m) return openEditor(m);
    }
    menu = null;
    renderList();
  }

  /* ---------- Lista ---------- */
  async function renderList() {
    const menus = (await app.store.all('menus')).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    el.innerHTML = `
      <header class="page-head">
        <div><p class="eyebrow">Tu producto</p><h1>Menús digitales</h1>
        <p class="lead-sub">Crea el menú de cada cliente, revísalo en un teléfono y publícalo con su código QR.</p></div>
        <div class="head-actions"><button class="btn primary" id="menu-new" type="button">Nuevo menú</button></div>
      </header>
      <div class="cards menu-list">${menus.length ? menus.map(m => {
        const items = m.categories.reduce((n, c) => n + c.items.length, 0);
        return `<button class="menu-card" type="button" data-open="${e(m.id)}" style="--mp:${e(safeColor(m.colors.primary))}">
          <span class="mc-band"></span>
          <span class="mc-body"><b>${e(m.name)}</b>
          <span>${m.categories.length} categorías · ${items} platos${m.isSample ? ' · <em>de ejemplo</em>' : ''}</span>
          <span class="mc-date">Editado ${new Date(m.updatedAt || Date.now()).toLocaleDateString('es')}${m.publicUrl ? ' · publicado' : ''}</span></span>
        </button>`;
      }).join('') : `<div class="empty"><h2>Aún no tienes menús</h2><p>Crea uno desde cero o desde un prospecto con <b>Menú de muestra</b>.</p></div>`}</div>`;
  }

  /* ---------- Editor ---------- */
  function openEditor(m) {
    menu = m;
    el.innerHTML = `
      <header class="page-head">
        <div><button class="link-back" type="button" data-act="back">← Todos los menús</button><h1>Editar menú</h1></div>
        <div class="head-actions"><button class="btn ghost danger" type="button" data-act="del-menu">Eliminar menú</button></div>
      </header>
      <div class="m-grid">
        <div class="m-edit">
          <div class="sample-note" ${menu.isSample ? '' : 'hidden'}>
            <p><b>Menú de ejemplo.</b> Los platos y precios son de muestra: cámbialos con los del negocio antes de publicarlo.</p>
            <button class="btn" type="button" data-act="unsample">Ya tiene datos reales</button>
          </div>
          <section class="box">
            <h2>Negocio</h2>
            <div class="f2">
              <label class="fld"><span>Nombre</span><input id="m-name" data-k="name" value="${e(menu.name)}"></label>
              <label class="fld"><span>Frase corta</span><input id="m-tagline" data-k="tagline" value="${e(menu.tagline)}" placeholder="Ej.: Helados artesanales desde 1998"></label>
              <label class="fld"><span>Dirección</span><input id="m-address" data-k="address" value="${e(menu.address)}"></label>
              <label class="fld"><span>Horario</span><input id="m-hours" data-k="hours" value="${e(menu.hours)}" placeholder="Lun a Dom, 11:00 a 22:00"></label>
              <label class="fld"><span>WhatsApp para pedidos</span><input id="m-whatsapp" data-k="whatsapp" value="${e(menu.whatsapp)}" inputmode="tel" placeholder="0414 1234567"></label>
              <label class="fld"><span>Moneda</span><input id="m-currency" data-k="currency" value="${e(menu.currency)}" maxlength="4"></label>
            </div>
          </section>
          <section class="box">
            <h2>Apariencia</h2>
            <div class="look">
              <label class="logo-up" title="Subir logo">${menu.logo ? `<img src="${e(menu.logo)}" alt="Logo">` : `${ICON.cam}<span>Logo</span>`}
                <input type="file" accept="image/*" id="m-logo" hidden></label>
              <div class="pal">${PALETTES.map((p, i) => `<button type="button" class="sw" data-pal="${i}" style="--a:${p.primary};--b:${p.bg}" title="${p.name}"><span></span>${p.name}</button>`).join('')}</div>
            </div>
            <div class="f3">
              <label class="fld"><span>Color principal</span><input type="color" id="m-c-primary" data-c="primary" value="${e(safeColor(menu.colors.primary))}"></label>
              <label class="fld"><span>Fondo</span><input type="color" id="m-c-bg" data-c="bg" value="${e(safeColor(menu.colors.bg))}"></label>
              <label class="fld"><span>Texto</span><input type="color" id="m-c-text" data-c="text" value="${e(safeColor(menu.colors.text))}"></label>
            </div>
          </section>
          <section class="box">
            <h2>Categorías y platos</h2>
            <div id="m-cats"></div>
            <button class="btn add" id="add-cat" type="button">+ Agregar categoría</button>
          </section>
        </div>
        <aside class="m-side">
          <div class="phone"><iframe id="m-preview" title="Vista previa del menú" sandbox="allow-popups allow-same-origin"></iframe></div>
          <section class="box publish">
            <h2>Publicar</h2>
            <ol class="steps">
              <li><b>Descarga el menú.</b> Es una sola página con todo adentro, fotos incluidas.
                <div class="row"><button class="btn primary" id="m-download" type="button">Descargar menú (.html)</button><button class="btn" id="m-open" type="button">Ver en pantalla completa</button></div></li>
              <li><b>Súbelo gratis a internet.</b> Por ejemplo en <a href="https://app.netlify.com/drop" target="_blank" rel="noopener">Netlify Drop</a> (arrastras el archivo; con cuenta gratis queda fijo) o en GitHub Pages.</li>
              <li><b>Pega aquí el enlace público</b> para crear su código QR.
                <label class="fld"><span>Enlace del menú</span><input id="m-url" type="url" inputmode="url" placeholder="https://…" value="${e(menu.publicUrl)}"></label>
                <p class="msg small" id="qr-msg"></p>
                <div class="qr-box" id="qr-box" hidden><div id="qr"></div>
                  <div class="row"><button class="btn primary" id="qr-download" type="button">Descargar QR (PNG)</button><button class="btn" id="qr-copy" type="button">Copiar enlace</button></div></div></li>
            </ol>
          </section>
        </aside>
      </div>`;
    renderCats();
    refreshPreview();
    if (menu.publicUrl) renderQr();
    el.scrollTop = 0;
  }

  function safeColor(c) { return /^#[0-9a-f]{6}$/i.test(c || '') ? c : '#e11d2e'; }

  function renderCats() {
    const box = el.querySelector('#m-cats');
    box.innerHTML = menu.categories.map((c, ci) => `
      <div class="cat" data-c="${e(c.id)}">
        <div class="cat-head">
          <input class="c-name" value="${e(c.name)}" aria-label="Nombre de la categoría" placeholder="Nombre de la categoría">
          <button type="button" class="ib c-up" aria-label="Subir categoría" ${ci === 0 ? 'disabled' : ''}>${ICON.up}</button>
          <button type="button" class="ib c-down" aria-label="Bajar categoría" ${ci === menu.categories.length - 1 ? 'disabled' : ''}>${ICON.down}</button>
          <button type="button" class="ib c-del" aria-label="Eliminar categoría">${ICON.del}</button>
        </div>
        <div class="items">${c.items.map((it, ii) => `
          <div class="item${it.available === false ? ' off' : ''}" data-i="${e(it.id)}">
            <label class="thumb" title="Foto del plato">${it.photo ? `<img src="${e(it.photo)}" alt="">` : ICON.cam}<input type="file" accept="image/*" class="i-photo" hidden></label>
            <div class="i-fields">
              <input class="i-name" value="${e(it.name)}" placeholder="Nombre del plato" aria-label="Nombre del plato">
              <input class="i-price" value="${e(it.price)}" inputmode="decimal" placeholder="Precio" aria-label="Precio">
              <input class="i-desc" value="${e(it.desc)}" placeholder="Descripción (opcional)" aria-label="Descripción">
            </div>
            <div class="i-tools">
              <label class="av"><input type="checkbox" class="i-av" ${it.available === false ? '' : 'checked'}> Disponible</label>
              <span class="ibs">
                <button type="button" class="ib i-up" aria-label="Subir plato" ${ii === 0 ? 'disabled' : ''}>${ICON.up}</button>
                <button type="button" class="ib i-down" aria-label="Bajar plato" ${ii === c.items.length - 1 ? 'disabled' : ''}>${ICON.down}</button>
                <button type="button" class="ib i-del" aria-label="Eliminar plato">${ICON.del}</button>
              </span>
            </div>
          </div>`).join('')}</div>
        <button type="button" class="btn add add-item">+ Agregar plato</button>
      </div>`).join('') || '<p class="hint">Agrega una categoría, por ejemplo "Helados" o "Bebidas".</p>';
  }

  function refreshPreview() {
    const f = el.querySelector('#m-preview');
    if (!f) return;
    let y = 0;
    try { y = f.contentWindow ? f.contentWindow.scrollY : 0; } catch (err) { y = 0; }
    f.onload = () => { try { if (y) f.contentWindow.scrollTo({ top: y, behavior: 'instant' }); } catch (err) { /* sin acceso */ } };
    f.srcdoc = MR.renderMenuHtml(menu, { agency: app.settings.agency, countryCode: app.settings.countryCode, preview: true });
  }

  /* Guarda el menú que se estaba editando al momento del cambio, aunque ya se haya salido del editor. */
  let pending = null;
  function save(now) {
    clearTimeout(saveTimer);
    const m = menu;
    pending = async () => {
      pending = null;
      if (!m) return;
      m.updatedAt = Date.now();
      await app.store.put('menus', m);
      if (m === menu) refreshPreview();
    };
    if (now) return pending();
    saveTimer = setTimeout(pending, 300);
  }
  async function flushSave() { clearTimeout(saveTimer); if (pending) await pending(); }

  function locate(node) {
    const c = node.closest('.cat'), it = node.closest('.item');
    const cat = c && menu.categories.find(x => x.id === c.dataset.c);
    const item = cat && it && cat.items.find(x => x.id === it.dataset.i);
    return { cat, item };
  }

  function move(arr, obj, d) {
    const i = arr.indexOf(obj), j = i + d;
    if (i < 0 || j < 0 || j >= arr.length) return;
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }

  function onInput(ev) {
    if (!menu) return;
    const t = ev.target;
    if (t.dataset.k) { menu[t.dataset.k] = t.value; return save(); }
    if (t.dataset.c) { menu.colors[t.dataset.c] = t.value; return save(); }
    const { cat, item } = locate(t);
    if (t.matches('.c-name') && cat) cat.name = t.value;
    else if (item && t.matches('.i-name')) item.name = t.value;
    else if (item && t.matches('.i-desc')) item.desc = t.value;
    else if (item && t.matches('.i-price')) item.price = MR.parsePrice(t.value);
    else return;
    save();
  }

  async function onChange(ev) {
    if (!menu) return;
    const t = ev.target;
    if (t.matches('.i-av')) {
      const { item } = locate(t);
      item.available = t.checked;
      t.closest('.item').classList.toggle('off', !t.checked);
      return save(true);
    }
    if (t.matches('.i-photo, #m-logo') && t.files && t.files[0]) {
      try {
        if (t.id === 'm-logo') {
          menu.logo = await MR.compressImage(t.files[0], 400, .85);
          const lab = el.querySelector('.logo-up');
          lab.querySelectorAll('img, svg, span').forEach(n => n.remove());
          lab.prepend(Object.assign(new Image(), { src: menu.logo, alt: 'Logo' }));
        } else {
          const { item } = locate(t);
          item.photo = await MR.compressImage(t.files[0], 1000);
          const th = t.closest('.thumb');
          th.querySelectorAll('svg, img').forEach(n => n.remove());
          th.prepend(Object.assign(new Image(), { src: item.photo, alt: '' }));
        }
        save(true);
      } catch (err) { app.toast(err.message); }
    }
  }

  function onBlur(ev) {
    if (!menu) return;
    const t = ev.target;
    if (t.id === 'm-whatsapp' && t.value.trim()) {
      const n = MR.normalizePhone(t.value, app.settings.countryCode);
      if (n) { t.value = n; menu.whatsapp = n; save(true); }
      else app.toast('Ese número de WhatsApp no parece válido.');
    }
    if (t.matches('.i-price')) { const { item } = locate(t); if (item) t.value = item.price; }
    if (t.id === 'm-url') setUrl(t.value);
  }

  async function onClick(ev) {
    const t = ev.target;
    const open = t.closest('[data-open]');
    if (open) { await flushSave(); const m = await app.store.get('menus', open.dataset.open); if (m) openEditor(m); return; }
    if (t.closest('#menu-new')) {
      const m = MR.newMenu({ currency: app.settings.currency, categories: [MR.newCategory('Destacados')] });
      await app.store.put('menus', m);
      return openEditor(m);
    }
    if (!menu) return;
    const act = t.closest('[data-act]');
    if (act && act.dataset.act === 'back') { await flushSave(); menu = null; return renderList(); }
    if (act && act.dataset.act === 'unsample') { menu.isSample = false; el.querySelector('.sample-note').hidden = true; return save(true); }
    if (act && act.dataset.act === 'del-menu') {
      if (!(await app.confirm(`¿Eliminar el menú de ${menu.name}? No se puede deshacer.`, 'Eliminar'))) return;
      await app.store.del('menus', menu.id);
      menu = null;
      app.toast('Menú eliminado');
      return renderList();
    }
    const pal = t.closest('[data-pal]');
    if (pal) {
      const p = PALETTES[Number(pal.dataset.pal)];
      menu.colors = { primary: p.primary, bg: p.bg, text: p.text };
      for (const k of ['primary', 'bg', 'text']) el.querySelector(`[data-c="${k}"]`).value = menu.colors[k];
      return save(true);
    }
    if (t.closest('#add-cat')) {
      menu.categories.push(MR.newCategory(''));
      renderCats(); save(true);
      const inputs = el.querySelectorAll('.c-name'); inputs[inputs.length - 1].focus();
      return;
    }
    if (t.closest('#m-download')) return app.download(MR.slugify(menu.name) + '.html', MR.renderMenuHtml(menu, { agency: app.settings.agency, countryCode: app.settings.countryCode }), 'text/html;charset=utf-8');
    if (t.closest('#m-open')) {
      const url = URL.createObjectURL(new Blob([MR.renderMenuHtml(menu, { agency: app.settings.agency, countryCode: app.settings.countryCode })], { type: 'text/html' }));
      window.open(url, '_blank', 'noopener');
      return setTimeout(() => URL.revokeObjectURL(url), 60000);
    }
    if (t.closest('#qr-download')) return downloadQr();
    if (t.closest('#qr-copy')) {
      try { await navigator.clipboard.writeText(menu.publicUrl); app.toast('Enlace copiado'); }
      catch (err) { app.toast('No se pudo copiar: selecciona el enlace y cópialo a mano.'); }
      return;
    }
    const { cat, item } = locate(t);
    if (!cat) return;
    if (t.closest('.add-item')) {
      cat.items.push(MR.newItem());
      renderCats(); save(true);
      const items = el.querySelectorAll(`.cat[data-c="${CSS.escape(cat.id)}"] .i-name`); items[items.length - 1].focus();
      return;
    }
    if (t.closest('.c-up')) move(menu.categories, cat, -1);
    else if (t.closest('.c-down')) move(menu.categories, cat, 1);
    else if (t.closest('.c-del')) {
      if (cat.items.length && !(await app.confirm(`¿Eliminar la categoría "${cat.name || 'sin nombre'}" y sus ${cat.items.length} platos?`, 'Eliminar'))) return;
      menu.categories.splice(menu.categories.indexOf(cat), 1);
    } else if (item && t.closest('.i-up')) move(cat.items, item, -1);
    else if (item && t.closest('.i-down')) move(cat.items, item, 1);
    else if (item && t.closest('.i-del')) cat.items.splice(cat.items.indexOf(item), 1);
    else return;
    renderCats(); save(true);
  }

  /* ---------- QR ---------- */
  function setUrl(raw) {
    const v = String(raw || '').trim();
    const msg = el.querySelector('#qr-msg');
    msg.textContent = '';
    if (!v) { menu.publicUrl = ''; el.querySelector('#qr-box').hidden = true; return save(true); }
    if (!/^https?:\/\/[^\s.]+\.[^\s]+$/i.test(v)) {
      msg.textContent = 'El enlace debe empezar con https:// (cópialo completo desde el navegador).';
      el.querySelector('#qr-box').hidden = true;
      return;
    }
    menu.publicUrl = v;
    renderQr();
    save(true);
  }

  function makeQr() {
    const qr = qrcode(0, 'M');
    let url = menu.publicUrl;
    try { url = encodeURI(decodeURI(url)); } catch (err) { /* ya venía codificado a medias */ }
    qr.addData(url);
    qr.make();
    return qr;
  }

  function renderQr() {
    try {
      el.querySelector('#qr').innerHTML = makeQr().createSvgTag({ cellSize: 5, margin: 2, scalable: true, alt: 'Código QR del menú' });
      el.querySelector('#qr-box').hidden = false;
    } catch (err) {
      el.querySelector('#qr-msg').textContent = 'Ese enlace es demasiado largo para un QR.';
    }
  }

  function downloadQr() {
    const qr = makeQr(), n = qr.getModuleCount(), cell = Math.floor(900 / (n + 8)), size = cell * (n + 8);
    const c = document.createElement('canvas');
    c.width = size; c.height = size + 120;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#000';
    for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) if (qr.isDark(r, col)) g.fillRect((col + 4) * cell, (r + 4) * cell, cell, cell);
    g.textAlign = 'center';
    g.font = '700 44px system-ui, sans-serif';
    g.fillText('Escanea y mira el menú', size / 2, size + 20);
    g.font = '32px system-ui, sans-serif';
    g.fillStyle = '#555';
    g.fillText(String(menu.name).slice(0, 40), size / 2, size + 72);
    c.toBlob(b => app.download('qr-' + MR.slugify(menu.name) + '.png', b), 'image/png');
  }

  (MR.views = MR.views || {}).menus = { init, show };
})();
