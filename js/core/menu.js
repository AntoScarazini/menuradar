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

  function uid(prefix) {
    return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function newMenu(partial = {}) {
    const base = {
      id: uid('m_'), name: 'Mi negocio', tagline: '', logo: '',
      colors: { primary: '#e11d2e', bg: '#fffaf5', text: '#1c1917' },
      currency: '$', whatsapp: '', address: '', hours: '', categories: [],
      isSample: false, prospectId: null, publicUrl: '', updatedAt: Date.now()
    };
    return Object.assign(base, partial, { colors: Object.assign({}, base.colors, partial.colors) });
  }

  function newItem(partial = {}) {
    return Object.assign({ id: uid('i_'), name: '', desc: '', price: '', photo: '', available: true }, partial);
  }

  function newCategory(name = 'Nueva categoría') {
    return { id: uid('c_'), name, items: [] };
  }

  function sampleMenuFor(b, settings = {}) {
    const cat = categoryById(b.cat);
    return newMenu({
      name: b.name, address: b.address || '', hours: b.hours || '',
      currency: settings.currency || '$',
      whatsapp: normalizePhone(b.phone, settings.countryCode) || '',
      tagline: cat.one, isSample: true, prospectId: b.id || null,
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

  return { newMenu, newItem, newCategory, sampleMenuFor, formatPrice, parsePrice, slugify, escapeHtml, uid };
});
