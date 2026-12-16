/* Búsqueda opcional con Google Maps (Places). Se usa solo si hay clave y está activada. */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const deps = isNode ? Object.assign({}, require('./categories.js'), require('./overpass.js')) : root.MR;
  const api = factory(root, deps);
  if (isNode) module.exports = api;
  else { root.MR = root.MR || {}; Object.assign(root.MR, api); }
})(typeof self !== 'undefined' ? self : this, function (root, { categoryById, fetchBusinesses }) {
  const FIELDS = ['id', 'displayName', 'formattedAddress', 'location', 'nationalPhoneNumber', 'internationalPhoneNumber',
    'websiteURI', 'rating', 'userRatingCount', 'regularOpeningHours', 'businessStatus'];
  const PER_QUERY = 20;
  let loading = null;

  const num = v => (typeof v === 'function' ? v() : v);

  function placeToBusiness(p, catId) {
    const loc = p.location || {};
    return {
      id: 'g:' + p.id, source: 'google', name: p.displayName || '', cat: catId,
      lat: num(loc.lat), lon: num(loc.lng), address: p.formattedAddress || '',
      phone: p.internationalPhoneNumber || p.nationalPhoneNumber || '',
      website: p.websiteURI || '', hasWebsite: !!p.websiteURI, social: '',
      hours: ((p.regularOpeningHours && p.regularOpeningHours.weekdayDescriptions) || []).join('; '),
      cuisine: '', rating: p.rating == null ? null : p.rating, reviews: p.userRatingCount == null ? null : p.userRatingCount
    };
  }

  function loadGoogle(key) {
    if (root.google && root.google.maps && root.google.maps.importLibrary) return Promise.resolve(root.google.maps);
    if (!loading) {
      loading = new Promise((ok, fail) => {
        root.gm_authFailure = () => fail(new Error('Google rechazó la clave. Revisa que tenga activadas "Maps JavaScript API" y "Places API (New)"'));
        root.__mrGoogleReady = () => ok(root.google.maps);
        const s = document.createElement('script');
        s.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(key) + '&v=weekly&loading=async&language=es&callback=__mrGoogleReady';
        s.onerror = () => fail(new Error('No se pudo cargar Google Maps'));
        document.head.appendChild(s);
      }).catch(err => { loading = null; throw err; });
    }
    return loading;
  }

  function meters(a, b) {
    const R = 6371000, r = Math.PI / 180;
    const dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  async function searchGoogle(catIds, area, key, bounds) {
    const maps = await loadGoogle(key);
    const { Place } = await maps.importLibrary('places');
    const rect = { south: bounds.s, west: bounds.w, north: bounds.n, east: bounds.e };
    const seen = new Set();
    const items = [];
    let truncated = false;
    for (const id of catIds) {
      const { places } = await Place.searchByText({
        textQuery: categoryById(id).google, fields: FIELDS, locationRestriction: rect, maxResultCount: PER_QUERY, language: 'es'
      });
      if ((places || []).length >= PER_QUERY) truncated = true;
      for (const p of places || []) {
        if (p.businessStatus && p.businessStatus !== 'OPERATIONAL') continue;
        const b = placeToBusiness(p, id);
        if (seen.has(b.id) || b.lat == null) continue;
        if (area.kind === 'around' && meters({ lat: area.lat, lon: area.lon }, b) > area.radius) continue;
        seen.add(b.id);
        items.push(b);
      }
    }
    return { items, truncated };
  }

  async function searchBusinesses(catIds, area, ctx = {}, deps = {}) {
    const osm = deps.osm || ((c, a) => fetchBusinesses(c, a));
    const google = deps.google || searchGoogle;
    const s = ctx.settings || {};
    if (!(s.useGoogle && s.googleKey && ctx.bounds)) return osm(catIds, area);
    try {
      return await google(catIds, area, s.googleKey, ctx.bounds);
    } catch (err) {
      const r = await osm(catIds, area);
      r.note = `Google no respondió (${err.message}). Usé OpenStreetMap.`;
      return r;
    }
  }

  return { placeToBusiness, searchGoogle, searchBusinesses };
});
