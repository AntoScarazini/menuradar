/* Vista Prospección: mapa oscuro, búsqueda de negocios y tarjeta del negocio. */
(function () {
  const MR = window.MR;
  const e = MR.escapeHtml;
  const $ = s => document.querySelector(s);
  const LAST = 'mr.last';
  const CHAINS = 'mr.hideChains';
  const MAX_SPAN = 2.5; /* grados: más grande que esto es un estado o país */

  const S = {
    place: null, cats: MR.CATEGORIES.map(c => c.id), scope: 'localidad', radius: 1000, center: null,
    results: [], label: '', selected: null, saved: new Set(), markers: new Map()
  };
  let app, map, pins, circle, centerMk;

  const LEVEL = { alto: 'Potencial alto', medio: 'Potencial medio', bajo: 'Potencial bajo' };

  function init(a) {
    app = a;
    Object.assign(S, pick(app.ls.get(LAST, {}), ['place', 'cats', 'scope', 'radius', 'center', 'results', 'label']));
    if (!Array.isArray(S.cats) || !S.cats.length) S.cats = MR.CATEGORIES.map(c => c.id);

    map = L.map('map', { zoomControl: false, attributionControl: true, worldCopyJump: true })
      .setView([-12, -62], 4);
    map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
    L.control.zoom({ position: 'bottomleft' }).addTo(map);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, className: 'mr-tiles',
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(map);
    pins = L.markerClusterGroup({
      showCoverageOnHover: false, maxClusterRadius: 40, spiderfyOnMaxZoom: true,
      iconCreateFunction: c => L.divIcon({ className: 'mr-cluster', html: `<i>${c.getChildCount()}</i>`, iconSize: [38, 38] })
    }).addTo(map);
    view._map = map; view._pins = pins; /* para las pruebas */
    const hc = $('#hide-chains');
    hc.checked = app.ls.get(CHAINS, '1') !== '0';
    hc.addEventListener('change', () => { app.ls.set(CHAINS, hc.checked ? '1' : '0'); S.selected = null; if (S.results.length) render(false); });
    map.on('click', ev => { if (S.scope === 'radio') { S.center = [ev.latlng.lat, ev.latlng.lng]; drawRadius(); } });

    $('#cats').innerHTML = MR.CATEGORIES.map(c =>
      `<button type="button" data-cat="${c.id}" aria-pressed="${S.cats.includes(c.id)}">${e(c.label)}</button>`).join('');
    $('#cats').addEventListener('click', ev => {
      const b = ev.target.closest('[data-cat]'); if (!b) return;
      const on = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', on);
      S.cats = [...document.querySelectorAll('#cats [aria-pressed=true]')].map(x => x.dataset.cat);
      remember();
    });

    $('#scope').addEventListener('click', ev => { const b = ev.target.closest('[data-scope]'); if (b) setScope(b.dataset.scope); });
    $('#radii').addEventListener('click', ev => {
      const b = ev.target.closest('[data-r]'); if (!b) return;
      S.radius = Number(b.dataset.r); setScope('radio');
    });
    $('#place-form').addEventListener('submit', ev => { ev.preventDefault(); findPlace(); });
    $('#place-picked').addEventListener('click', () => { $('#place-q').focus(); if (innerWidth <= 860) $('#place-q').scrollIntoView({ block: 'center' }); });
    $('#map-go').addEventListener('click', runSearch);
    $('#result-list').addEventListener('click', ev => { const li = ev.target.closest('li[data-id]'); if (li) select(li.dataset.id, true); });
    $('#biz-card').addEventListener('click', onCardClick);

    showPlace();
    setScope(S.scope, true);
    app.store.all('prospects').then(list => {
      S.saved = new Set(list.map(p => p.id));
      if (S.results.length) render(false);
    });
  }

  function pick(o, keys) { const r = {}; for (const k of keys) if (o && o[k] != null) r[k] = o[k]; return r; }
  function remember() {
    app.ls.set(LAST, pick(S, ['place', 'cats', 'scope', 'radius', 'center', 'results', 'label']));
  }

  /* Lugar */
  async function findPlace() {
    const q = $('#place-q').value;
    const box = $('#place-opts');
    $('#place-msg').textContent = '';
    if (!q.trim()) return;
    $('#place-go').disabled = true;
    try {
      const list = await MR.geocode(q);
      if (!list.length) { box.hidden = true; $('#place-msg').textContent = 'No encontramos ese lugar. Prueba con "barrio, ciudad".'; return; }
      box.innerHTML = list.map((p, i) => {
        const [first, ...rest] = String(p.label).split(',');
        return `<li><button type="button" class="place-opt" data-i="${i}">${e(first)}<small>${e(rest.join(',').trim())}</small></button></li>`;
      }).join('');
      box.hidden = false;
      box.onclick = ev => { const b = ev.target.closest('.place-opt'); if (b) choosePlace(list[Number(b.dataset.i)]); };
    } catch (err) {
      $('#place-msg').textContent = err.message;
    } finally { $('#place-go').disabled = false; }
  }

  function choosePlace(p) {
    S.place = p;
    S.center = [p.lat, p.lon];
    $('#place-opts').hidden = true;
    $('#place-q').value = '';
    const [s, n, w, ea] = p.bbox;
    if (p.bbox.length === 4) map.fitBounds([[s, w], [n, ea]], { padding: [30, 30] }); else map.setView([p.lat, p.lon], 14);
    showPlace();
    setScope(S.scope, true);
    remember();
  }

  function showPlace() {
    const b = $('#place-picked');
    b.classList.toggle('set', !!S.place);
    b.textContent = S.place ? S.place.label : 'Busca una ciudad o barrio en el mapa';
  }

  /* Alcance */
  function setScope(scope, silent) {
    S.scope = scope;
    for (const b of document.querySelectorAll('#scope [data-scope]')) b.setAttribute('aria-checked', b.dataset.scope === scope);
    for (const b of document.querySelectorAll('#radii [data-r]')) b.classList.toggle('on', Number(b.dataset.r) === S.radius);
    $('#radii').hidden = scope !== 'radio';
    $('#scope-hint').textContent = {
      localidad: S.place ? `Busca en todo ${S.place.name}.` : 'Primero elige un lugar; sin lugar se busca en lo que ves en el mapa.',
      vista: 'Busca solo en la parte del mapa que ves ahora.',
      radio: 'Toca el mapa para mover el centro del círculo.'
    }[scope];
    if (scope === 'radio' && !S.center) { const c = map.getCenter(); S.center = [c.lat, c.lng]; }
    drawRadius();
    if (!silent) remember();
  }

  function drawRadius() {
    if (circle) { circle.remove(); circle = null; }
    if (centerMk) { centerMk.remove(); centerMk = null; }
    if (S.scope !== 'radio' || !S.center) return;
    circle = L.circle(S.center, { radius: S.radius, color: '#ff2d3d', weight: 2, fillColor: '#ff2d3d', fillOpacity: .07, dashArray: '6 6', interactive: false }).addTo(map);
    centerMk = L.marker(S.center, { draggable: true, icon: L.divIcon({ className: 'mr-center', iconSize: [18, 18] }) }).addTo(map);
    centerMk.on('dragend', () => { const c = centerMk.getLatLng(); S.center = [c.lat, c.lng]; drawRadius(); remember(); });
  }

  function areaFor() {
    if (S.scope === 'radio') {
      const [lat, lon] = S.center, dLat = S.radius / 111320, dLon = S.radius / (111320 * Math.cos(lat * Math.PI / 180));
      return { area: { kind: 'around', lat, lon, radius: S.radius },
        bounds: { s: lat - dLat, w: lon - dLon, n: lat + dLat, e: lon + dLon },
        label: `Radio de ${S.radius >= 1000 ? S.radius / 1000 + ' km' : S.radius + ' m'}` };
    }
    if (S.scope === 'localidad' && S.place) {
      const [s, n, w, ea] = S.place.bbox;
      if (n - s > MAX_SPAN || ea - w > MAX_SPAN) throw new Error('Esa zona es muy grande (estado o país). Elige una ciudad o un barrio.');
      const bounds = { s, w, n, e: ea };
      if (S.place.osmType === 'relation') return { area: { kind: 'area', osmId: S.place.osmId }, bounds, label: S.place.name };
      return { area: Object.assign({ kind: 'bbox' }, bounds), bounds, label: S.place.name };
    }
    const b = map.getBounds();
    if (b.getNorth() - b.getSouth() > MAX_SPAN || b.getEast() - b.getWest() > MAX_SPAN) {
      throw new Error('La zona visible es muy grande. Busca una ciudad o acércate en el mapa.');
    }
    const bounds = { s: b.getSouth(), w: b.getWest(), n: b.getNorth(), e: b.getEast() };
    return { area: Object.assign({ kind: 'bbox' }, bounds), bounds, label: 'Zona visible' };
  }

  /* Búsqueda */
  async function runSearch() {
    const msg = $('#search-msg');
    msg.textContent = '';
    if (!S.cats.length) { msg.textContent = 'Elige al menos un tipo de negocio.'; return; }
    let target;
    try { target = areaFor(); } catch (err) { msg.textContent = err.message; return; }
    const btn = $('#map-go');
    btn.disabled = true;
    btn.querySelector('span').textContent = 'Buscando negocios…';
    try {
      const search = MR.searchBusinesses || MR.fetchBusinesses;
      const { items, truncated, note } = await search(S.cats, target.area, { settings: app.settings, bounds: target.bounds });
      S.results = items.map(b => Object.assign(b, { city: b.city || (S.place && S.place.name) || '' }, MR.scoreBusiness(b)))
        .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
      S.label = target.label;
      S.selected = null;
      remember();
      render(true);
      if (!items.length) msg.textContent = 'No encontramos negocios de esos tipos en esta zona. Prueba con más tipos o una zona más grande.';
      else if (truncated) msg.textContent = `Mostrando los primeros ${items.length}. Acota la zona para ver todos.`;
      else if (note) msg.textContent = note;
      if (items.length && innerWidth <= 860) $('.mapwrap').scrollIntoView({ behavior: 'smooth' });
    } catch (err) {
      msg.textContent = err.message;
    } finally {
      btn.disabled = false;
      btn.querySelector('span').textContent = 'Mapear oportunidades';
    }
  }

  /* Lo que se ve: sin cadenas, salvo que se pidan. */
  function visible() {
    return $('#hide-chains').checked ? S.results.filter(b => !b.chain) : S.results;
  }

  function render(fit) {
    pins.clearLayers();
    S.markers.clear();
    const list = visible();
    const hidden = S.results.length - list.length;
    const n = list.length;
    list.forEach((b, i) => {
      const cls = `mr-pin lvl-${b.level}${S.saved.has(b.id) ? ' saved' : ''}${fit ? ' new' : ''}`;
      const m = L.marker([b.lat, b.lon], {
        icon: L.divIcon({ className: cls, html: `<i><span>${i + 1}</span></i>`, iconSize: [30, 30], iconAnchor: [15, 30] }),
        zIndexOffset: (n - i) * 10, title: b.name, keyboard: true
      }).on('click', () => select(b.id, false))
        .on('add', () => { const el = m.getElement(); if (el) el.classList.toggle('sel', S.selected === b.id); });
      m.addTo(pins);
      S.markers.set(b.id, m);
    });
    if (fit && n) map.fitBounds(L.latLngBounds(list.map(b => [b.lat, b.lon])), { padding: [70, 70], maxZoom: 16 });
    else if (!fit && n && !app._restored) { app._restored = true; map.fitBounds(L.latLngBounds(list.map(b => [b.lat, b.lon])), { padding: [70, 70], maxZoom: 16 }); }

    const noWeb = list.filter(b => !b.hasWebsite).length;
    const high = list.filter(b => b.level === 'alto').length;
    $('#results').hidden = !S.results.length;
    $('#result-sum').innerHTML = `<b>${n} negocios</b> · ${noWeb} sin web registrada · ${high} con potencial alto`
      + (hidden ? ` · ${hidden} ${hidden === 1 ? 'cadena oculta' : 'cadenas ocultas'}` : '');
    $('#result-list').innerHTML = list.map((b, i) => `
      <li data-id="${e(b.id)}"><span class="rk${S.saved.has(b.id) ? ' saved' : ''}">${i + 1}</span>
      <span><span class="rn">${e(b.name)}</span><span class="rm">${e(MR.categoryById(b.cat).one)}${b.address ? ' · ' + e(b.address) : ''}</span></span>
      <span class="pill ${b.level}">${b.score}</span></li>`).join('');

    $('#cover').hidden = !n;
    $('#gauge').hidden = !n;
    $('#cover-title').textContent = S.label || '';
    $('#cover-sub').textContent = n ? `${n} negocios · ${noWeb} sin web registrada` : '';
    const pct = n ? Math.round(high / n * 100) : 0;
    $('#gauge-val').textContent = pct + '%';
    $('#gauge-arc').style.strokeDasharray = `${pct} 100`;
    $('#biz-card').hidden = true;
  }

  function select(id, fly) {
    const b = S.results.find(x => x.id === id);
    if (!b) return;
    S.selected = id;
    for (const [mid, m] of S.markers) { const el = m.getElement(); if (el) el.classList.toggle('sel', mid === id); }
    /* El pin puede estar dentro de un grupo: abrirlo hasta que se vea. */
    const mk = S.markers.get(id);
    const reveal = () => { if (mk && S.selected === id) pins.zoomToShowLayer(mk, () => { const el = mk.getElement(); if (el) el.classList.add('sel'); }); };
    for (const li of document.querySelectorAll('#result-list li')) li.classList.toggle('sel', li.dataset.id === id);
    if (fly) { map.flyTo([b.lat, b.lon], Math.max(map.getZoom(), 16), { duration: .6 }); setTimeout(reveal, 700); } else reveal();
    showCard(b);
    if (fly && innerWidth <= 860) $('.mapwrap').scrollIntoView({ behavior: 'smooth' });
  }

  function showCard(b) {
    const saved = S.saved.has(b.id);
    const phone = MR.normalizePhone(b.phone, app.settings.countryCode);
    const wa = phone ? MR.waLink(phone, MR.pitchText(b, app.settings, { menuUrl: app.menuLinks.get(b.id) })) : '';
    const card = $('#biz-card');
    card.innerHTML = `
      <div class="bc-top"><span class="bc-cat">${e(MR.categoryById(b.cat).one)}${b.cuisine ? ' · ' + e(b.cuisine) : ''}</span>
        <button class="bc-x" type="button" data-act="close" aria-label="Cerrar"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
      <h3>${e(b.name)}</h3>
      <p class="bc-addr">${e(b.address || 'Dirección no publicada')}</p>
      <div class="chips">
        <span class="chip ${b.level}">${b.score} · ${LEVEL[b.level]}</span>
        <span class="chip${b.hasWebsite ? '' : ' red'}">${MR.webLabel(b)}</span>
        ${b.rating != null ? `<span class="chip">★ ${e(b.rating)}${b.reviews ? ` (${e(b.reviews)})` : ''}</span>` : ''}
      </div>
      <ul class="bc-why">${b.reasons.map(r => `<li>${e(r)}</li>`).join('')}</ul>
      <p class="bc-contact">${b.phone ? `Teléfono: <b>${e(b.phone)}</b>` : 'Sin teléfono publicado'}${b.social ? ` · Redes: <b>${e(b.social)}</b>` : ''}${b.website ? ` · <a href="${e(safeUrl(b.website))}" target="_blank" rel="noopener">Ver web</a>` : ''}</p>
      <div class="bc-actions">
        <button class="btn primary" id="biz-save" type="button" data-act="${saved ? 'open' : 'save'}">${saved ? 'Ver en prospectos' : 'Guardar prospecto'}</button>
        ${wa ? `<a class="btn wa" href="${e(wa)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}
        <a class="btn ghost" href="https://www.google.com/maps/search/?api=1&query=${b.lat},${b.lon}" target="_blank" rel="noopener">Cómo llegar</a>
      </div>`;
    card.hidden = false;
  }

  function safeUrl(u) {
    const s = String(u || '').trim();
    return /^https?:\/\//i.test(s) ? s : 'https://' + s.replace(/^[a-z]+:/i, '');
  }

  async function onCardClick(ev) {
    const act = ev.target.closest('[data-act]');
    if (!act) return;
    if (act.dataset.act === 'close') { $('#biz-card').hidden = true; return; }
    if (act.dataset.act === 'open') { app.go('prospectos'); return; }
    const b = S.results.find(x => x.id === S.selected);
    if (!b) return;
    const now = Date.now();
    const p = Object.assign({}, b, { status: 'nuevo', notes: '', savedAt: now, updatedAt: now, menuId: null });
    try {
      await app.store.put('prospects', p);
      S.saved.add(b.id);
      const m = S.markers.get(b.id); if (m && m.getElement()) m.getElement().classList.add('saved');
      const rk = document.querySelector(`#result-list li[data-id="${CSS.escape(b.id)}"] .rk`); if (rk) rk.classList.add('saved');
      showCard(b);
      app.toast('Guardado en prospectos');
    } catch (err) { app.toast('No se pudo guardar: ' + err.message); }
  }

  async function show(params) {
    setTimeout(() => map.invalidateSize(), 0);
    if (!app) return;
    const list = await app.store.all('prospects');
    const before = S.saved.size;
    S.saved = new Set(list.map(p => p.id));
    if (before !== S.saved.size && S.results.length) render(false);
    if (params && params.focus) {
      const p = params.focus;
      if (!S.results.some(b => b.id === p.id)) {
        S.results.push(Object.assign({}, p, MR.scoreBusiness(p)));
        render(false);
      }
      setTimeout(() => select(p.id, true), 50);
    }
  }

  const view = (MR.views = MR.views || {}).prospeccion = { init, show };
})();
