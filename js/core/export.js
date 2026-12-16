/* Convierte un menú en una página HTML independiente, lista para publicar. */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const api = factory(isNode ? Object.assign({}, require('./menu.js'), require('./whatsapp.js')) : root.MR);
  if (isNode) module.exports = api;
  else { root.MR = root.MR || {}; Object.assign(root.MR, api); }
})(typeof self !== 'undefined' ? self : this, function ({ formatPrice, escapeHtml: e, normalizePhone }) {
  const IMG = /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/;
  const HEX = /^#[0-9a-f]{3,8}$/i;
  const img = s => (IMG.test(String(s || '')) ? s : '');
  const color = (s, d) => (HEX.test(String(s || '')) ? s : d);

  function renderMenuHtml(menu, opts = {}) {
    const c = menu.colors || {};
    const primary = color(c.primary, '#e11d2e'), bg = color(c.bg, '#fffaf5'), ink = color(c.text, '#1c1917');
    const cats = (menu.categories || [])
      .map(cat => ({ name: cat.name, items: (cat.items || []).filter(i => i.available !== false && i.name) }))
      .filter(cat => cat.items.length);
    const phone = normalizePhone(menu.whatsapp, opts.countryCode) || '';
    const order = phone ? `https://wa.me/${phone}?text=${encodeURIComponent('Hola! Vi el menú de ' + (menu.name || '') + ' y quiero pedir: ')}` : '';
    const logo = img(menu.logo);
    const agency = e(opts.agency || 'MenuRadar');

    const nav = cats.map((cat, i) => `<a href="#c${i}">${e(cat.name)}</a>`).join('');
    const sections = cats.map((cat, i) => `
<section id="c${i}"><h2>${e(cat.name)}</h2>${cat.items.map(it => `
<article class="it">${img(it.photo) ? `<img src="${img(it.photo)}" alt="" loading="lazy">` : ''}<div class="tx"><h3>${e(it.name)}</h3>${it.desc ? `<p>${e(it.desc)}</p>` : ''}</div><b class="pr">${e(formatPrice(it.price, menu.currency))}</b></article>`).join('')}
</section>`).join('');

    return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${e(menu.name)} · Menú</title><meta name="description" content="Menú digital de ${e(menu.name)}">
<style>
:root{--p:${primary};--bg:${bg};--ink:${ink}}
*{box-sizing:border-box;min-width:0}html{scroll-behavior:smooth;scroll-padding-top:64px}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 ui-rounded,"SF Pro Rounded","Segoe UI",system-ui,-apple-system,Roboto,sans-serif}
.sample{background:var(--ink);color:var(--bg);text-align:center;font-size:13px;padding:6px 12px}
header{background:var(--p);color:#fff;padding:28px 20px 22px;text-align:center}
header img{width:84px;height:84px;object-fit:cover;border-radius:50%;border:3px solid #fff;display:block;margin:0 auto 10px;background:#fff}
h1{margin:0;font-size:30px;line-height:1.1}header p{margin:6px 0 0;opacity:.92;font-size:15px}
nav{position:sticky;top:0;z-index:2;display:flex;gap:8px;overflow-x:auto;padding:10px 14px;background:var(--bg);box-shadow:0 1px 0 rgba(0,0,0,.08)}
nav a{flex:none;padding:8px 14px;border-radius:999px;border:1.5px solid var(--p);color:var(--p);text-decoration:none;font-weight:600;font-size:14px}
main{max-width:720px;margin:0 auto;padding:4px 16px 110px}
h2{font-size:22px;margin:26px 0 8px;color:var(--p)}
.it{display:flex;gap:14px;align-items:center;padding:14px 0;border-bottom:1px solid rgba(0,0,0,.08)}
.it img{width:84px;height:84px;object-fit:cover;border-radius:14px;flex:none}
.tx{flex:1}h3{margin:0;font-size:17px}.tx p{margin:3px 0 0;font-size:14px;opacity:.75}
.pr{flex:none;font-size:17px;color:var(--p)}
.wa{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);background:#1faa53;color:#fff;text-decoration:none;font-weight:700;padding:14px 26px;border-radius:999px;box-shadow:0 8px 24px rgba(0,0,0,.25);white-space:nowrap}
footer{text-align:center;font-size:13px;opacity:.6;padding:24px 16px 90px}
</style></head><body>
${menu.isSample ? `<div class="sample">Menú de ejemplo preparado por ${agency}</div>` : ''}
<header>${logo ? `<img src="${logo}" alt="">` : ''}<h1>${e(menu.name)}</h1>${menu.tagline ? `<p>${e(menu.tagline)}</p>` : ''}${menu.address || menu.hours ? `<p>${e([menu.address, menu.hours].filter(Boolean).join(' · '))}</p>` : ''}</header>
${nav ? `<nav>${nav}</nav>` : ''}
<main>${sections || '<p style="text-align:center;opacity:.6;padding:40px 0">Pronto publicaremos nuestro menú.</p>'}</main>
${order ? `<a class="wa" href="${e(order)}">Pedir por WhatsApp</a>` : ''}
<footer>Menú digital por ${agency}</footer>
</body></html>`;
  }

  return { renderMenuHtml };
});
