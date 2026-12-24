/* Vista Menús: lista, editor de la carta con vista previa, exportación y QR. */
(function () {
  const MR = window.MR;
  const e = MR.escapeHtml;
  const ACCENTS = ['#e9b63b', '#ff2d3d', '#4d6534', '#0f766e', '#db2777', '#7c4a2d'];
  const FONT_LABEL = { condensada: 'Condensada', clasica: 'Clásica', redonda: 'Redonda' };
  const TAG_LABEL = { casa: 'De la casa', veg: 'Vegetariano', picante: 'Picante', nuevo: 'Nuevo', sintacc: 'Sin TACC' };
  const LANG_LABEL = { es: 'Español', pt: 'Portugués', en: 'Inglés' };
  /* Orden de la semana en el editor: lunes primero (0 = domingo en los datos). */
  const WEEK = [[1, 'Lunes'], [2, 'Martes'], [3, 'Miércoles'], [4, 'Jueves'], [5, 'Viernes'], [6, 'Sábado'], [0, 'Domingo']];
  const ICON = {
    up: '<svg viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
    down: '<svg viewBox="0 0 24 24"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
    del: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
    cam: '<svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>'
  };
  let app, el, menu = null, saveTimer = null, prevLang = 'es';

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
        return `<button class="menu-card" type="button" data-open="${e(m.id)}" style="--mp:${e(safeColor(m.accent || (m.colors && m.colors.primary)))}">
          <span class="mc-band"></span>
          <span class="mc-body"><b>${e(m.name)}</b>
          <span>${m.categories.length} categorías · ${items} platos${m.isSample ? ' · <em>de ejemplo</em>' : ''}</span>
          <span class="mc-date">Editado ${new Date(m.updatedAt || Date.now()).toLocaleDateString('es')}${m.publicUrl ? ' · publicado' : ''}</span></span>
        </button>`;
      }).join('') : `<div class="empty"><h2>Aún no tienes menús</h2><p>Crea uno desde cero o desde un prospecto con <b>Menú de muestra</b>.</p></div>`}</div>`;
  }

  /* ---------- Editor ---------- */
  function openEditor(m) {
    menu = MR.normalizeMenu(m);
    prevLang = 'es';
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
              <label class="fld"><span>Frase corta</span><input id="m-tagline" data-k="tagline" value="${e(menu.tagline)}" placeholder="Ej.: Pizzería napolitana"></label>
              <label class="fld"><span>WhatsApp para pedidos</span><input id="m-whatsapp" data-k="whatsapp" value="${e(menu.whatsapp)}" inputmode="tel" placeholder="094 123 456"></label>
              <label class="fld"><span>Instagram</span><input id="m-instagram" data-k="instagram" value="${e(menu.instagram)}" placeholder="@tunegocio" autocapitalize="off"></label>
              <label class="fld"><span>Moneda</span><input id="m-currency" data-k="currency" value="${e(menu.currency)}" maxlength="4"></label>
            </div>
            <div id="tagline-tr"></div>
          </section>
          <section class="box">
            <h2>Apariencia</h2>
            <p class="lbl">Estilo</p>
            <div class="opts">${['oscuro', 'claro'].map(t => `<button type="button" data-theme-opt="${t}" aria-pressed="${menu.theme === t}">${t === 'oscuro' ? 'Oscuro' : 'Claro'}</button>`).join('')}</div>
            <p class="lbl">Color de acento</p>
            <div class="opts accents">${ACCENTS.map(c => `<button type="button" class="acc" data-accent="${c}" aria-pressed="${menu.accent === c}" aria-label="Acento ${c}" style="--a:${c}"><span></span></button>`).join('')}
              <label class="acc-pick" title="Otro color"><input type="color" id="m-accent" value="${e(safeColor(menu.accent))}"></label></div>
            <p class="lbl">Letra de los títulos</p>
            <div class="opts">${Object.keys(FONT_LABEL).map(f => `<button type="button" data-font-opt="${f}" aria-pressed="${menu.font === f}">${FONT_LABEL[f]}</button>`).join('')}</div>
            <p class="lbl">Fotos</p>
            <div class="look">
              <label class="cover-up" title="Subir foto de portada">${menu.cover ? `<img src="${e(menu.cover)}" alt="Portada">` : `${ICON.cam}<span>Foto de portada</span>`}
                <input type="file" accept="image/*" id="m-cover" hidden></label>
              <label class="logo-up" title="Subir logo">${menu.logo ? `<img src="${e(menu.logo)}" alt="Logo">` : `${ICON.cam}<span>Logo</span>`}
                <input type="file" accept="image/*" id="m-logo" hidden></label>
            </div>
            <button class="btn ghost small" type="button" id="m-cover-del" ${menu.cover ? '' : 'hidden'}>Quitar portada</button>
            <p class="hint">La portada va arriba de todo, a lo ancho: una foto del local o del plato estrella. Sin portada, la cabecera usa el color de acento.</p>
          </section>
          <section class="box">
            <h2>Locales</h2>
            <div id="locs"></div>
            <button class="btn add" id="loc-add" type="button">+ Agregar local</button>
            <p class="hint">Cada local sale con su botón "Cómo llegar" a Google Maps.</p>
          </section>
          <section class="box">
            <h2>Horario</h2>
            <p class="hint">Escribe las franjas de cada día, por ejemplo <b>12-15, 19-23:30</b>. Vacío es cerrado. Con esto la carta dice sola si está abierto ahora.</p>
            <div class="sched">${WEEK.map(([d, label]) => `
              <div class="sched-row"><span>${label}</span><input class="sched-day" data-d="${d}" value="${e(menu.schedule[d])}" placeholder="Cerrado" aria-label="Horario del ${label.toLowerCase()}"><span class="sched-msg">${schedError(menu.schedule[d])}</span></div>`).join('')}
            </div>
            <button class="btn" id="sched-copy" type="button">Copiar el lunes a todos los días</button>
            <label class="fld sched-text"><span>O como texto, si no completas los días</span><input id="m-hours" data-k="hours" value="${e(menu.hours)}" placeholder="Todos los días de 12 a 23"></label>
          </section>
          <section class="box" id="langs-box">
            <h2>Idiomas</h2>
            <p class="hint">La carta siempre está en español. Suma portugués e inglés para los turistas: lo que no traduzcas se muestra en español.</p>
            <div class="langs-row">${['pt', 'en'].map(l => `<label class="tgl"><input type="checkbox" id="lang-${l}" ${menu.langs.includes(l) ? 'checked' : ''}> ${LANG_LABEL[l]}</label>`).join('')}</div>
            ${hasTranslator() ? '<button class="btn" id="m-translate" type="button">Traducir lo que falta</button>'
              : '<p class="hint">Para traducir solo, abre MenuRadar en Chrome de computadora (versión 138 o más nueva). Si no, escribe las traducciones en cada plato.</p>'}
            <p class="msg small" id="translate-msg"></p>
          </section>
          <section class="box">
            <h2>Categorías y platos</h2>
            <div id="m-cats"></div>
            <button class="btn add" id="add-cat" type="button">+ Agregar categoría</button>
          </section>
        </div>
        <aside class="m-side">
          <div class="opts prev-langs" id="prev-langs"></div>
          <div class="phone"><iframe id="m-preview" title="Vista previa del menú" sandbox="allow-popups allow-same-origin"></iframe></div>
          <section class="box publish">
            <h2>Publicar</h2>
            <p class="hint">La carta queda en internet, en tu GitHub, con su código QR para las mesas. Cada cambio se vuelve a publicar con el mismo enlace.</p>
            <div class="row" style="margin-top:10px"><button class="btn primary" id="m-publish" type="button">${menu.publishedAt ? 'Publicar cambios' : 'Publicar'}</button></div>
            <p class="msg small" id="pub-msg"></p>
            <p class="pub-link" ${menu.publicUrl ? '' : 'hidden'}><a id="m-public-link" href="${e(menu.publicUrl)}" target="_blank" rel="noopener">${e(menu.publicUrl)}</a></p>
            <div class="qr-box" id="qr-box" hidden><div id="qr"></div>
              <div class="row"><button class="btn primary" id="qr-download" type="button">Descargar QR (PNG)</button><button class="btn" id="qr-copy" type="button">Copiar enlace</button></div></div>
            <details class="other-pub"><summary>Otras formas de publicar</summary>
              <ol class="steps">
                <li><b>Descarga la carta.</b> Es una sola página con todo adentro, fotos incluidas.
                  <div class="row"><button class="btn" id="m-download" type="button">Descargar carta (.html)</button><button class="btn" id="m-open" type="button">Ver en pantalla completa</button></div></li>
                <li><b>Súbela a internet</b>, por ejemplo en <a href="https://app.netlify.com/drop" target="_blank" rel="noopener">Netlify Drop</a>.</li>
                <li><b>Pega aquí el enlace público</b> para crear su código QR.
                  <label class="fld"><span>Enlace de la carta</span><input id="m-url" type="url" inputmode="url" placeholder="https://…" value="${e(menu.publicUrl)}"></label>
                  <p class="msg small" id="qr-msg"></p></li>
              </ol>
            </details>
          </section>
        </aside>
      </div>`;
    renderCats();
    renderLocs();
    renderTagline();
    renderPrevLangs();
    refreshPreview();
    if (menu.publicUrl) renderQr();
    el.scrollTop = 0;
  }

  function safeColor(c) { return /^#[0-9a-f]{6}$/i.test(c || '') ? c : '#e9b63b'; }
  function hasTranslator() { return 'Translator' in self; }
  function schedError(v) { return MR.parseDay(v) === null ? 'No entiendo este horario. Escríbelo así: 12-15, 19-23' : ''; }
  function trVal(ent, l, f) { return (ent.i18n && ent.i18n[l] && ent.i18n[l][f]) || ''; }
  function setTr(ent, l, f, v) { ent.i18n = ent.i18n || {}; (ent.i18n[l] = ent.i18n[l] || {})[f] = v; }

  /* Traducciones de un texto: un <details> por categoría, plato o frase, con una fila por idioma activo. */
  function trBlock(ent, key, fields) {
    if (!menu.langs.length) return '';
    const open = trOpen.has(key) ? ' open' : '';
    return `<details class="tr" data-tr="${e(key)}"${open}><summary>Traducción · ${menu.langs.map(l => l.toUpperCase()).join(' · ')}</summary>${menu.langs.map(l => `
      <div class="tr-row"><span class="tr-l">${l.toUpperCase()}</span>${fields.map(f => `<input class="t-${f}" data-l="${l}" value="${e(trVal(ent, l, f))}" placeholder="${e(ent[f] || (f === 'desc' ? 'Descripción' : ''))}" aria-label="${f === 'desc' ? 'Descripción' : f === 'tagline' ? 'Frase' : 'Nombre'} en ${LANG_LABEL[l].toLowerCase()}">`).join('')}</div>`).join('')}</details>`;
  }
  const trOpen = new Set();
  function rememberOpen() { for (const d of el.querySelectorAll('details.tr')) { if (d.open) trOpen.add(d.dataset.tr); else trOpen.delete(d.dataset.tr); } }

  function renderTagline() { rememberOpen(); el.querySelector('#tagline-tr').innerHTML = trBlock(menu, 'tagline', ['tagline']); }

  function renderPrevLangs() {
    const box = el.querySelector('#prev-langs');
    if (!menu.langs.includes(prevLang)) prevLang = 'es';
    box.hidden = !menu.langs.length;
    box.innerHTML = ['es'].concat(menu.langs).map(l => `<button type="button" data-prev-lang="${l}" aria-pressed="${l === prevLang}">${LANG_LABEL[l]}</button>`).join('');
  }

  function renderLocs() {
    el.querySelector('#locs').innerHTML = menu.locations.map(l => `
      <div class="loc" data-loc="${e(l.id)}">
        <label class="thumb" title="Foto del local">${l.photo ? `<img src="${e(l.photo)}" alt="">` : ICON.cam}<input type="file" accept="image/*" class="l-photo" hidden></label>
        <div class="l-fields">
          <input class="l-name" value="${e(l.name)}" placeholder="Nombre (ej.: Punta del Este)" aria-label="Nombre del local">
          <input class="l-address" value="${e(l.address)}" placeholder="Dirección" aria-label="Dirección del local">
        </div>
        <button type="button" class="ib l-del" aria-label="Eliminar local">${ICON.del}</button>
      </div>`).join('') || '<p class="hint">Agrega el local con su dirección, o varios si tiene sucursales.</p>';
  }
  function locOf(node) { const n = node.closest('.loc'); return n && menu.locations.find(l => l.id === n.dataset.loc); }

  function pressOnly(sel, attr, val) { for (const b of el.querySelectorAll(sel)) b.setAttribute('aria-pressed', String(b.getAttribute(attr) === val)); }

  /* Algunos navegadores tienen el traductor pero nunca contestan: no dejar el botón colgado. */
  function withTimeout(p, ms) {
    return Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('sin respuesta')), ms))]);
  }

  async function translateAll() {
    const msg = el.querySelector('#translate-msg'), btn = el.querySelector('#m-translate');
    if (!menu.langs.length) { msg.textContent = 'Primero marca portugués o inglés.'; return; }
    btn.disabled = true;
    msg.textContent = 'Traduciendo…';
    try {
      const tr = {};
      for (const l of menu.langs) {
        const a = await withTimeout(self.Translator.availability({ sourceLanguage: 'es', targetLanguage: l }), self.MR_TRANSLATE_TIMEOUT || 20000);
        if (a === 'unavailable') { msg.textContent = 'Tu navegador no puede traducir a ese idioma; escribe la traducción a mano'; return; }
        if (a !== 'available') msg.textContent = 'Descargando el traductor, puede tardar un minuto…';
        tr[l] = await self.Translator.create({ sourceLanguage: 'es', targetLanguage: l });
      }
      const n = await MR.translateMissing(menu, menu.langs, (text, l) => tr[l].translate(text));
      renderTagline(); renderCats(); save(true);
      msg.textContent = n ? `Listo: traduje ${n} ${n === 1 ? 'texto' : 'textos'}. Revísalos antes de publicar.` : 'No había textos sin traducir.';
    } catch (err) {
      msg.textContent = 'No se pudo traducir ahora. Prueba de nuevo o escribe la traducción a mano.';
    } finally { btn.disabled = false; }
  }

  function renderCats() {
    rememberOpen();
    const box = el.querySelector('#m-cats');
    box.innerHTML = menu.categories.map((c, ci) => `
      <div class="cat" data-c="${e(c.id)}">
        <div class="cat-head">
          <input class="c-name" value="${e(c.name)}" aria-label="Nombre de la categoría" placeholder="Nombre de la categoría">
          <button type="button" class="ib c-up" aria-label="Subir categoría" ${ci === 0 ? 'disabled' : ''}>${ICON.up}</button>
          <button type="button" class="ib c-down" aria-label="Bajar categoría" ${ci === menu.categories.length - 1 ? 'disabled' : ''}>${ICON.down}</button>
          <button type="button" class="ib c-del" aria-label="Eliminar categoría">${ICON.del}</button>
        </div>
        ${trBlock(c, 'c:' + c.id, ['name'])}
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
            <div class="i-tags">${MR.TAGS.map(g => `<button type="button" class="i-tag" data-tag="${g}" aria-pressed="${(it.tags || []).includes(g)}">${TAG_LABEL[g]}</button>`).join('')}</div>
            ${trBlock(it, 'i:' + it.id, ['name', 'desc'])}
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
    f.srcdoc = MR.renderMenuHtml(menu, { agency: app.settings.agency, countryCode: app.settings.countryCode, lang: prevLang, preview: true });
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
      /* Releer todos los menús (con sus fotos) solo si cambió el enlace de su prospecto. */
      if (m.prospectId && (app.menuLinks.get(m.prospectId) || '') !== (m.publicUrl || '')) await app.refreshMenuLinks();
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
    if (t.id === 'm-accent') { menu.accent = t.value; pressOnly('[data-accent]', 'data-accent', t.value); return save(); }
    if (t.matches('.sched-day')) {
      menu.schedule[Number(t.dataset.d)] = t.value;
      t.parentNode.querySelector('.sched-msg').textContent = schedError(t.value);
      return save();
    }
    if (t.matches('.t-tagline')) { setTr(menu, t.dataset.l, 'tagline', t.value); return save(); }
    const loc = locOf(t);
    if (loc && t.matches('.l-name')) { loc.name = t.value; return save(); }
    if (loc && t.matches('.l-address')) { loc.address = t.value; return save(); }
    const { cat, item } = locate(t);
    if (t.matches('.t-name') && (item || cat)) setTr(item || cat, t.dataset.l, 'name', t.value);
    else if (t.matches('.t-desc') && item) setTr(item, t.dataset.l, 'desc', t.value);
    else if (t.matches('.c-name') && cat) cat.name = t.value;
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
    if (t.matches('#lang-pt, #lang-en')) {
      menu.langs = ['pt', 'en'].filter(l => el.querySelector('#lang-' + l).checked);
      renderTagline(); renderCats(); renderPrevLangs();
      return save(true);
    }
    if (t.matches('.i-photo, .l-photo, #m-logo, #m-cover') && t.files && t.files[0]) {
      const show = (box, src, alt) => { box.querySelectorAll('img, svg, span').forEach(n => n.remove()); box.prepend(Object.assign(new Image(), { src, alt })); };
      try {
        if (t.id === 'm-logo') {
          menu.logo = await MR.compressImage(t.files[0], 500, .85);
          show(t.closest('label'), menu.logo, 'Logo');
        } else if (t.id === 'm-cover') {
          menu.cover = await MR.compressImage(t.files[0], 1400, .8);
          show(t.closest('label'), menu.cover, 'Portada');
          el.querySelector('#m-cover-del').hidden = false;
        } else if (t.matches('.l-photo')) {
          const loc = locOf(t);
          loc.photo = await MR.compressImage(t.files[0], 500);
          show(t.closest('.thumb'), loc.photo, '');
        } else {
          const { item } = locate(t);
          item.photo = await MR.compressImage(t.files[0], 600);
          show(t.closest('.thumb'), item.photo, '');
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
      await app.refreshMenuLinks();
      menu = null;
      app.toast('Menú eliminado');
      return renderList();
    }
    const opt = t.closest('[data-theme-opt], [data-accent], [data-font-opt], [data-prev-lang]');
    if (opt) {
      if (opt.dataset.themeOpt) { menu.theme = opt.dataset.themeOpt; pressOnly('[data-theme-opt]', 'data-theme-opt', menu.theme); }
      else if (opt.dataset.accent) { menu.accent = opt.dataset.accent; el.querySelector('#m-accent').value = menu.accent; pressOnly('[data-accent]', 'data-accent', menu.accent); }
      else if (opt.dataset.fontOpt) { menu.font = opt.dataset.fontOpt; pressOnly('[data-font-opt]', 'data-font-opt', menu.font); }
      else { prevLang = opt.dataset.prevLang; pressOnly('[data-prev-lang]', 'data-prev-lang', prevLang); return refreshPreview(); }
      return save(true);
    }
    if (t.closest('#m-cover-del')) {
      menu.cover = '';
      const lab = el.querySelector('.cover-up');
      lab.querySelectorAll('img').forEach(n => n.remove());
      lab.insertAdjacentHTML('afterbegin', `${ICON.cam}<span>Foto de portada</span>`);
      el.querySelector('#m-cover-del').hidden = true;
      return save(true);
    }
    if (t.closest('#loc-add')) {
      menu.locations.push(MR.newLocation());
      renderLocs(); save(true);
      const ns = el.querySelectorAll('.l-name'); ns[ns.length - 1].focus();
      return;
    }
    const loc = locOf(t);
    if (loc && t.closest('.l-del')) { menu.locations.splice(menu.locations.indexOf(loc), 1); renderLocs(); return save(true); }
    if (t.closest('#sched-copy')) {
      const v = menu.schedule[1] || '';
      for (let d = 0; d < 7; d++) menu.schedule[d] = v;
      for (const i of el.querySelectorAll('.sched-day')) { i.value = v; i.parentNode.querySelector('.sched-msg').textContent = schedError(v); }
      return save(true);
    }
    if (t.closest('#m-translate')) return translateAll();
    const tag = t.closest('.i-tag');
    if (tag) {
      const { item } = locate(tag);
      if (!item) return;
      const g = tag.dataset.tag, i = item.tags.indexOf(g);
      if (i >= 0) item.tags.splice(i, 1); else item.tags.push(g);
      tag.setAttribute('aria-pressed', String(i < 0));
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
    if (t.closest('#m-publish')) return publish();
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

  /* ---------- Publicar ---------- */
  let publishing = false;
  async function publish() {
    const gh = app.settings.github || {};
    if (!String(gh.token || '').trim() || !String(gh.repo || '').trim()) {
      await flushSave();
      app.go('ajustes');
      app.toast(MR.PUBLISH_ERRORS.config);
      return;
    }
    const m = menu, btn = el.querySelector('#m-publish'), msg = el.querySelector('#pub-msg');
    if (publishing) return;
    publishing = true;
    btn.disabled = true;
    btn.textContent = 'Publicando…';
    msg.textContent = '';
    try {
      await flushSave();
      const taken = new Set((await app.store.all('menus')).filter(x => x.id !== m.id && x.slug).map(x => x.slug));
      const r = await MR.publishMenu(m, { token: gh.token, repo: gh.repo, agency: app.settings.agency, countryCode: app.settings.countryCode, takenSlugs: taken });
      Object.assign(m, { slug: r.slug, publicUrl: r.url, publishedAt: Date.now(), updatedAt: Date.now() });
      await app.store.put('menus', m);
      await app.refreshMenuLinks();
      app.toast('Publicado. Puede tardar un minuto en verse.');
      if (m === menu && btn.isConnected) showLink();
    } catch (err) {
      if (btn.isConnected) msg.textContent = err.message;
      else app.toast(err.message);
    } finally {
      publishing = false;
      if (btn.isConnected) { btn.disabled = false; btn.textContent = m.publishedAt ? 'Publicar cambios' : 'Publicar'; }
    }
  }

  function showLink() {
    const a = el.querySelector('#m-public-link');
    a.href = menu.publicUrl; a.textContent = menu.publicUrl;
    a.parentNode.hidden = !menu.publicUrl;
    el.querySelector('#m-url').value = menu.publicUrl;
    if (menu.publicUrl) renderQr(); else el.querySelector('#qr-box').hidden = true;
  }

  /* ---------- QR ---------- */
  function setUrl(raw) {
    const v = String(raw || '').trim();
    const msg = el.querySelector('#qr-msg');
    msg.textContent = '';
    if (!v) { menu.publicUrl = ''; showLink(); return save(true); }
    if (!/^https?:\/\/[^\s.]+\.[^\s]+$/i.test(v)) {
      msg.textContent = 'El enlace debe empezar con https:// (cópialo completo desde el navegador).';
      el.querySelector('#qr-box').hidden = true;
      return;
    }
    menu.publicUrl = v;
    showLink();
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
