/* Modelo del menú digital. */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const deps = isNode ? Object.assign({}, require('./categories.js'), require('./whatsapp.js')) : root.MR;
  const api = factory(deps);
  if (isNode) module.exports = api;
  else { root.MR = root.MR || {}; Object.assign(root.MR, api); }
})(typeof self !== 'undefined' ? self : this, function ({ categoryById, normalizePhone }) {
  const SAMPLE_ITEMS = {
    'Entradas': ['Tequeños', 'Ensalada fresca'], 'Platos fuertes': ['Pollo a la plancha', 'Pasta de la casa'],
    'Postres': ['Torta de chocolate', 'Flan casero'], 'Bebidas': ['Jugo natural', 'Refresco'],
    'Hamburguesas': ['Hamburguesa clásica', 'Hamburguesa doble'], 'Combos': ['Combo personal', 'Combo familiar'],
    'Acompañantes': ['Papas fritas', 'Aros de cebolla'], 'Cafés': ['Espresso', 'Capuchino'],
    'Desayunos': ['Arepa rellena', 'Panquecas'], 'Dulces': ['Brownie', 'Galletas'],
    'Bebidas frías': ['Frappé', 'Limonada'], 'Helados': ['Barquilla sencilla', 'Barquilla doble'],
    'Copas': ['Copa tropical', 'Banana split'], 'Batidos': ['Batido de fresa', 'Malteada de chocolate'],
    'Toppings': ['Chispas', 'Sirope'], 'Panes': ['Pan campesino', 'Pan dulce'],
    'Tortas': ['Torta tres leches', 'Torta de zanahoria'], 'Cócteles': ['Mojito', 'Margarita'],
    'Cervezas': ['Cerveza nacional', 'Cerveza artesanal'], 'Para picar': ['Tabla mixta', 'Nachos'],
    'Sin alcohol': ['Limonada de coco', 'Té frío']
  };

  const TAGS = ['casa', 'veg', 'picante', 'nuevo', 'sintacc'];
  const LANGS = ['es', 'pt', 'en'];
  const FONTS = { condensada: 'Barlow Condensed', clasica: 'Playfair Display', redonda: 'Nunito' };
  const TZ = 'America/Montevideo';

  function uid(prefix) {
    return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function newMenu(partial = {}) {
    const base = {
      id: uid('m_'), name: 'Mi negocio', tagline: '', logo: '',
      colors: { primary: '#e11d2e', bg: '#fffaf5', text: '#1c1917' },
      currency: '$', whatsapp: '', address: '', hours: '', categories: [],
      isSample: false, prospectId: null, publicUrl: '', updatedAt: Date.now(),
      theme: 'oscuro', accent: '#e9b63b', font: 'condensada', cover: '', instagram: '',
      locations: [], schedule: ['', '', '', '', '', '', ''], timezone: TZ, langs: [], i18n: {},
      slug: '', publishedAt: 0
    };
    return Object.assign(base, partial, { colors: Object.assign({}, base.colors, partial.colors) });
  }

  function newItem(partial = {}) {
    return Object.assign({ id: uid('i_'), name: '', desc: '', price: '', photo: '', available: true, tags: [], i18n: {} }, partial);
  }

  function newCategory(name = 'Nueva categoría') {
    return { id: uid('c_'), name, items: [], i18n: {} };
  }

  function newLocation(partial = {}) {
    return Object.assign({ id: uid('l_'), name: '', address: '', photo: '' }, partial);
  }

  /* Completa lo que le falta a un menú (por ejemplo, uno guardado antes de la carta premium) sin pisar nada. */
  function normalizeMenu(m) {
    if (!m.theme) { m.theme = 'claro'; if (!m.accent && m.colors && m.colors.primary) m.accent = m.colors.primary; }
    const defaults = { accent: '#e9b63b', font: 'condensada', cover: '', instagram: '', timezone: TZ, langs: [], i18n: {}, slug: '', publishedAt: 0, tagline: '', hours: '', categories: [] };
    for (const k of Object.keys(defaults)) if (m[k] == null) m[k] = defaults[k];
    if (!Array.isArray(m.schedule)) m.schedule = [];
    while (m.schedule.length < 7) m.schedule.push('');
    if (!Array.isArray(m.locations)) m.locations = m.address ? [newLocation({ address: m.address })] : [];
    for (const c of m.categories) {
      if (!c.i18n) c.i18n = {};
      if (!Array.isArray(c.items)) c.items = [];
      for (const it of c.items) { if (!Array.isArray(it.tags)) it.tags = []; if (!it.i18n) it.i18n = {}; }
    }
    return m;
  }

  /* Texto de un campo en un idioma; si falta la traducción, el original en español. */
  function trField(entity, field, lang) {
    const v = lang && lang !== 'es' && entity.i18n && entity.i18n[lang] && entity.i18n[lang][field];
    return v && String(v).trim() ? v : (entity[field] || '');
  }

  /* Llena las traducciones vacías con translate(texto, idioma). Devuelve cuántas llenó. */
  async function translateMissing(menu, langs, translate) {
    let n = 0;
    const fill = async (entity, field, lang) => {
      const src = String(entity[field] || '').trim();
      if (!src) return;
      entity.i18n = entity.i18n || {};
      const box = entity.i18n[lang] = entity.i18n[lang] || {};
      if (box[field] && String(box[field]).trim()) return;
      const out = await translate(src, lang);
      if (out && String(out).trim()) { box[field] = String(out).trim(); n++; }
    };
    for (const lang of langs) {
      await fill(menu, 'tagline', lang);
      for (const c of menu.categories || []) {
        await fill(c, 'name', lang);
        for (const it of c.items || []) { await fill(it, 'name', lang); await fill(it, 'desc', lang); }
      }
    }
    return n;
  }

  function sampleMenuFor(b, settings = {}) {
    const cat = categoryById(b.cat);
    return newMenu({
      name: b.name, address: b.address || '', hours: b.hours || '',
      currency: settings.currency || '$',
      whatsapp: normalizePhone(b.phone, settings.countryCode) || '',
      tagline: cat.one, isSample: true, prospectId: b.id || null,
      timezone: settings.timezone || TZ,
      locations: b.address ? [newLocation({ address: b.address })] : [],
      instagram: /instagram/i.test(b.social || '') ? b.social : '',
      categories: cat.template.map((name, ci) => Object.assign(newCategory(name), {
        items: (SAMPLE_ITEMS[name] || ['Especialidad de la casa', 'Recomendado']).map((n, ii) =>
          newItem({ name: n, price: 3 + ci + ii * 2 }))
      }))
    });
  }

  function formatPrice(n, currency) {
    if (n === '' || n == null || isNaN(Number(n))) return '';
    const v = Number(n);
    const int = Number.isInteger(v);
    const [whole, dec] = Math.abs(v).toFixed(int ? 0 : 2).split('.');
    const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    const cur = String(currency || '');
    return (v < 0 ? '-' : '') + cur + (cur.length > 1 ? ' ' : '') + grouped + (dec ? ',' + dec : '');
  }

  function parsePrice(raw) {
    let s = String(raw == null ? '' : raw).replace(/[^\d.,-]/g, '');
    if (!/\d/.test(s)) return '';
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    const n = Number(s);
    return isNaN(n) ? '' : n;
  }

  function slugify(s) {
    const out = String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return out || 'menu';
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  }

  return { newMenu, newItem, newCategory, newLocation, normalizeMenu, trField, translateMissing, sampleMenuFor, formatPrice, parsePrice, slugify, escapeHtml, uid, TAGS, LANGS, FONTS };
});
