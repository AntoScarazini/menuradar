/* Convierte un menú en la carta premium: una página HTML independiente, lista para publicar.
   Sale ya escrita en un idioma y completa sin JavaScript; el script embebido solo cambia de idioma,
   muestra si está abierto, marca la pestaña activa y muestra el botón flotante. */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const api = factory(isNode ? Object.assign({}, require('./menu.js'), require('./whatsapp.js'), require('./schedule.js')) : root.MR);
  if (isNode) module.exports = api;
  else { root.MR = root.MR || {}; Object.assign(root.MR, api); }
})(typeof self !== 'undefined' ? self : this, function (MR) {
  const { formatPrice, escapeHtml: e, normalizePhone, normalizeMenu, trField, FONTS, TAGS, parseDay, statusAt, localNow, groupDays, formatRanges } = MR;

  const IMG = /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/;
  const HEX6 = /^#[0-9a-f]{6}$/i;
  const ASSET = /^[\w./-]+\.(png|jpe?g|webp|gif)$/i;

  const UI = {
    es: { whatsapp: 'Pedir por WhatsApp', directions: 'Cómo llegar', visit: 'Visitanos', hours: 'Horarios', order: 'Pedir', madeBy: 'Carta digital por',
      closedDay: 'Cerrado', empty: 'Pronto publicaremos nuestra carta.', title: 'Carta',
      open: 'Abierto ahora · hasta las ', closed: 'Cerrado · abre a las ', closedTomorrow: 'Cerrado · abre mañana a las ', closedOn: ['Cerrado · abre el ', ' a las '],
      msg: '¡Hola {negocio}! Vi la carta y quiero pedir: ' },
    pt: { whatsapp: 'Pedir pelo WhatsApp', directions: 'Como chegar', visit: 'Visite-nos', hours: 'Horários', order: 'Pedir', madeBy: 'Cardápio digital por',
      closedDay: 'Fechado', empty: 'Em breve publicaremos nosso cardápio.', title: 'Cardápio',
      open: 'Aberto agora · até ', closed: 'Fechado · abre às ', closedTomorrow: 'Fechado · abre amanhã às ', closedOn: ['Fechado · abre ', ' às '],
      msg: 'Olá {negocio}! Vi o cardápio e quero pedir: ' },
    en: { whatsapp: 'Order on WhatsApp', directions: 'Directions', visit: 'Visit us', hours: 'Opening hours', order: 'Order', madeBy: 'Digital menu by',
      closedDay: 'Closed', empty: 'Our menu is coming soon.', title: 'Menu',
      open: 'Open now · until ', closed: 'Closed · opens at ', closedTomorrow: 'Closed · opens tomorrow at ', closedOn: ['Closed · opens ', ' at '],
      msg: "Hi {negocio}! I saw the menu and I'd like to order: " }
  };
  const TAG_LABELS = {
    casa: { es: 'De la casa', pt: 'Da casa', en: 'House special' },
    veg: { es: 'Vegetariano', pt: 'Vegetariano', en: 'Vegetarian' },
    picante: { es: 'Picante', pt: 'Picante', en: 'Spicy' },
    nuevo: { es: 'Nuevo', pt: 'Novo', en: 'New' },
    sintacc: { es: 'Sin TACC', pt: 'Sem glúten', en: 'Gluten-free' }
  };
  const DAYS = {
    es: { names: ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'], to: ' a ', and: ' y ', lower: true },
    pt: { names: ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'], to: ' a ', and: ' e ', lower: true },
    en: { names: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], to: ' to ', and: ' & ', lower: false }
  };
  const FONT_URL = {
    condensada: 'Barlow+Condensed:wght@500;600;700',
    clasica: 'Playfair+Display:wght@600;700',
    redonda: 'Nunito:wght@600;700;800'
  };
  const HTML_LANG = { es: 'es', pt: 'pt-BR', en: 'en' };
  const BG = { oscuro: '#131210', claro: '#f6f1e7' };

  const ZIG = '<svg class="zig" viewBox="0 0 92 12" aria-hidden="true"><path d="M1 10 L8.5 2 L16 10 L23.5 2 L31 10 L38.5 2 L46 10 L53.5 2 L61 10 L68.5 2 L76 10 L83.5 2 L91 10" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/></svg>';
  const WA_ICON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.6-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z"/></svg>';
  const IG_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>';
  const PIN_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/></svg>';

  /* Color */
  function rgb(hex) { return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); }
  function lum(hex) {
    const [r, g, b] = rgb(hex).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  function contrast(a, b) { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function mix(hex, to, t) {
    const a = rgb(hex), b = rgb(to);
    return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join('');
  }
  /* El acento como color de texto: se oscurece o aclara lo justo para leerse sobre el fondo. */
  function readable(accent, bg) {
    const to = lum(bg) > 0.5 ? '#000000' : '#ffffff';
    for (let t = 0; t <= 1; t += 0.05) { const c = mix(accent, to, t); if (contrast(c, bg) >= 4.5) return c; }
    return to;
  }
  function onAccent(accent) { return contrast(accent, '#1a1508') >= contrast(accent, '#ffffff') ? '#1a1508' : '#fff'; }

  /* Enlaces */
  function instagramUrl(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    if (/^https:\/\/[^\s"'<>]+$/i.test(s)) return s;
    if (/^(www\.)?instagram\.com\/[\w.]+\/?$/i.test(s)) return 'https://' + s.replace(/\/?$/, '/');
    const h = s.replace(/^@/, '');
    return /^[A-Za-z0-9._]{1,30}$/.test(h) ? `https://www.instagram.com/${h}/` : '';
  }
  const mapsUrl = q => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);

  function dayLabel(days, lang) {
    const d = DAYS[lang], name = (i, first) => (first || !d.lower ? d.names[i] : d.names[i].toLowerCase());
    if (days.length === 1) return name(days[0], true);
    return name(days[0], true) + (days.length === 2 ? d.and : d.to) + name(days[days.length - 1], false);
  }

  function clone(m) { return typeof structuredClone === 'function' ? structuredClone(m) : JSON.parse(JSON.stringify(m)); }

  function renderMenuHtml(input, opts = {}) {
    const menu = normalizeMenu(clone(input || {}));
    const langs = ['es'].concat((menu.langs || []).filter(l => l !== 'es' && UI[l]));
    const lang = langs.includes(opts.lang) ? opts.lang : (UI[opts.lang] ? opts.lang : 'es');
    const T = {}; /* clave -> { es, pt, en } para el script */
    const txt = (key, values) => { T[key] = values; return e(values[lang] != null ? values[lang] : values.es); };
    const tr = (key, entity, field) => {
      const v = {}; for (const l of langs) v[l] = trField(entity, field, l);
      if (!langs.includes(lang)) v[lang] = trField(entity, field, lang);
      return txt(key, v);
    };
    const ui = key => txt('u.' + key, { es: UI.es[key], pt: UI.pt[key], en: UI.en[key] });
    const imgSrc = s => {
      if (!IMG.test(String(s || ''))) return '';
      const r = opts.assetFor ? opts.assetFor(s) : undefined;
      return r ? (ASSET.test(r) ? r : '') : s;
    };

    const theme = menu.theme === 'claro' ? 'claro' : 'oscuro';
    const font = FONTS[menu.font] ? menu.font : 'condensada';
    const accent = HEX6.test(String(menu.accent || '')) ? menu.accent.toLowerCase() : '#e9b63b';
    const accentInk = readable(accent, BG[theme]);
    const name = menu.name || '';
    const agency = e(opts.agency || 'Menús Digitales UY');

    const phone = normalizePhone(menu.whatsapp, opts.countryCode) || '';
    const waBase = phone ? `https://wa.me/${phone}?text=` : '';
    const waMsg = l => UI[l].msg.replace('{negocio}', name);
    const waHref = waBase ? e(waBase + encodeURIComponent(waMsg(lang))) : '';
    const ig = instagramUrl(menu.instagram);
    const cover = imgSrc(menu.cover);
    const logo = imgSrc(menu.logo);

    const cats = (menu.categories || [])
      .map((c, ci) => ({ c, ci, items: (c.items || []).filter(i => i.available !== false && String(i.name || '').trim()) }))
      .filter(x => x.items.length);

    const locs = (menu.locations || []).filter(l => String(l.address || '').trim() || String(l.name || '').trim());
    const hasSched = (menu.schedule || []).some(s => String(s || '').trim());
    const sched = hasSched ? menu.schedule.map(parseDay) : null;
    const hoursText = String(menu.hours || '').trim();

    /* Partes */
    const tabs = cats.map(({ c, ci }, n) => `<a href="#c${ci}"${n ? '' : ' class="on"'} data-t="c${ci}">${tr('c' + ci, c, 'name')}</a>`).join('');
    const sections = cats.map(({ c, ci, items }) => `
<section class="cat" id="c${ci}"><header><h2 class="ttl" data-t="c${ci}">${tr('c' + ci, c, 'name')}</h2>${ZIG}</header>
<div class="items">${items.map((it, ii) => {
      const k = `c${ci}i${ii}`;
      const photo = imgSrc(it.photo);
      const price = formatPrice(it.price, menu.currency);
      const desc = trField(it, 'desc', lang) || trField(it, 'desc', 'es');
      const tags = (it.tags || []).filter(g => TAGS.includes(g));
      return `
<article class="it">${photo ? `<img src="${e(photo)}" alt="" loading="lazy">` : ''}<div class="tx">
<h3 class="ttl"><span data-t="${k}n">${tr(k + 'n', it, 'name')}</span>${price ? `<span class="pr">${e(price)}</span>` : ''}</h3>
${desc ? `<p data-t="${k}d">${tr(k + 'd', it, 'desc')}</p>` : ''}${tags.length ? `<div class="tags">${tags.map(g => `<span class="tag ${g}" data-t="tag.${g}">${txt('tag.' + g, TAG_LABELS[g])}</span>`).join('')}</div>` : ''}
</div></article>`;
    }).join('')}</div></section>`).join('');

    const places = locs.map(l => {
      const photo = imgSrc(l.photo);
      const q = [name, String(l.address || '').trim() || String(l.name || '').trim()].filter(Boolean).join(', ');
      return `
<div class="place">${photo ? `<img src="${e(photo)}" alt="" loading="lazy">` : ''}<div class="in">${l.name ? `<h3 class="ttl">${e(l.name)}</h3>` : ''}${l.address ? `<p>${e(l.address)}</p>` : ''}<a target="_blank" rel="noopener" href="${e(mapsUrl(q))}"><span data-t="u.directions">${ui('directions')}</span> →</a></div></div>`;
    }).join('');

    let hoursBlock = '';
    if (sched) {
      const rows = groupDays(sched).map((g, gi) => {
        const label = {}; for (const l of ['es', 'pt', 'en']) label[l] = dayLabel(g.days, l);
        return `<div><span data-t="g${gi}">${txt('g' + gi, label)}</span><span${g.ranges.length ? '' : ' data-t="u.closedDay"'}>${g.ranges.length ? e(formatRanges(g.ranges)) : ui('closedDay')}</span></div>`;
      }).join('');
      if (rows) hoursBlock = `<div class="hours"><h3 class="ttl" data-t="u.hours">${ui('hours')}</h3>${rows}</div>`;
    }
    if (!hoursBlock && hoursText) hoursBlock = `<div class="hours"><h3 class="ttl" data-t="u.hours">${ui('hours')}</h3><p>${e(hoursText)}</p></div>`;
    const visit = places || hoursBlock ? `
<section class="visit" id="visit"><h2 class="ttl" data-t="u.visit">${ui('visit')}</h2>${ZIG}${places}${hoursBlock}</section>` : '';

    const actions = [
      waHref ? `<a class="wa" data-wa href="${waHref}">${WA_ICON}<span data-t="u.whatsapp">${ui('whatsapp')}</span></a>` : '',
      ig ? `<a class="ig" aria-label="Instagram" href="${e(ig)}" target="_blank" rel="noopener">${IG_ICON}</a>` : '',
      places ? `<a href="#visit">${PIN_ICON}<span data-t="u.directions">${ui('directions')}</span></a>` : ''
    ].join('');

    const tagline = String(menu.tagline || '').trim() ? `<p data-t="tagline">${tr('tagline', menu, 'tagline')}</p>` : '';
    const langBtns = langs.length > 1
      ? `<div class="langs" role="group" aria-label="Idioma">${langs.map(l => `<button type="button" data-lang="${l}" aria-pressed="${l === lang}">${l.toUpperCase()}</button>`).join('')}</div>` : '';
    const empty = cats.length ? '' : `<p class="empty" data-t="u.empty">${ui('empty')}</p>`;
    const footer = `<span data-t="u.madeBy">${ui('madeBy')}</span> <b>${agency}</b>`;
    const fab = waHref ? `<a class="fab hide" id="fab" data-wa href="${waHref}">${WA_ICON}<span data-t="u.order">${ui('order')}</span></a>` : '';

    const uiData = {};
    for (const l of langs.concat(langs.includes(lang) ? [] : [lang])) {
      uiData[l] = { open: UI[l].open, closed: UI[l].closed, closedTomorrow: UI[l].closedTomorrow, closedOn: UI[l].closedOn,
        days: DAYS[l].names.map(n => (DAYS[l].lower ? n.toLowerCase() : n)), msg: waMsg(l), title: `${name} · ${UI[l].title}` };
    }
    const data = { lang, langs, t: T, ui: uiData, sched, tz: menu.timezone || 'America/Montevideo', wa: waBase };
    const json = JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')
      .replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

    /* La vista previa del editor va en un iframe sin scripts: ahí la carta sale sin ellos. */
    const scripts = `<script type="application/json" id="mr-data">${json}</script>
<script>
(function(){
var D=JSON.parse(document.getElementById('mr-data').textContent);
${localNow.toString()}
${statusAt.toString()}
var lang=D.lang;
function hm(m){var h=Math.floor(m/60)%24,mm=m%60;return h+(mm?':'+(mm<10?'0':'')+mm:'')+' h';}
function store(k,v){try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v);}catch(e){return null;}}
function pick(){var s=store('mr.lang');if(D.langs.indexOf(s)>=0)return s;var n=String(navigator.language||'').slice(0,2).toLowerCase();return D.langs.indexOf(n)>=0?n:'es';}
function status(){
  var el=document.getElementById('status');if(!el)return;
  var s=null;try{s=statusAt(D.sched,localNow(D.tz));}catch(e){}
  if(!s){el.hidden=true;return;}
  var u=D.ui[lang],t;
  if(s.open)t=u.open+hm(s.until);
  else if(s.onDay!=null)t=u.closedOn[0]+u.days[s.onDay]+u.closedOn[1]+hm(s.opensAt);
  else t=(s.tomorrow?u.closedTomorrow:u.closed)+hm(s.opensAt);
  el.className='status'+(s.open?'':' closed');el.querySelector('span').textContent=t;el.hidden=false;
}
function setLang(l){
  lang=l;document.documentElement.lang=l==='pt'?'pt-BR':l;
  var n=document.querySelectorAll('[data-t]'),i,v;
  for(i=0;i<n.length;i++){v=D.t[n[i].getAttribute('data-t')];if(v&&v[l]!=null)n[i].textContent=v[l];}
  n=document.querySelectorAll('.langs button');for(i=0;i<n.length;i++)n[i].setAttribute('aria-pressed',String(n[i].getAttribute('data-lang')===l));
  n=document.querySelectorAll('[data-wa]');for(i=0;i<n.length;i++)n[i].href=D.wa+encodeURIComponent(D.ui[l].msg);
  document.title=D.ui[l].title;status();
}
var lb=document.querySelector('.langs');
if(lb)lb.addEventListener('click',function(ev){var b=ev.target.closest('button');if(!b)return;store('mr.lang',b.getAttribute('data-lang'));setLang(b.getAttribute('data-lang'));});
var last=null;
function spy(){
  var secs=document.querySelectorAll('section.cat'),tabs=document.querySelectorAll('#tabs a'),on=0,i;
  for(i=0;i<secs.length;i++)if(secs[i].getBoundingClientRect().top<120)on=i;
  for(i=0;i<tabs.length;i++)tabs[i].classList.toggle('on',i===on);
  var a=tabs[on];if(a&&a!==last){last=a;a.parentNode.scrollTo({left:a.offsetLeft-14,behavior:'smooth'});}
  var f=document.getElementById('fab'),act=document.querySelector('.actions');
  if(f&&act)f.classList.toggle('hide',act.getBoundingClientRect().bottom>0);
}
addEventListener('scroll',spy,{passive:true});
var first=pick();if(first!==lang)setLang(first);else status();
spy();setInterval(status,60000);
})();
</script>
`;

    return `<!DOCTYPE html>
<html lang="${HTML_LANG[lang]}" data-theme="${theme}" data-font="${font}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
${menu.isSample ? '<meta name="robots" content="noindex">\n' : ''}<title>${e(name)} · ${e(UI[lang].title)}</title>
<meta name="description" content="${e(name)}${menu.tagline ? ' · ' + e(menu.tagline) : ''}">
<meta name="theme-color" content="${BG[theme]}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=${FONT_URL[font]}&amp;family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,700&amp;display=swap" rel="stylesheet">
<style>
:root{--bg:#131210;--surface:#1d1b18;--line:rgba(243,237,225,.09);--ink:#f3ede1;--muted:#b3a993;--leaf:#8fae63;--hot:#ef7b5d;
--accent:${accent};--accent-ink:${accentInk};--on-accent:${onAccent(accent)};--title:"${FONTS[font]}";--h1:54px;--h2:38px;--h3:22px}
[data-theme=claro]{--bg:#f6f1e7;--surface:#fffaf1;--line:rgba(42,38,32,.1);--ink:#24201b;--muted:#6f6657;--leaf:#4d6534;--hot:#b8452b}
[data-font=clasica],[data-font=redonda]{--h1:42px;--h2:31px;--h3:19px}
*{box-sizing:border-box;min-width:0}
html{scroll-behavior:smooth;scroll-padding-top:62px;-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 "DM Sans",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased}
a{color:inherit}
.ttl{font-family:var(--title),"Arial Narrow",Georgia,sans-serif;overflow-wrap:anywhere}
[data-font=condensada] .ttl{text-transform:uppercase;letter-spacing:.02em}
.proposal{background:var(--accent);color:var(--on-accent);font-size:12.5px;font-weight:700;text-align:center;padding:7px 12px}
.hero{position:relative;display:flex;flex-direction:column;justify-content:flex-end;padding:64px 20px 22px;isolation:isolate;overflow:hidden}
.hero.photo{min-height:min(70vh,580px)}
.hero>img.cover{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2}
.hero.photo::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,rgba(0,0,0,.35) 0%,rgba(0,0,0,.05) 30%,rgba(0,0,0,.25) 52%,var(--bg) 97%)}
[data-theme=claro] .hero.photo::after{background:linear-gradient(180deg,rgba(0,0,0,.35) 0%,rgba(0,0,0,.05) 30%,rgba(246,241,231,.55) 62%,var(--bg) 96%)}
.hero.plain{background:var(--accent);color:var(--on-accent)}
.hero.plain .brand p{color:inherit;opacity:.8}
.hero.plain .zig{color:currentColor;opacity:.7}
.langs{position:absolute;top:14px;right:14px;display:flex;background:rgba(0,0,0,.45);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);border-radius:999px;padding:3px}
.langs button{all:unset;cursor:pointer;color:#fff;font-weight:700;font-size:13px;padding:6px 11px;border-radius:999px}
.langs button[aria-pressed=true]{background:#fff;color:#111}
.brand{display:flex;align-items:center;gap:14px}
.brand img{width:74px;height:74px;border-radius:50%;object-fit:cover;flex:none;background:#fff;box-shadow:0 6px 20px rgba(0,0,0,.35);border:2px solid rgba(255,255,255,.9)}
.brand h1{margin:0;font-size:var(--h1);line-height:.95;font-weight:700}
.brand p{margin:4px 0 0;color:var(--muted);font-size:14px;font-weight:500}
.zig{display:block;width:92px;height:12px;color:var(--accent-ink);margin:14px 0 0}
.status{display:inline-flex;align-items:center;gap:8px;margin-top:16px;font-size:14px;font-weight:700;color:var(--ink);background:var(--surface);border:1px solid var(--line);padding:7px 13px;border-radius:999px}
.status[hidden]{display:none}
.status i{width:8px;height:8px;border-radius:50%;background:#3ccf6e;box-shadow:0 0 0 4px rgba(60,207,110,.18)}
.status.closed i{background:#e2574c;box-shadow:0 0 0 4px rgba(226,87,76,.18)}
.actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
.actions:empty{display:none}
.actions a{flex:0 0 auto;display:flex;align-items:center;justify-content:center;gap:7px;text-decoration:none;font-weight:700;font-size:14.5px;padding:12px 14px;border-radius:14px;color:var(--ink);background:var(--surface);border:1px solid var(--line);white-space:nowrap}
.actions a.wa{flex:1 0 auto;background:#1fae55;border-color:#1fae55;color:#fff}
.actions a[href="#visit"]{flex:1 0 auto}
.actions a.ig{width:48px;padding:12px 0}
.actions svg{width:18px;height:18px;flex:none}
.tabs{position:sticky;top:0;z-index:5;background:var(--bg);background:color-mix(in srgb,var(--bg) 88%,transparent);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border-bottom:1px solid var(--line)}
.tabs div{display:flex;gap:6px;overflow-x:auto;padding:10px 14px;scrollbar-width:none}
.tabs div::-webkit-scrollbar{display:none}
.tabs a{flex:none;text-decoration:none;font-family:var(--title),sans-serif;font-weight:600;font-size:17px;padding:6px 14px;border-radius:999px;color:var(--muted)}
[data-font=condensada] .tabs a{text-transform:uppercase;letter-spacing:.03em}
[data-font=clasica] .tabs a,[data-font=redonda] .tabs a{font-size:15px}
.tabs a.on{background:var(--accent);color:var(--on-accent)}
main{max-width:680px;margin:0 auto;padding:6px 20px 40px}
section.cat{padding-top:26px}
section.cat>header h2,.visit h2{margin:0;font-size:var(--h2);line-height:1;font-weight:700;color:var(--accent-ink)}
section.cat>header .zig{margin-top:8px}
.items{margin-top:8px}
.it{display:flex;gap:14px;padding:16px 0;border-bottom:1px solid var(--line)}
.it:last-child{border-bottom:0}
.it .tx{flex:1}
.it h3{margin:0;font-size:var(--h3);line-height:1.15;font-weight:600;display:flex;align-items:baseline;gap:10px}
.it h3 .pr{margin-left:auto;flex:none;font-family:"DM Sans",sans-serif;font-size:16px;font-weight:700;color:var(--accent-ink);letter-spacing:0;text-transform:none}
.it p{margin:5px 0 0;color:var(--muted);font-size:14.5px;line-height:1.45}
.it img{width:96px;height:96px;border-radius:16px;object-fit:cover;flex:none;order:2}
.tags{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.tag{font-size:11.5px;font-weight:700;padding:3px 9px;border-radius:999px;border:1px solid currentColor;line-height:1.3}
.tag.casa{color:var(--accent-ink)}
.tag.veg,.tag.sintacc{color:var(--leaf)}
.tag.picante{color:var(--hot)}
.tag.nuevo{color:var(--ink);opacity:.85}
.empty{text-align:center;color:var(--muted);padding:40px 0}
.visit{margin-top:44px}
.place,.hours{margin-top:14px;background:var(--surface);border:1px solid var(--line);border-radius:20px;overflow:hidden}
.place img{display:block;width:100%;height:150px;object-fit:cover}
.place .in{padding:16px}
.place h3{margin:0 0 6px;font-size:24px;line-height:1}
.place p{margin:0 0 12px;color:var(--muted);font-size:14.5px}
.place a{display:inline-flex;align-items:center;gap:6px;font-weight:700;font-size:14px;text-decoration:none;color:var(--accent-ink)}
.hours{padding:16px}
.hours h3{margin:0 0 6px;font-size:22px}
.hours div{display:flex;justify-content:space-between;gap:12px;padding:7px 0;border-top:1px solid var(--line);font-size:14.5px}
.hours div:first-of-type{border-top:0}
.hours span:last-child{color:var(--muted);text-align:right}
.hours p{margin:0;color:var(--muted);font-size:14.5px;white-space:pre-line}
footer{text-align:center;color:var(--muted);font-size:13px;padding:34px 20px 110px}
footer b{color:var(--ink)}
.fab{position:fixed;right:16px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:6;display:flex;align-items:center;gap:8px;background:#1fae55;color:#fff;text-decoration:none;font-weight:700;font-size:15px;padding:13px 18px;border-radius:999px;box-shadow:0 10px 30px rgba(0,0,0,.35);transition:transform .25s,opacity .25s}
.fab svg{width:20px;height:20px}
.fab.hide{transform:translateY(120%);opacity:0;pointer-events:none}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}.fab{transition:none}}
</style>
</head>
<body>
${menu.isSample ? `<div class="proposal">Propuesta de carta digital para ${e(name)} · ${agency}</div>\n` : ''}<header class="hero ${cover ? 'photo' : 'plain'}">
${cover ? `<img class="cover" src="${e(cover)}" alt="">` : ''}${langBtns}
<div class="brand">${logo ? `<img src="${e(logo)}" alt="">` : ''}<div><h1 class="ttl">${e(name)}</h1>${tagline}</div></div>
${ZIG}
${sched ? '<div><span class="status" id="status" hidden><i></i><span></span></span></div>' : ''}
<div class="actions">${actions}</div>
</header>
${tabs ? `<nav class="tabs" aria-label="Secciones"><div id="tabs">${tabs}</div></nav>` : ''}
<main>${sections}${empty}${visit}
</main>
<footer>${footer}</footer>
${fab}
${opts.preview ? '' : scripts}</body>
</html>`;
  }

  return { renderMenuHtml, instagramUrl };
});
