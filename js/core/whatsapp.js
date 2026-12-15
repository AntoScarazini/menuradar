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
    return d.length >= 8 && d.length <= 15 ? d : null;
  }

  function waLink(phone, text) {
    return `https://wa.me/${phone}` + (text ? `?text=${encodeURIComponent(text)}` : '');
  }

  function cityOf(b) {
    if (b.city) return b.city;
    const parts = String(b.address || '').split(',').map(x => x.trim()).filter(Boolean);
    return parts.length > 1 ? parts[parts.length - 1] : 'tu zona';
  }

  function pitchText(b, settings) {
    return String(settings.pitch || '')
      .split('{negocio}').join(b.name || '')
      .split('{agencia}').join(settings.agency || '')
      .split('{ciudad}').join(cityOf(b));
  }

  return { normalizePhone, waLink, pitchText };
});
