/* =========================================================
   Generador de PDF mínimo, sin librerías externas
   (funciona abriendo la app sin internet).
   Usa las fuentes estándar Helvetica con codificación WinAnsi,
   que incluye tildes, ñ y los signos usados en español.
   ========================================================= */
const PDF = (() => {
  // Anchos de Helvetica (caracteres 32 a 126), en milésimas del tamaño de letra
  const HW = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
    1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
    333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
  const WIN = { '–': 0x96, '—': 0x97, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '€': 0x80 };
  const REPL = { '→': '->', '←': '<-', '≈': '~', '≤': '<=', '≥': '>=', '✔': '', '⚠': '!', '⛔': '!', ' ': ' ', ' ': ' ', ' ': ' ', '\n': ' ', '\t': ' ' };
  const NAVY = [15, 42, 68], AMBER = [245, 179, 1], INK = [30, 41, 59], GREY = [100, 116, 139], LINE = [214, 222, 232], ZEBRA = [246, 248, 251];

  // Convierte un texto a caracteres WinAnsi (todos con código < 256)
  function clean(s) {
    let out = '';
    for (const ch of String(s ?? '')) {
      const r = REPL[ch];
      if (r !== undefined) { out += r; continue; }
      const c = ch.charCodeAt(0);
      if (WIN[ch]) out += String.fromCharCode(WIN[ch]);
      else if (c >= 32 && c < 127) out += ch;
      else if (c >= 160 && c < 256) out += ch;
    }
    return out;
  }
  function charW(c) {
    if (c >= 32 && c < 127) return HW[c - 32];
    if (c === 0x97 || c === 0x85 || c === 0x80) return 1000;
    if (c === 0x96) return 556;
    if (c === 0x91 || c === 0x92) return 222;
    if (c === 0x93 || c === 0x94) return 333;
    if (c === 0x95) return 350;
    const base = String.fromCharCode(c).normalize('NFD').charCodeAt(0);
    return base >= 32 && base < 127 ? HW[base - 32] : 556;
  }
  function width(s, size, bold) {
    let w = 0;
    for (let i = 0; i < s.length; i++) w += charW(s.charCodeAt(i));
    return w * size / 1000 * (bold ? 1.07 : 1);
  }
  function fit(s, size, bold, maxW) {
    if (width(s, size, bold) <= maxW) return s;
    const ell = String.fromCharCode(0x85);
    while (s.length && width(s + ell, size, bold) > maxW) s = s.slice(0, -1);
    return s + ell;
  }
  function wrap(s, size, bold, maxW) {
    const out = []; let line = '';
    s.split(' ').forEach(w => {
      const t = line ? line + ' ' + w : w;
      if (width(t, size, bold) > maxW && line) { out.push(line); line = w; } else line = t;
    });
    if (line) out.push(line);
    return out.map(l => fit(l, size, bold, maxW));
  }
  const esc = s => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const col = c => c.map(v => (v / 255).toFixed(3)).join(' ');
  const n2 = v => Number(v).toFixed(2);

  class Doc {
    constructor(title, subtitle) {
      this.W = 842; this.H = 595; this.M = 36; // A4 horizontal, en puntos
      this.title = title; this.subtitle = subtitle; this.pages = [];
      this.newPage(true);
    }
    get avail() { return this.W - this.M * 2; }
    newPage(first) {
      this.ops = []; this.pages.push(this.ops);
      if (first) {
        this.rect(0, 0, this.W, 72, NAVY);
        this.rect(0, 72, this.W, 3, AMBER);
        this.text(this.M, 36, this.title, 18, { bold: true, color: [255, 255, 255] });
        if (this.subtitle) this.text(this.M, 56, this.subtitle, 10, { color: AMBER });
        this.text(this.W - this.M, 36, DB.cfg.club || '', 11, { bold: true, color: [255, 255, 255], align: 'r' });
        this.text(this.W - this.M, 56, 'Gestión de flota · ' + (DB.cfg.aerodromo || ''), 9, { color: [169, 192, 218], align: 'r' });
        this.y = 96;
      } else {
        this.text(this.M, this.M, this.title, 9, { bold: true, color: NAVY });
        if (this.subtitle) this.text(this.W - this.M, this.M, this.subtitle, 8, { color: GREY, align: 'r' });
        this.line(this.M, this.M + 6, this.W - this.M, this.M + 6, LINE);
        this.y = this.M + 20;
      }
    }
    rect(x, y, w, h, c) { this.ops.push(`${col(c)} rg ${n2(x)} ${n2(this.H - y - h)} ${n2(w)} ${n2(h)} re f`); }
    line(x1, y1, x2, y2, c, lw = 0.6) { this.ops.push(`${col(c)} RG ${lw} w ${n2(x1)} ${n2(this.H - y1)} m ${n2(x2)} ${n2(this.H - y2)} l S`); }
    // y es la línea base del texto, medida desde arriba
    text(x, y, s, size = 9, o = {}) {
      s = clean(s);
      if (o.maxW) s = fit(s, size, o.bold, o.maxW);
      if (!s) return;
      if (o.align === 'r') x -= width(s, size, o.bold);
      if (o.align === 'c') x -= width(s, size, o.bold) / 2;
      this.ops.push(`BT /F${o.bold ? 2 : 1} ${size} Tf ${col(o.color || INK)} rg ${n2(x)} ${n2(this.H - y)} Td (${esc(s)}) Tj ET`);
    }
    ensure(h) {
      if (this.y + h > this.H - this.M - 16) { this.newPage(false); return true; }
      return false;
    }
    h2(t) {
      this.ensure(60);
      this.y += 8;
      this.text(this.M, this.y + 12, t, 12, { bold: true, color: NAVY });
      this.rect(this.M, this.y + 17, 40, 2, AMBER);
      this.y += 28;
    }
    para(t, size = 8.5, color = GREY) {
      const words = clean(t).split(' ');
      let line = '';
      const flush = () => { this.ensure(size + 4); this.text(this.M, this.y + size, line, size, { color }); this.y += size + 4; line = ''; };
      words.forEach(w => { const tryL = line ? line + ' ' + w : w; if (width(tryL, size) > this.avail && line) { flush(); line = w; } else line = tryL; });
      if (line) flush();
      this.y += 4;
    }
    // Recuadros con cifras clave: [[etiqueta, valor], ...]
    kpis(items) {
      const per = Math.min(items.length, 6), gap = 10, h = 44;
      const w = (this.avail - gap * (per - 1)) / per;
      for (let i = 0; i < items.length; i += per) {
        this.ensure(h + 8);
        items.slice(i, i + per).forEach(([l, v], j) => {
          const x = this.M + j * (w + gap);
          this.rect(x, this.y, w, h, ZEBRA);
          this.rect(x, this.y, 3, h, AMBER);
          this.text(x + 10, this.y + 15, String(l).toUpperCase(), 7, { bold: true, color: GREY, maxW: w - 14 });
          this.text(x + 10, this.y + 34, v, 13, { bold: true, color: NAVY, maxW: w - 14 });
        });
        this.y += h + 8;
      }
      this.y += 4;
    }
    // cols: [{ t: título, w: ancho relativo, a: 'r' para alinear a la derecha, wrap: true para texto en varias líneas }]
    table(cols, rows, opts = {}) {
      if (!rows.length) { this.para(opts.empty || 'Sin registros en el período.'); return; }
      const size = opts.size || 7.5, rh = size + 7.5, lh = size + 2.5;
      const tw = cols.reduce((t, c) => t + (c.w || 1), 0);
      const ws = cols.map(c => (c.w || 1) / tw * this.avail);
      const head = () => {
        this.rect(this.M, this.y, this.avail, rh + 2, NAVY);
        let x = this.M;
        cols.forEach((c, i) => {
          this.text(c.a === 'r' ? x + ws[i] - 4 : x + 4, this.y + rh - 2.5, c.t, size, { bold: true, color: [255, 255, 255], align: c.a === 'r' ? 'r' : '', maxW: ws[i] - 8 });
          x += ws[i];
        });
        this.y += rh + 2;
      };
      this.ensure(rh * 3); head();
      const all = rows.map(r => ({ r, bold: false })).concat(opts.total ? [{ r: opts.total, bold: true }] : []);
      all.forEach(({ r, bold }, k) => {
        const cells = cols.map((c, i) => { const v = clean(r[i] == null ? '' : String(r[i])); return c.wrap ? wrap(v, size, bold, ws[i] - 8) : [v]; });
        const h = rh + (Math.max(1, ...cells.map(l => l.length)) - 1) * lh;
        if (this.ensure(h)) head();
        if (bold) this.line(this.M, this.y, this.M + this.avail, this.y, NAVY, 1);
        else if (k % 2) this.rect(this.M, this.y, this.avail, h, ZEBRA);
        let x = this.M;
        cols.forEach((c, i) => {
          cells[i].forEach((v, j) => this.text(c.a === 'r' ? x + ws[i] - 4 : x + 4, this.y + rh - 4 + j * lh, v, size, { bold, color: bold ? NAVY : INK, align: c.a === 'r' ? 'r' : '', maxW: ws[i] - 8 }));
          x += ws[i];
        });
        this.y += h;
      });
      this.line(this.M, this.y, this.M + this.avail, this.y, LINE);
      this.y += 12;
    }
    save(filename) {
      const N = this.pages.length, stamp = `Generado el ${U.fmtDT(U.isoDT(new Date()))}`;
      this.pages.forEach((ops, i) => {
        this.ops = ops;
        this.line(this.M, this.H - 26, this.W - this.M, this.H - 26, LINE);
        this.text(this.M, this.H - 14, `${DB.cfg.club || ''} · ${stamp}`, 7.5, { color: GREY });
        this.text(this.W - this.M, this.H - 14, `Página ${i + 1} de ${N}`, 7.5, { color: GREY, align: 'r' });
      });
      const objs = [];
      const add = s => { objs.push(s); return objs.length; };
      add('<< /Type /Catalog /Pages 2 0 R >>');
      add(''); // Pages, se completa al final
      add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
      add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
      const info = add(`<< /Title (${esc(clean(this.title))}) /Producer (${esc(clean(DB.cfg.club || 'Gestión de flota'))}) >>`);
      const kids = this.pages.map(ops => {
        const stream = ops.join('\n');
        const c = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
        return add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${this.W} ${this.H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${c} 0 R >>`);
      });
      objs[1] = `<< /Type /Pages /Kids [${kids.map(k => k + ' 0 R').join(' ')}] /Count ${kids.length} >>`;
      let out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
      const offs = objs.map((o, i) => { const off = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return off; });
      const xref = out.length;
      out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
      out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF`;
      const bytes = new Uint8Array(out.length);
      for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
      a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }
  }
  return { Doc };
})();
