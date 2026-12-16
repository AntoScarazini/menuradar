/* Nota de potencial: qué tan buen candidato es un negocio para vender un menú digital. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.MR = root.MR || {}; Object.assign(root.MR, api); }
})(typeof self !== 'undefined' ? self : this, function () {
  function scoreBusiness(b) {
    let score = 40;
    const reasons = [];
    const add = (pts, why) => { score += pts; reasons.push(why); };
    if (!b.hasWebsite) add(30, b.source === 'google' ? 'Sin web propia' : 'Sin web registrada en el mapa');
    if (b.phone) add(15, 'Contacto disponible');
    if (b.hours) add(5, 'Horario publicado');
    if (b.cuisine) add(5, 'Especialidad conocida');
    if (b.rating != null && b.rating >= 4.2) add(5, `Bien calificado (${b.rating}★)`);
    if (b.reviews != null && b.reviews >= 50) add(5, `Muy visitado (${b.reviews} reseñas)`);
    score = Math.min(100, score);
    const level = score >= 75 ? 'alto' : score >= 55 ? 'medio' : 'bajo';
    return { score, level, reasons };
  }
  /* OpenStreetMap casi nunca registra webs: ahí solo sabemos que no figura. */
  function webLabel(b) {
    if (b.hasWebsite) return 'Tiene web';
    return b.source === 'google' ? 'Sin web' : 'Web no registrada';
  }

  return { scoreBusiness, webLabel };
});
