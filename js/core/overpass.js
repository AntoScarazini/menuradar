/* Búsqueda de negocios en OpenStreetMap (Overpass API). */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const api = factory(isNode ? require('./categories.js') : root.MR);
  if (isNode) module.exports = api;
  else { root.MR = root.MR || {}; Object.assign(root.MR, api); }
})(typeof self !== 'undefined' ? self : this, function ({ CATEGORIES }) {
  const LIMIT = 400;
  const ENDPOINTS = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.private.coffee/api/interpreter',
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter'
  ];
  const BUSY = 'El servidor de mapas está ocupado o no responde. Intenta de nuevo en un minuto.';

  function areaFilter(area) {
    if (area.kind === 'area') return '(area.a)';
    if (area.kind === 'bbox') return `(${area.s},${area.w},${area.n},${area.e})`;
    if (area.kind === 'around') return `(around:${Math.round(area.radius)},${area.lat},${area.lon})`;
    throw new Error('Zona de búsqueda no válida.');
  }

  function buildQuery(catIds, area) {
    const cats = CATEGORIES.filter(c => catIds.includes(c.id));
    if (!cats.length) throw new Error('Elige al menos un tipo de negocio.');
    const f = areaFilter(area);
    const head = area.kind === 'area' ? `area(id:${3600000000 + Number(area.osmId)})->.a;` : '';
    const lines = cats.flatMap(c => c.osm.map(([k, v]) => `nwr["${k}"="${v}"]${f};`));
    return `[out:json][timeout:60];${head}(${lines.join('')});out center ${LIMIT};`;
  }

  function first(v) {
    return String(v || '').split(';')[0].trim();
  }

  function catFor(tags) {
    const c = CATEGORIES.find(c => c.osm.some(([k, v]) => tags[k] === v));
    return c ? c.id : 'restaurante';
  }

  function addressOf(t) {
    if (t['addr:full']) return t['addr:full'];
    const street = [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' ');
    const area = t['addr:suburb'] || t['addr:neighbourhood'] || '';
    return [street, area, t['addr:city']].filter(Boolean).join(', ');
  }

  function parseResponse(json) {
    const seen = new Set();
    const out = [];
    for (const el of (json && json.elements) || []) {
      const t = el.tags || {};
      const name = (t.name || t.brand || '').trim();
      const lat = el.lat ?? (el.center && el.center.lat);
      const lon = el.lon ?? (el.center && el.center.lon);
      const id = `osm:${el.type}/${el.id}`;
      if (!name || lat == null || lon == null || seen.has(id)) continue;
      seen.add(id);
      const website = first(t.website || t['contact:website'] || t.url);
      out.push({
        id, source: 'osm', name, cat: catFor(t), lat, lon,
        address: addressOf(t),
        phone: first(t.phone || t['contact:phone'] || t['contact:whatsapp'] || t['contact:mobile'] || t.mobile),
        website, hasWebsite: !!website,
        social: first(t['contact:instagram'] || t.instagram || t['contact:facebook'] || t.facebook),
        hours: t.opening_hours || '',
        cuisine: (t.cuisine || '').split(';').map(s => s.trim().replace(/_/g, ' ')).filter(Boolean).join(', '),
        rating: null, reviews: null,
        chain: !!(t.brand || t['brand:wikidata'])
      });
    }
    return out;
  }

  /* Pide y lee la respuesta con un tiempo máximo: un servidor mudo no debe colgar la búsqueda. */
  function timedJson(fetchImpl, url, init, ms) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    let timer;
    const timeout = new Promise((_, fail) => {
      timer = setTimeout(() => { if (ctrl) ctrl.abort(); fail(new Error('timeout')); }, ms);
    });
    const work = (async () => {
      const res = await fetchImpl(url, Object.assign({}, init, ctrl ? { signal: ctrl.signal } : {}));
      return res.ok ? { ok: true, json: await res.json() } : { ok: false, status: res.status };
    })();
    return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
  }

  async function fetchBusinesses(catIds, area, opts = {}) {
    const fetchImpl = opts.fetchImpl || ((...a) => fetch(...a));
    const endpoints = opts.endpoints || ENDPOINTS;
    const ms = opts.timeoutMs || 70000;
    const body = 'data=' + encodeURIComponent(buildQuery(catIds, area));
    for (const url of endpoints) {
      try {
        const r = await timedJson(fetchImpl, url, {
          method: 'POST', body,
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
        }, ms);
        if (!r.ok) continue;
        const json = r.json;
        const raw = (json && json.elements) || [];
        if (!raw.length && /error/i.test(json.remark || '')) continue;
        return { items: parseResponse(json), truncated: raw.length >= LIMIT };
      } catch (e) {
        /* servidor caído, mudo o respuesta inválida: probar el siguiente */
      }
    }
    throw new Error(BUSY);
  }

  return { buildQuery, parseResponse, fetchBusinesses, timedJson, OVERPASS_ENDPOINTS: ENDPOINTS, RESULT_LIMIT: LIMIT };
});
