/* Buscar ciudades, barrios o direcciones (Nominatim, OpenStreetMap). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.MR = root.MR || {}; Object.assign(root.MR, api); }
})(typeof self !== 'undefined' ? self : this, function () {
  const URL_BASE = 'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=es&q=';

  async function geocode(q, opts = {}) {
    const text = String(q || '').trim();
    if (!text) return [];
    const fetchImpl = opts.fetchImpl || ((...a) => fetch(...a));
    const ms = opts.timeoutMs || 15000;
    let timer;
    const timeout = new Promise((_, fail) => { timer = setTimeout(() => fail(new Error('timeout')), ms); });
    let list;
    try {
      list = await Promise.race([(async () => {
        const res = await fetchImpl(URL_BASE + encodeURIComponent(text));
        if (!res || !res.ok) throw new Error('http');
        return res.json();
      })(), timeout]);
    } catch (e) {
      throw new Error('El buscador de lugares no responde. Intenta de nuevo en unos segundos.');
    } finally { clearTimeout(timer); }
    return (list || []).map(p => ({
      label: p.display_name, name: p.name || String(p.display_name || '').split(',')[0],
      lat: Number(p.lat), lon: Number(p.lon), osmType: p.osm_type, osmId: Number(p.osm_id),
      bbox: (p.boundingbox || []).map(Number)
    }));
  }

  return { geocode };
});
