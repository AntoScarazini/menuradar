/* CSV para Excel en español (separador ;) */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.MR = root.MR || {}; Object.assign(root.MR, api); }
})(typeof self !== 'undefined' ? self : this, function () {
  function cell(v) {
    let s = v == null ? '' : String(v);
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }
  function toCsv(headers, rows) {
    return '﻿' + [headers.join(';'), ...rows.map(r => r.map(cell).join(';'))].join('\r\n') + '\r\n';
  }
  return { toCsv };
});
