/* Vista Ajustes: tu marca, país, mensaje, Google opcional y respaldo. */
(function () {
  const MR = window.MR;
  const e = MR.escapeHtml;
  const COUNTRIES = [
    ['58', 'Venezuela'], ['57', 'Colombia'], ['52', 'México'], ['54', 'Argentina'], ['56', 'Chile'], ['51', 'Perú'],
    ['593', 'Ecuador'], ['591', 'Bolivia'], ['595', 'Paraguay'], ['598', 'Uruguay'], ['55', 'Brasil'], ['507', 'Panamá'],
    ['506', 'Costa Rica'], ['502', 'Guatemala'], ['503', 'El Salvador'], ['504', 'Honduras'], ['505', 'Nicaragua'],
    ['1', 'EE. UU., Puerto Rico, Rep. Dominicana'], ['34', 'España']
  ];
  let app, el, timer;

  function init(a, root) {
    app = a; el = root;
    el.addEventListener('input', ev => { if (ev.target.dataset.s) { queue(); if (ev.target.id === 's-pitch' || ev.target.id === 's-agency') preview(); } });
    el.addEventListener('change', onChange);
    el.addEventListener('focusout', ev => { if (ev.target.dataset.s) flush(); });
    el.addEventListener('click', onClick);
  }

  function show() { render(); }

  function render() {
    const s = app.settings;
    const known = COUNTRIES.some(c => c[0] === s.countryCode);
    el.innerHTML = `
      <header class="page-head"><div><p class="eyebrow">Configuración</p><h1>Ajustes</h1>
        <p class="lead-sub">Tu marca, tu país y el mensaje con el que te presentas. Todo se guarda en este navegador.</p></div></header>
      <div class="set-grid">
        <section class="box">
          <h2>Tu marca</h2>
          <label class="fld"><span>Nombre de tu agencia o marca</span><input id="s-agency" data-s="agency" value="${e(s.agency)}"></label>
          <p class="hint">Aparece al pie de cada menú ("Menú digital por …") y en tu mensaje de presentación.</p>
          <div class="f2" style="margin-top:12px">
            <label class="fld"><span>País (código para WhatsApp)</span><select id="s-country" data-s="countryCode">
              ${COUNTRIES.map(([c, n]) => `<option value="${c}"${c === s.countryCode ? ' selected' : ''}>${e(n)} (+${c})</option>`).join('')}
              ${known ? '' : `<option value="${e(s.countryCode)}" selected>+${e(s.countryCode)}</option>`}
            </select></label>
            <label class="fld"><span>Moneda para menús nuevos</span><input id="s-currency" data-s="currency" value="${e(s.currency)}" maxlength="4"></label>
          </div>
        </section>
        <section class="box">
          <h2>Mensaje de presentación</h2>
          <label class="fld"><span>Se envía por WhatsApp desde el mapa y los prospectos</span><textarea id="s-pitch" data-s="pitch" rows="5">${e(s.pitch)}</textarea></label>
          <p class="hint">Usa <b>{negocio}</b>, <b>{agencia}</b>, <b>{ciudad}</b> y <b>{menu}</b>: se reemplazan solos. <b>{menu}</b> es el enlace de su menú de muestra publicado; si no tiene, esa línea no se envía.</p>
          <p class="pitch-prev" id="s-pitch-preview"></p>
        </section>
        <section class="box">
          <h2>Google Maps (opcional)</h2>
          <p class="hint">Con una clave de Google encuentras más negocios, con teléfono, calificación y si tienen web. Necesitas una cuenta de Google Cloud con
          <b>Maps JavaScript API</b> y <b>Places API (New)</b> activadas. Google da un uso gratis al mes y luego cobra por búsqueda.
          <a href="https://developers.google.com/maps/documentation/javascript/get-api-key" target="_blank" rel="noopener">Cómo crear la clave</a>.</p>
          <label class="fld" style="margin-top:10px"><span>Clave de Google</span><input id="s-gkey" data-s="googleKey" type="password" autocomplete="off" value="${e(s.googleKey)}" placeholder="AIza…"></label>
          <label class="toggle"><input type="checkbox" id="s-google" ${s.useGoogle ? 'checked' : ''}> Buscar con Google en vez de OpenStreetMap</label>
          <p class="msg small" id="s-google-msg"></p>
          <p class="hint">Si cambias la clave, recarga la página.</p>
        </section>
        <section class="box">
          <h2>Respaldo</h2>
          <p class="hint">Tus prospectos y menús viven solo en este navegador. Descarga un respaldo de vez en cuando y úsalo para pasar todo a otro equipo.</p>
          <div class="row">
            <button class="btn primary" id="bk-download" type="button">Descargar respaldo</button>
            <label class="btn" for="bk-file">Restaurar respaldo</label>
            <input type="file" id="bk-file" accept="application/json,.json" hidden>
          </div>
        </section>
      </div>`;
    preview();
  }

  function preview() {
    const s = Object.assign({}, app.settings, { agency: val('#s-agency'), pitch: val('#s-pitch') });
    const p = el.querySelector('#s-pitch-preview');
    if (p) p.textContent = MR.pitchText({ name: 'Heladería La Esquina', city: 'tu ciudad' }, s, { menuUrl: 'https://tu-usuario.github.io/menus/heladeria-la-esquina/' });
  }
  const val = sel => { const n = el.querySelector(sel); return n ? n.value : ''; };

  function collect() {
    const patch = {};
    for (const n of el.querySelectorAll('[data-s]')) patch[n.dataset.s] = n.value.trim();
    if (!patch.agency) patch.agency = 'Mi agencia';
    return patch;
  }
  function queue() { clearTimeout(timer); timer = setTimeout(flush, 500); }
  async function flush() {
    clearTimeout(timer);
    const patch = collect();
    const changed = Object.keys(patch).some(k => patch[k] !== app.settings[k]);
    if (!changed) return;
    await app.saveSettings(patch);
    app.toast('Ajustes guardados');
  }

  async function onChange(ev) {
    const t = ev.target;
    if (t.id === 's-country') return flush();
    if (t.id === 's-google') {
      const msg = el.querySelector('#s-google-msg');
      msg.textContent = '';
      if (t.checked && !val('#s-gkey').trim()) {
        t.checked = false;
        msg.textContent = 'Primero pega tu clave de Google.';
        return;
      }
      await flush();
      await app.saveSettings({ useGoogle: t.checked });
      app.toast(t.checked ? 'Las búsquedas usarán Google' : 'Las búsquedas usarán OpenStreetMap');
      return;
    }
    if (t.id === 'bk-file' && t.files && t.files[0]) {
      const file = t.files[0];
      t.value = '';
      if (!(await app.confirm('Restaurar reemplaza todos tus prospectos, menús y ajustes actuales por los del respaldo. ¿Continuar?', 'Restaurar'))) return;
      try {
        const data = JSON.parse(await file.text());
        const token = (app.settings.github || {}).token || '';
        await app.store.importAll(data);
        app.settings = MR.migrateSettings(await app.store.get('settings', 'main'));
        if (token && !app.settings.github.token) await app.saveSettings({ github: Object.assign({}, app.settings.github, { token }) });
        render();
        app.toast('Respaldo restaurado');
      } catch (err) {
        app.toast(err instanceof SyntaxError ? 'Ese archivo no es un respaldo válido de MenuRadar.' : err.message);
      }
    }
  }

  async function onClick(ev) {
    if (!ev.target.closest('#bk-download')) return;
    await flush();
    const data = MR.stripSecrets(await app.store.exportAll());
    const d = new Date();
    const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    app.download(`menuradar-respaldo-${stamp}.json`, JSON.stringify(data), 'application/json');
  }

  (MR.views = MR.views || {}).ajustes = { init, show };
})();
