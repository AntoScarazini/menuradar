/* Vista Prospectos: seguimiento por etapas hasta cerrar la venta. */
(function () {
  const MR = window.MR;
  const e = MR.escapeHtml;
  const STAGES = [
    { id: 'nuevo', label: 'Nuevo' }, { id: 'contactado', label: 'Contactado' },
    { id: 'interesado', label: 'Interesado' }, { id: 'cerrado', label: 'Cerrado' },
    { id: 'descartado', label: 'Descartado' }
  ];
  let app, el, list = [], filter = 'todos', query = '';

  function init(a, root) {
    app = a; el = root;
    el.innerHTML = `
      <header class="page-head">
        <div><p class="eyebrow">Seguimiento</p><h1>Prospectos</h1>
        <p class="lead-sub">Los negocios que guardaste desde el mapa. Llévalos de etapa en etapa hasta cerrar la venta.</p></div>
        <div class="head-actions"><button class="btn" id="leads-csv" type="button">Exportar CSV</button></div>
      </header>
      <div class="funnel" id="funnel" role="tablist"></div>
      <div class="toolbar"><input type="search" id="leads-q" placeholder="Buscar por nombre o dirección" aria-label="Buscar prospecto"></div>
      <div class="cards" id="leads"></div>`;
    el.querySelector('#funnel').addEventListener('click', ev => {
      const b = ev.target.closest('[data-filter]'); if (b) { filter = b.dataset.filter; render(); }
    });
    el.querySelector('#leads-q').addEventListener('input', ev => { query = ev.target.value.toLowerCase(); renderCards(); });
    el.querySelector('#leads-csv').addEventListener('click', exportCsv);
    const box = el.querySelector('#leads');
    box.addEventListener('change', onChange);
    box.addEventListener('focusout', ev => { if (ev.target.matches('textarea.notes')) saveField(ev.target, 'notes', ev.target.value); });
    box.addEventListener('click', onClick);
  }

  async function show() {
    list = (await app.store.all('prospects')).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    render();
  }

  const byId = id => list.find(p => p.id === id);

  function render() {
    const counts = Object.fromEntries(STAGES.map(s => [s.id, list.filter(p => p.status === s.id).length]));
    el.querySelector('#funnel').innerHTML =
      `<button type="button" data-filter="todos" class="${filter === 'todos' ? 'on' : ''}"><b>${list.length}</b><span>Todos</span></button>` +
      STAGES.map(s => `<button type="button" data-filter="${s.id}" class="st-${s.id} ${filter === s.id ? 'on' : ''}"><b>${counts[s.id]}</b><span>${s.label}</span></button>`).join('');
    renderCards();
  }

  function renderCards() {
    const box = el.querySelector('#leads');
    if (!list.length) {
      box.innerHTML = `<div class="empty"><h2>Todavía no guardaste prospectos</h2><p>Ve al mapa, toca un pin rojo y pulsa <b>Guardar prospecto</b>.</p><a class="btn primary" href="#prospeccion">Ir al mapa</a></div>`;
      return;
    }
    const shown = list.filter(p => (filter === 'todos' || p.status === filter) &&
      (!query || (p.name + ' ' + (p.address || '')).toLowerCase().includes(query)));
    if (!shown.length) { box.innerHTML = '<div class="empty"><p>No hay prospectos en esta etapa.</p></div>'; return; }
    box.innerHTML = shown.map(card).join('');
  }

  function card(p) {
    const phone = MR.normalizePhone(p.phone, app.settings.countryCode);
    const wa = phone ? MR.waLink(phone, MR.pitchText(p, app.settings, { menuUrl: app.menuLinks.get(p.id) })) : '';
    const s = p.score != null ? p : Object.assign({}, p, MR.scoreBusiness(p));
    return `<article class="lead st-${e(p.status)}" data-id="${e(p.id)}">
      <div class="lead-top"><span class="bc-cat">${e(MR.categoryById(p.cat).one)}</span><span class="pill ${e(s.level)}">${e(s.score)}</span></div>
      <h3>${e(p.name)}</h3>
      <p class="lead-addr">${e(p.address || 'Dirección no publicada')}</p>
      <p class="lead-contact">${p.phone ? `Tel: <b>${e(p.phone)}</b>` : 'Sin teléfono'} · ${p.hasWebsite ? 'Tiene web' : `<span class="red">${MR.webLabel(p)}</span>`}</p>
      <label class="fld"><span>Etapa</span><select class="stage">${STAGES.map(x => `<option value="${x.id}"${x.id === p.status ? ' selected' : ''}>${x.label}</option>`).join('')}</select></label>
      <label class="fld"><span>Notas</span><textarea class="notes" rows="2" placeholder="Ej.: habló con la dueña, volver el viernes">${e(p.notes || '')}</textarea></label>
      <div class="lead-actions">
        ${wa ? `<a class="btn wa lead-wa" href="${e(wa)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}
        <button class="btn primary lead-menu" type="button">${p.menuId ? 'Abrir menú' : 'Menú de muestra'}</button>
        <button class="btn ghost lead-map" type="button">Ver en mapa</button>
        <button class="btn ghost danger lead-del" type="button" aria-label="Eliminar ${e(p.name)}">Eliminar</button>
      </div>
    </article>`;
  }

  async function saveField(node, key, value) {
    const id = node.closest('.lead').dataset.id;
    const p = byId(id);
    if (!p || p[key] === value) return;
    p[key] = value;
    p.updatedAt = Date.now();
    await app.store.put('prospects', p);
  }

  async function onChange(ev) {
    if (!ev.target.matches('select.stage')) return;
    await saveField(ev.target, 'status', ev.target.value);
    const art = ev.target.closest('.lead');
    art.className = `lead st-${ev.target.value}`;
    const label = STAGES.find(s => s.id === ev.target.value).label;
    app.toast(`Etapa: ${label}`);
    render();
  }

  async function onClick(ev) {
    const art = ev.target.closest('.lead');
    if (!art) return;
    const p = byId(art.dataset.id);
    if (ev.target.closest('.lead-wa') && p.status === 'nuevo') {
      p.status = 'contactado'; p.updatedAt = Date.now();
      await app.store.put('prospects', p);
      app.toast('Marcado como contactado');
      render();
    } else if (ev.target.closest('.lead-menu')) {
      let menu = p.menuId && await app.store.get('menus', p.menuId);
      if (!menu) {
        menu = MR.sampleMenuFor(p, app.settings);
        await app.store.put('menus', menu);
        p.menuId = menu.id; p.updatedAt = Date.now();
        await app.store.put('prospects', p);
        app.toast('Menú de muestra creado');
      }
      app.go('menus', { menuId: menu.id });
    } else if (ev.target.closest('.lead-map')) {
      app.go('prospeccion', { focus: p });
    } else if (ev.target.closest('.lead-del')) {
      if (!(await app.confirm(`¿Eliminar a ${p.name} de tus prospectos?`, 'Eliminar'))) return;
      await app.store.del('prospects', p.id);
      list = list.filter(x => x.id !== p.id);
      render();
      app.toast('Prospecto eliminado');
    }
  }

  function exportCsv() {
    const label = id => (STAGES.find(s => s.id === id) || {}).label || id;
    const rows = list.map(p => [p.name, MR.categoryById(p.cat).one, label(p.status), p.score, p.phone, p.website,
      p.address, p.notes, new Date(p.savedAt || Date.now()).toLocaleDateString('es')]);
    app.download('prospectos-menuradar.csv',
      MR.toCsv(['Nombre', 'Tipo', 'Etapa', 'Puntaje', 'Teléfono', 'Web', 'Dirección', 'Notas', 'Guardado'], rows),
      'text/csv;charset=utf-8');
  }

  (MR.views = MR.views || {}).prospectos = { init, show };
})();
