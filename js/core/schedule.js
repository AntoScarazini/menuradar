/* Horarios: leer "12-15, 19-23:30", saber si está abierto ahora y armar la tabla. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.MR = root.MR || {}; Object.assign(root.MR, api); }
})(typeof self !== 'undefined' ? self : this, function () {
  const TIME = '(\\d{1,2})(?:[:.](\\d{2}))?\\s*(?:hs|hrs|h)?';
  const RANGE = new RegExp(`^${TIME}\\s*(?:-|a)\\s*${TIME}$`);

  /* Franjas del día en minutos desde las 00:00. [] = cerrado; null = no se entiende. */
  function parseDay(text) {
    const s = String(text || '').toLowerCase().replace(/[–—]/g, '-').trim();
    if (!s) return [];
    const out = [];
    for (const raw of s.split(/,|;|\by\b/)) {
      const part = raw.trim();
      if (!part) continue;
      const m = part.match(RANGE);
      if (!m) return null;
      const h1 = Number(m[1]), m1 = Number(m[2] || 0), h2 = Number(m[3]), m2 = Number(m[4] || 0);
      if (h1 > 23 || h2 > 24 || m1 > 59 || m2 > 59 || (h2 === 24 && m2)) return null;
      const start = h1 * 60 + m1;
      let end = h2 * 60 + m2;
      if (end <= start) end += 1440;
      out.push([start, end]);
    }
    return out.sort((a, b) => a[0] - b[0]);
  }

  /* Estado en un momento dado. days: 7 días (0 = domingo). Sin código de afuera: se embebe en la carta. */
  function statusAt(days, now) {
    const today = days[now.day];
    if (!today) return null;
    const prev = days[(now.day + 6) % 7] || [];
    for (const r of prev) if (r[1] > 1440 && now.min < r[1] - 1440) return { open: true, until: r[1] - 1440 };
    for (const r of today) if (now.min >= r[0] && now.min < r[1]) return { open: true, until: r[1] };
    for (const r of today) if (r[0] > now.min) return { open: false, opensAt: r[0], tomorrow: false };
    for (let k = 1; k <= 7; k++) {
      const d = days[(now.day + k) % 7];
      if (d && d.length) return k === 1
        ? { open: false, opensAt: d[0][0], tomorrow: true }
        : { open: false, opensAt: d[0][0], tomorrow: false, onDay: (now.day + k) % 7 };
    }
    return null;
  }

  /* Día de la semana y minuto actuales en la zona horaria del negocio. Sin código de afuera: se embebe. */
  function localNow(timeZone, date) {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' })
      .formatToParts(date || new Date());
    const get = t => (parts.find(x => x.type === t) || {}).value;
    return { day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday')), min: (Number(get('hour')) % 24) * 60 + Number(get('minute')) };
  }

  /* Días seguidos con el mismo horario, de lunes a sábado; el domingo se suma al grupo con el que coincide. */
  function groupDays(days) {
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const groups = [];
    let cur = null;
    for (const d of [1, 2, 3, 4, 5, 6]) {
      const r = days[d];
      if (r == null) { cur = null; continue; }
      if (cur && same(cur.ranges, r) && cur.days[cur.days.length - 1] === d - 1) cur.days.push(d);
      else groups.push(cur = { days: [d], ranges: r });
    }
    const sun = days[0];
    if (sun != null) {
      const first = groups[0], last = groups[groups.length - 1];
      if (first && first.days[0] === 1 && same(first.ranges, sun)) first.days.unshift(0);
      else if (last && last.days[last.days.length - 1] === 6 && same(last.ranges, sun)) last.days.push(0);
      else groups.push({ days: [0], ranges: sun });
    }
    return groups;
  }

  function clock(min) {
    const h = Math.floor(min / 60) % 24, m = min % 60;
    return (h < 10 ? '0' + h : String(h)) + (m ? ':' + String(m).padStart(2, '0') : '');
  }

  function formatRanges(ranges) {
    return ranges.map(([a, b]) => clock(a) + '–' + clock(b)).join(' · ') + ' h';
  }

  return { parseDay, statusAt, localNow, groupDays, formatRanges, clock };
});
