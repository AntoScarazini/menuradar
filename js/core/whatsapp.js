/* Teléfonos en formato WhatsApp y mensaje de presentación. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.MR = root.MR || {}; Object.assign(root.MR, api); }
})(typeof self !== 'undefined' ? self : this, function () {
  function normalizePhone(raw, countryCode) {
    const s = String(raw || '').split(/[;/,]/)[0].trim();
    const cc = String(countryCode || '').replace(/\D/g, '');
    let d = s.replace(/\D/g, '');
    if (!d) return null;
    if (s.startsWith('+')) {
      /* ya es internacional */
    } else if (d.startsWith('00')) {
      d = d.slice(2);
    } else if (cc && d.startsWith(cc) && d.length >= 11) {
      /* ya trae el código de país */
    } else {
      d = cc + d.replace(/^0+/, '');
    }
    d = argentina(d);
    return d.length >= 8 && d.length <= 15 ? d : null;
  }

  /* WhatsApp exige 54 9 + área + número para celulares argentinos, sin el 15 local. */
  function argentina(d) {
    if (!d.startsWith('54')) return d;
    let n = d.slice(2);
    if (n.startsWith('9')) return d;
    if (n.length === 12) {
      for (const len of [2, 3, 4]) if (n.substr(len, 2) === '15') { n = n.slice(0, len) + n.slice(len + 2); break; }
    }
    return n.length === 10 ? '549' + n : d;
  }

  function waLink(phone, text) {
    return `https://wa.me/${phone}` + (text ? `?text=${encodeURIComponent(text)}` : '');
  }

  function cityOf(b) {
    if (b.city) return b.city;
    const parts = String(b.address || '').split(',').map(x => x.trim()).filter(Boolean);
    return parts.length > 1 ? parts[parts.length - 1] : 'tu zona';
  }

  /* {menu} es el enlace del menú de muestra publicado; sin enlace, su línea se quita. */
  function pitchText(b, settings, opts = {}) {
    const text = String(settings.pitch || '')
      .split('{negocio}').join(b.name || '')
      .split('{agencia}').join(settings.agency || '')
      .split('{ciudad}').join(cityOf(b));
    if (opts.menuUrl) return text.split('{menu}').join(opts.menuUrl);
    return text.split('\n').filter(line => !line.includes('{menu}')).join('\n');
  }

  return { normalizePhone, waLink, pitchText };
});
