/* =========================================================
   Gráficos simples en canvas (sin librerías externas)
   ========================================================= */
const Charts = {
  setup(canvas) {
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth || 600, h = canvas.clientHeight || 260;
    canvas.width = w * dpr; canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    const css = getComputedStyle(document.documentElement);
    return { ctx, w, h, ink: css.getPropertyValue('--ink-2').trim() || '#556', grid: css.getPropertyValue('--line').trim() || '#e3e8ef' };
  },

  niceMax(v) {
    if (v <= 0) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    const n = v / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
  },

  /* opts: {labels:[], series:[{name,color,values:[]}], stacked:bool, fmt:fn, ref:{value,label}} */
  bar(canvas, opts) {
    if (!canvas) return;
    const { ctx, w, h, ink, grid } = this.setup(canvas);
    const fmt = opts.fmt || (v => U.num(v, 0));
    const L = 52, Rr = 12, T = opts.series.length > 1 ? 30 : 14, B = 36;
    const n = opts.labels.length;
    const totals = opts.labels.map((_, i) => opts.stacked
      ? opts.series.reduce((s, se) => s + (se.values[i] || 0), 0)
      : Math.max(...opts.series.map(se => se.values[i] || 0)));
    const max = this.niceMax(Math.max(...totals, opts.ref ? opts.ref.value : 0) * 1.05);
    const ph = h - T - B, pw = w - L - Rr;
    ctx.font = '11px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    for (let i = 0; i <= 4; i++) {
      const y = T + ph - ph * i / 4;
      ctx.strokeStyle = grid; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(w - Rr, y); ctx.stroke();
      ctx.fillStyle = ink; ctx.textAlign = 'right'; ctx.fillText(fmt(max * i / 4), L - 6, y);
    }
    const slot = pw / Math.max(n, 1);
    const groupW = Math.min(slot * 0.72, 64);
    const ns = opts.stacked ? 1 : opts.series.length;
    const bw = groupW / ns;
    opts.labels.forEach((lab, i) => {
      const x0 = L + slot * i + (slot - groupW) / 2;
      let acc = 0;
      opts.series.forEach((se, k) => {
        const v = se.values[i] || 0;
        const bh = ph * v / max;
        ctx.fillStyle = se.color;
        if (opts.stacked) { ctx.fillRect(x0, T + ph - acc - bh, groupW, bh); acc += bh; }
        else { this.rrect(ctx, x0 + k * bw + 1, T + ph - bh, bw - 2, bh, 3); }
      });
      ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillText(lab, L + slot * i + slot / 2, T + ph + 8);
      ctx.textBaseline = 'middle';
    });
    if (opts.ref) {
      const y = T + ph - ph * opts.ref.value / max;
      ctx.setLineDash([5, 4]); ctx.strokeStyle = '#c0392b'; ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(w - Rr, y); ctx.stroke(); ctx.setLineDash([]);
    }
    this.legend(ctx, opts.series, L, 12, ink);
  },

  /* Barras horizontales: items [{label, value, color, ref}] */
  hbar(canvas, items, fmt = v => U.num(v)) {
    if (!canvas) return;
    const { ctx, w, h, ink, grid } = this.setup(canvas);
    const L = 110, Rr = 60, T = 8;
    const rowH = Math.min(30, (h - T * 2) / Math.max(items.length, 1));
    const max = this.niceMax(Math.max(...items.map(i => Math.max(i.value, i.ref || 0)), 0.1));
    ctx.font = '12px system-ui, sans-serif'; ctx.textBaseline = 'middle';
    items.forEach((it, i) => {
      const y = T + i * rowH;
      const bw = (w - L - Rr) * it.value / max;
      ctx.fillStyle = ink; ctx.textAlign = 'right'; ctx.fillText(it.label, L - 8, y + rowH / 2);
      ctx.fillStyle = grid; this.rrect(ctx, L, y + rowH * 0.2, w - L - Rr, rowH * 0.6, 4);
      ctx.fillStyle = it.color || '#2f80ed'; this.rrect(ctx, L, y + rowH * 0.2, Math.max(bw, 2), rowH * 0.6, 4);
      if (it.ref) {
        const rx = L + (w - L - Rr) * it.ref / max;
        ctx.strokeStyle = '#111'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(rx, y + rowH * 0.1); ctx.lineTo(rx, y + rowH * 0.9); ctx.stroke(); ctx.lineWidth = 1;
      }
      ctx.fillStyle = ink; ctx.textAlign = 'left'; ctx.fillText(fmt(it.value), L + Math.max(bw, 2) + 6, y + rowH / 2);
    });
  },

  /* Línea: {labels, series:[{name,color,values}], fmt, ref:{value}} */
  line(canvas, opts) {
    if (!canvas) return;
    const { ctx, w, h, ink, grid } = this.setup(canvas);
    const fmt = opts.fmt || (v => U.num(v));
    const L = 52, Rr = 14, T = opts.series.length > 1 || opts.ref ? 30 : 14, B = 36;
    const all = opts.series.flatMap(s => s.values.filter(v => v != null));
    if (opts.ref) all.push(opts.ref.value);
    const max = this.niceMax(Math.max(...all, 0.1) * 1.1);
    const ph = h - T - B, pw = w - L - Rr, n = opts.labels.length;
    ctx.font = '11px system-ui, sans-serif';
    for (let i = 0; i <= 4; i++) {
      const y = T + ph - ph * i / 4;
      ctx.strokeStyle = grid; ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(w - Rr, y); ctx.stroke();
      ctx.fillStyle = ink; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText(fmt(max * i / 4), L - 6, y);
    }
    const X = i => L + (n <= 1 ? pw / 2 : pw * i / (n - 1));
    const step = Math.ceil(n / 10);
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    opts.labels.forEach((lab, i) => { if (i % step === 0) { ctx.fillStyle = ink; ctx.fillText(lab, X(i), T + ph + 8); } });
    if (opts.ref) {
      const y = T + ph - ph * opts.ref.value / max;
      ctx.setLineDash([5, 4]); ctx.strokeStyle = '#c0392b'; ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(w - Rr, y); ctx.stroke(); ctx.setLineDash([]);
    }
    opts.series.forEach(se => {
      ctx.strokeStyle = se.color; ctx.lineWidth = 2; ctx.beginPath();
      let started = false;
      se.values.forEach((v, i) => {
        if (v == null) return;
        const y = T + ph - ph * v / max;
        if (!started) { ctx.moveTo(X(i), y); started = true; } else ctx.lineTo(X(i), y);
      });
      ctx.stroke(); ctx.lineWidth = 1;
      ctx.fillStyle = se.color;
      se.values.forEach((v, i) => { if (v != null) { ctx.beginPath(); ctx.arc(X(i), T + ph - ph * v / max, 2.8, 0, 7); ctx.fill(); } });
    });
    const leg = [...opts.series];
    if (opts.ref) leg.push({ name: opts.ref.label, color: '#c0392b' });
    this.legend(ctx, leg, L, 12, ink);
  },

  legend(ctx, series, x, y, ink) {
    if (series.length < 2) return;
    ctx.font = '11px system-ui, sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    series.forEach(se => {
      ctx.fillStyle = se.color; this.rrect(ctx, x, y - 5, 10, 10, 2);
      ctx.fillStyle = ink; ctx.fillText(se.name, x + 14, y);
      x += ctx.measureText(se.name).width + 30;
    });
  },

  rrect(ctx, x, y, w, h, r) {
    if (h <= 0 || w <= 0) return;
    r = Math.min(r, h / 2, w / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); ctx.fill();
  }
};
