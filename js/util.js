/* =========================================================
   Utilidades generales — Club Aéreo de Curacaví · Gestión de Flota
   ========================================================= */
const U = {
  uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); },

  esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },

  pad(n) { return String(n).padStart(2, '0'); },

  /* Fechas: se guardan como 'YYYY-MM-DD' o 'YYYY-MM-DDTHH:MM' en hora local */
  parse(s) {
    if (!s) return null;
    if (s instanceof Date) return s;
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return new Date(s + 'T00:00');
    return new Date(s);
  },
  isoDate(d) { d = U.parse(d) || new Date(); return `${d.getFullYear()}-${U.pad(d.getMonth() + 1)}-${U.pad(d.getDate())}`; },
  isoDT(d) { d = U.parse(d) || new Date(); return `${U.isoDate(d)}T${U.pad(d.getHours())}:${U.pad(d.getMinutes())}`; },
  today() { return U.isoDate(new Date()); },
  fmtDate(s) { const d = U.parse(s); return d ? `${U.pad(d.getDate())}-${U.pad(d.getMonth() + 1)}-${d.getFullYear()}` : '—'; },
  fmtTime(s) { const d = U.parse(s); return d ? `${U.pad(d.getHours())}:${U.pad(d.getMinutes())}` : ''; },
  fmtDT(s) { return s ? `${U.fmtDate(s)} ${U.fmtTime(s)}` : '—'; },
  dayName(d) { return ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'][U.parse(d).getDay()]; },
  monthName(m) { return ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'][m]; },
  addDays(s, n) { const d = new Date(U.parse(s)); d.setDate(d.getDate() + n); return d; },
  addMonths(s, n) { const d = new Date(U.parse(s)); d.setMonth(d.getMonth() + n); return d; },
  daysBetween(a, b) { return Math.round((U.parse(b) - U.parse(a)) / 86400000); },
  daysUntil(s) { return U.daysBetween(U.today(), U.isoDate(s)); },
  startOfWeek(s) { const d = new Date(U.parse(s)); const dow = (d.getDay() + 6) % 7; d.setDate(d.getDate() - dow); d.setHours(0, 0, 0, 0); return d; },

  /* Números */
  num(n, dec = 1) { return (Number(n) || 0).toLocaleString('es-CL', { minimumFractionDigits: dec, maximumFractionDigits: dec }); },
  int(n) { return Math.round(Number(n) || 0).toLocaleString('es-CL'); },
  money(n) { const v = Math.round(Number(n) || 0); return (v < 0 ? '-$' : '$') + Math.abs(v).toLocaleString('es-CL'); },
  round(n, d = 1) { const f = Math.pow(10, d); return Math.round((Number(n) || 0) * f) / f; },
  L2G(l) { return (Number(l) || 0) / 3.78541; },

  /* Descargas */
  download(text, filename, mime = 'text/plain') {
    const blob = new Blob([text], { type: mime + ';charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  csv(rows, filename) {
    const txt = rows.map(r => r.map(v => {
      v = v == null ? '' : String(v);
      return /[";\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
    }).join(';')).join('\n');
    U.download('﻿' + txt, filename, 'text/csv');
  },

  /* SHA-256 en JS puro (funciona también abriendo el archivo localmente) */
  sha256(ascii) {
    function rr(v, a) { return (v >>> a) | (v << (32 - a)); }
    const mp = Math.pow, maxWord = mp(2, 32);
    let result = '', words = [], i, j;
    const str = unescape(encodeURIComponent(ascii));
    const bitLen = str.length * 8;
    const hash = [], k = [];
    let primeCounter = 0;
    const isComposite = {};
    for (let c = 2; primeCounter < 64; c++) {
      if (!isComposite[c]) {
        for (i = 0; i < 313; i += c) isComposite[i] = c;
        hash[primeCounter] = (mp(c, .5) * maxWord) | 0;
        k[primeCounter++] = (mp(c, 1 / 3) * maxWord) | 0;
      }
    }
    let s = str + '\x80';
    while (s.length % 64 - 56) s += '\x00';
    for (i = 0; i < s.length; i++) {
      j = s.charCodeAt(i);
      words[i >> 2] |= j << ((3 - i) % 4) * 8;
    }
    words[words.length] = ((bitLen / maxWord) | 0);
    words[words.length] = (bitLen);
    let H = hash.slice(0, 8);
    for (j = 0; j < words.length;) {
      const w = words.slice(j, j += 16);
      const oldHash = H;
      H = H.slice(0, 8);
      for (i = 0; i < 64; i++) {
        const w15 = w[i - 15], w2 = w[i - 2];
        const a = H[0], e = H[4];
        const t1 = H[7] + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & H[5]) ^ ((~e) & H[6])) + k[i] +
          (w[i] = (i < 16) ? w[i] : (w[i - 16] + (rr(w15, 7) ^ rr(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (rr(w2, 17) ^ rr(w2, 19) ^ (w2 >>> 10))) | 0);
        const t2 = (rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & H[1]) ^ (a & H[2]) ^ (H[1] & H[2]));
        H = [(t1 + t2) | 0].concat(H);
        H[4] = (H[4] + t1) | 0;
        H.length = 8;
      }
      for (i = 0; i < 8; i++) H[i] = (H[i] + oldHash[i]) | 0;
    }
    for (i = 0; i < 8; i++) for (j = 3; j + 1; j--) {
      const b = (H[i] >> (j * 8)) & 255;
      result += ((b < 16) ? 0 : '') + b.toString(16);
    }
    return result;
  },

  /* Generador pseudoaleatorio con semilla (datos de demostración reproducibles) */
  rng(seed) {
    let s = seed >>> 0;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }
};
