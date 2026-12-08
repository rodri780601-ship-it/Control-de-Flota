/* =========================================================
   Núcleo de la aplicación: sesión, navegación, modales, formularios
   ========================================================= */
const NAV = [
  { sec: 'Operación' },
  { r: 'panel', ico: '◎', t: 'Panel', roles: ['admin', 'mecanico', 'piloto'] },
  { r: 'vuelos', ico: '✈', t: 'Bitácora de vuelos', roles: ['admin', 'mecanico', 'piloto'] },
  { r: 'reservas', ico: '📅', t: 'Reservas', roles: ['admin', 'mecanico', 'piloto'], badge: () => DB.s.reservations.filter(r => r.estado === 'pendiente').length, badgeRoles: ['admin'] },
  { sec: 'Flota' },
  { r: 'aeronaves', ico: '🛩', t: 'Aeronaves', roles: ['admin', 'mecanico', 'piloto'] },
  { r: 'mantenimiento', ico: '🔧', t: 'Mantenimiento', roles: ['admin', 'mecanico', 'piloto'], badge: () => DB.s.squawks.filter(q => q.estado === 'abierta').length, badgeRoles: ['admin', 'mecanico'] },
  { r: 'combustible', ico: '⛽', t: 'Combustible', roles: ['admin', 'mecanico', 'piloto'] },
  { r: 'aceite', ico: '🛢', t: 'Aceite', roles: ['admin', 'mecanico', 'piloto'] },
  { sec: 'Club' },
  { r: 'pilotos', ico: '👥', t: 'Pilotos y usuarios', roles: ['admin'] },
  { r: 'cuentas', ico: '💳', t: 'Cuentas de socios', roles: ['admin'] },
  { r: 'cuenta', ico: '💳', t: 'Mi cuenta', roles: ['piloto'] },
  { r: 'reportes', ico: '📊', t: 'Reportes', roles: ['admin', 'mecanico'] },
  { r: 'avisos', ico: '📣', t: 'Avisos', roles: ['admin', 'mecanico', 'piloto'] },
  { r: 'perfil', ico: '👤', t: 'Mi perfil', roles: ['admin', 'mecanico', 'piloto'] },
  { r: 'config', ico: '⚙', t: 'Configuración', roles: ['admin'] }
];
const ROLE_LABEL = { admin: 'Administrador', mecanico: 'Mantenimiento', piloto: 'Piloto' };
const RES_TIPOS = [['local', 'Vuelo local'], ['travesia', 'Travesía'], ['instruccion', 'Instrucción'], ['chequeo', 'Chequeo / readaptación'], ['otro', 'Otro']];
const RES_ESTADO = { pendiente: 'b-warn', confirmada: 'b-ok', completada: 'b-info', cancelada: '', rechazada: 'b-danger' };
const AC_ESTADOS = [['operativa', 'Operativa'], ['mantenimiento', 'En mantenimiento'], ['fuera_servicio', 'Fuera de servicio']];
const COMB_ORIGEN = [['club', 'Estanque del club'], ['externo_piloto', 'Externo · pagado por el piloto'], ['externo_club', 'Externo · pagado por el club']];
const MANT_TIPOS = [['programado', 'Programado'], ['no_programado', 'No programado'], ['reparacion', 'Reparación']];
const SEVERIDAD = [['menor', 'Menor (no afecta el vuelo)'], ['mayor', 'Mayor (revisar pronto)'], ['grounding', 'Impide el vuelo (aeronave en tierra)']];

const App = {
  me: null,
  route: [],
  ui: { calDate: U.today(), calView: 'semana', calAc: '', resFilter: 'todas', vFilter: {}, acTab: 'resumen', repMeses: 12, fuelAc: '' },
  charts: [],

  init() {
    DB.load();
    this.applyBranding();
    document.addEventListener('click', e => this.onClick(e));
    document.getElementById('loginForm').addEventListener('submit', e => { e.preventDefault(); this.login(e.target); });
    document.querySelectorAll('[data-demo-user]').forEach(tr => tr.addEventListener('click', () => {
      const f = document.getElementById('loginForm');
      f.usuario.value = tr.dataset.demoUser;
      f.pass.value = tr.dataset.demoPass;
      document.getElementById('loginError').textContent = '';
      f.querySelector('button[type="submit"]').focus();
    }));
    document.getElementById('menuBtn').addEventListener('click', () => this.toggleMenu());
    document.getElementById('scrim').addEventListener('click', () => this.toggleMenu(false));
    document.addEventListener('keydown', e => { if (e.key === 'Escape') this.closeModal(); });
    window.addEventListener('hashchange', () => this.render());
    window.addEventListener('resize', () => { clearTimeout(this._rz); this._rz = setTimeout(() => this.drawCharts(), 200); });
    const uid = sessionStorage.getItem('cac_user');
    const u = uid && DB.user(uid);
    if (u && u.activo) this.start(u); else this.showLogin();
    setInterval(() => this.tick(), 30000); this.tick();
  },

  applyBranding() {
    document.querySelectorAll('[data-club-name]').forEach(e => e.textContent = DB.cfg.club);
    document.querySelectorAll('[data-aerodromo]').forEach(e => e.textContent = DB.cfg.aerodromo);
    document.title = 'Gestión de Flota · ' + DB.cfg.club;
  },

  tick() {
    const c = document.getElementById('clock');
    if (c) { const d = new Date(); c.textContent = `${U.fmtDate(d)} ${U.fmtTime(d)} L · ${U.pad(d.getUTCHours())}:${U.pad(d.getUTCMinutes())}Z`; }
  },

  showLogin() {
    document.getElementById('login').classList.remove('hidden');
    document.getElementById('app').classList.add('hidden');
  },
  login(form) {
    const usuario = form.usuario.value.trim().toLowerCase();
    const u = DB.s.users.find(x => x.usuario.toLowerCase() === usuario);
    const err = document.getElementById('loginError');
    if (!u || u.pass !== U.sha256(form.pass.value)) { err.textContent = 'Usuario o contraseña incorrectos.'; return; }
    if (!u.activo) { err.textContent = 'Usuario inactivo. Contacte al administrador.'; return; }
    err.textContent = ''; form.reset();
    sessionStorage.setItem('cac_user', u.id);
    DB.log(u.id, 'Inicio de sesión'); DB.save();
    this.start(u);
  },
  logout() {
    sessionStorage.removeItem('cac_user');
    this.me = null;
    location.hash = '';
    this.showLogin();
  },
  start(u) {
    this.me = u;
    document.getElementById('login').classList.add('hidden');
    document.getElementById('app').classList.remove('hidden');
    const ini = u.nombre.split(' ').map(p => p[0]).slice(0, 2).join('').toUpperCase();
    document.getElementById('userChip').innerHTML = `<div class="avatar">${U.esc(ini)}</div><div><div>${U.esc(u.nombre)}</div><div class="role">${ROLE_LABEL[u.rol]}</div></div>`;
    if (!location.hash) location.hash = '#/panel'; else this.render();
  },

  get isAdmin() { return this.me && this.me.rol === 'admin'; },
  get isMec() { return this.me && this.me.rol === 'mecanico'; },
  get isPilot() { return this.me && this.me.rol === 'piloto'; },
  get canMaint() { return this.isAdmin || this.isMec; },

  toggleMenu(force) {
    const open = force ?? !document.getElementById('sidebar').classList.contains('open');
    document.getElementById('sidebar').classList.toggle('open', open);
    document.getElementById('scrim').classList.toggle('show', open);
  },

  renderNav() {
    const r = this.route[0];
    const items = NAV.filter(n => n.sec || n.roles.includes(this.me.rol));
    document.getElementById('nav').innerHTML = items.map((n, i) => {
      if (n.sec) {
        const next = items[i + 1];
        return next && !next.sec ? `<div class="nav-sec">${n.sec}</div>` : '';
      }
      const active = r === n.r || (r === 'aeronave' && n.r === 'aeronaves');
      const b = n.badge && (!n.badgeRoles || n.badgeRoles.includes(this.me.rol)) ? n.badge() : 0;
      return `<a href="#/${n.r}" class="${active ? 'active' : ''}"><span class="ico">${n.ico}</span>${n.t}${b ? `<span class="badge-n">${b}</span>` : ''}</a>`;
    }).join('');
    const alerts = DB.alerts(this.me).filter(a => a.nivel === 'danger').length;
    document.getElementById('bellCount').textContent = alerts || '';
  },

  render() {
    if (!this.me) return;
    this.me = DB.user(this.me.id) || this.me;
    const h = location.hash.replace(/^#\/?/, '') || 'panel';
    this.route = h.split('/');
    let name = this.route[0];
    const navItem = NAV.find(n => n.r === name);
    if (navItem && !navItem.roles.includes(this.me.rol)) name = 'panel';
    const view = Views[name] || Views.panel;
    this.charts = [];
    const out = view.call(Views, this.route[1]);
    document.getElementById('pageTitle').textContent = out.title;
    document.getElementById('view').innerHTML = out.html;
    this.renderNav();
    this.toggleMenu(false);
    if (out.after) out.after();
    this.drawCharts();
    window.scrollTo(0, 0);
  },
  refresh() { const y = window.scrollY; this.render(); window.scrollTo(0, y); },

  chart(fn) { this.charts.push(fn); },
  drawCharts() { this.charts.forEach(fn => { try { fn(); } catch (e) { console.error(e); } }); },

  /* ---------------- Eventos ---------------- */
  onClick(e) {
    const el = e.target.closest('[data-action]');
    if (!el) {
      if (e.target.id === 'modal') this.closeModal();
      return;
    }
    const a = el.dataset.action;
    if (a === 'logout') return this.logout();
    if (a === 'close-modal') return this.closeModal();
    if (Actions[a]) { e.preventDefault(); Actions[a](el.dataset, el, e); }
  },

  /* ---------------- Modal / toast ---------------- */
  modal(title, html, size = '') {
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalBody').innerHTML = html;
    const box = document.querySelector('.modal-box');
    box.className = 'modal-box ' + size;
    document.getElementById('modal').classList.remove('hidden');
    const first = document.querySelector('#modalBody input:not([type=hidden]):not([readonly]), #modalBody select, #modalBody textarea');
    if (first && window.innerWidth > 860) setTimeout(() => first.focus(), 30);
  },
  closeModal() { document.getElementById('modal').classList.add('hidden'); document.getElementById('modalBody').innerHTML = ''; },
  toast(msg, err) {
    const t = document.createElement('div');
    t.className = 'toast' + (err ? ' err' : '');
    t.textContent = msg;
    document.getElementById('toasts').appendChild(t);
    setTimeout(() => t.remove(), err ? 6000 : 3500);
  },
  confirm(title, text, onYes, btn = 'Confirmar', danger) {
    this.modal(title, `<p>${text}</p><div class="form-actions"><button class="btn" data-action="close-modal">Cancelar</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="cfYes">${btn}</button></div>`, 'sm');
    document.getElementById('cfYes').onclick = () => { this.closeModal(); onYes(); };
  },

  /* ---------------- Formularios genéricos ----------------
     campo: {n, l, t, v, o:[[val,label]], req, step, min, max, full, hint, ro, ph} */
  fields(list) {
    return '<div class="form-grid">' + list.map(f => {
      if (!f) return '';
      if (f.t === 'sec') return `<div class="form-sec">${U.esc(f.l)}</div>`;
      if (f.t === 'html') return `<div class="${f.full !== false ? 'full' : ''}">${f.html}</div>`;
      const cls = f.full ? 'full' : '';
      const req = f.req ? 'required' : '';
      const ro = f.ro ? 'readonly' : '';
      const v = f.v ?? '';
      const hint = f.hint ? `<span class="hint">${f.hint}</span>` : '';
      let input;
      switch (f.t) {
        case 'select':
          input = `<select name="${f.n}" ${req} ${f.ro ? 'disabled' : ''}>${(f.o || []).map(([ov, ol]) => `<option value="${U.esc(ov)}" ${String(ov) === String(v) ? 'selected' : ''}>${U.esc(ol)}</option>`).join('')}</select>${f.ro ? `<input type="hidden" name="${f.n}" value="${U.esc(v)}">` : ''}`;
          break;
        case 'textarea':
          input = `<textarea name="${f.n}" ${req} ${ro} placeholder="${U.esc(f.ph || '')}">${U.esc(v)}</textarea>`;
          break;
        case 'checkbox':
          return `<label class="check ${cls}"><input type="checkbox" name="${f.n}" ${v ? 'checked' : ''}> ${U.esc(f.l)} ${hint}</label>`;
        case 'checks':
          input = `<div class="checks" data-checks="${f.n}">${(f.o || []).map(([ov, ol]) => `<label class="check"><input type="checkbox" value="${U.esc(ov)}" ${(v || []).includes(ov) ? 'checked' : ''}> ${U.esc(ol)}</label>`).join('') || '<span class="hint">Sin opciones</span>'}</div>`;
          break;
        default:
          input = `<input name="${f.n}" type="${f.t || 'text'}" value="${U.esc(v)}" ${req} ${ro} ${f.step ? `step="${f.step}"` : ''} ${f.min != null ? `min="${f.min}"` : ''} ${f.max != null ? `max="${f.max}"` : ''} placeholder="${U.esc(f.ph || '')}" ${f.t === 'password' ? 'autocomplete="new-password"' : ''}>`;
      }
      return `<label class="${cls}">${U.esc(f.l)}${input}${hint}</label>`;
    }).join('') + '</div>';
  },
  read(form) {
    const o = {};
    form.querySelectorAll('input[name], select[name], textarea[name]').forEach(el => {
      if (el.disabled) return;
      if (el.type === 'checkbox') o[el.name] = el.checked;
      else if (el.type === 'number') o[el.name] = el.value === '' ? null : Number(el.value);
      else o[el.name] = el.value.trim();
    });
    form.querySelectorAll('[data-checks]').forEach(box => {
      o[box.dataset.checks] = [...box.querySelectorAll('input:checked')].map(i => i.value);
    });
    return o;
  },
  /* Abre un formulario en modal. onSubmit(data, form) devuelve true si guardó, o un texto/lista de error */
  formModal({ title, fields, submit = 'Guardar', onSubmit, top = '', bottom = '', size = '', onInput, onOpen }) {
    this.modal(title, `${top}<form id="mForm" novalidate>${this.fields(fields)}${bottom}<div id="mErr"></div><div class="form-actions"><button type="button" class="btn" data-action="close-modal">Cancelar</button><button class="btn btn-primary" type="submit">${submit}</button></div></form>`, size);
    const form = document.getElementById('mForm');
    form.addEventListener('submit', e => {
      e.preventDefault();
      const missing = [...form.querySelectorAll('[required]')].filter(i => !i.value);
      if (missing.length) { this.formError(`Complete los campos obligatorios: ${missing.map(m => m.closest('label')?.firstChild?.textContent?.trim()).join(', ')}`); missing[0].focus(); return; }
      const res = onSubmit(this.read(form), form);
      if (res === true) { this.closeModal(); DB.save(); this.refresh(); }
      else if (res) this.formError(res);
    });
    if (onInput) { form.addEventListener('input', () => onInput(form)); form.addEventListener('change', () => onInput(form)); onInput(form); }
    if (onOpen) onOpen(form);
  },
  formError(e) {
    const box = document.getElementById('mErr');
    if (!box) return this.toast(Array.isArray(e) ? e.join(' · ') : e, true);
    box.innerHTML = Array.isArray(e) ? `<div class="msg danger"><b>No se pudo guardar:</b><ul>${e.map(x => `<li>${U.esc(x)}</li>`).join('')}</ul></div>` : `<div class="msg danger">${U.esc(e)}</div>`;
    box.scrollIntoView({ block: 'nearest' });
  },

  /* ---------------- Fragmentos reutilizables ---------------- */
  acOptions(filterFn, includeEmpty) {
    const l = DB.s.aircraft.filter(filterFn || (() => true)).map(a => [a.id, `${a.matricula} · ${a.fabricante} ${a.modelo}`]);
    return includeEmpty ? [['', includeEmpty]].concat(l) : l;
  },
  pilotOptions(includeEmpty) {
    const l = DB.pilots().filter(u => u.activo).map(u => [u.id, u.nombre]);
    return includeEmpty ? [['', includeEmpty]].concat(l) : l;
  },
  badge(text, cls) { return `<span class="badge ${cls || ''}">${U.esc(text)}</span>`; },
  stateBadge(estado) {
    return estado === 'vencido' ? this.badge('Vencido', 'b-danger') : estado === 'proximo' ? this.badge('Próximo', 'b-warn') : this.badge('Al día', 'b-ok');
  },
  acBadge(ac) {
    const st = DB.aircraftStatus(ac);
    if (ac.estado === 'mantenimiento') return this.badge('En mantenimiento', 'b-danger');
    if (ac.estado === 'fuera_servicio') return this.badge('Fuera de servicio', 'b-danger');
    if (!st.ok) return this.badge('No disponible', 'b-danger');
    if (st.warnings.length) return this.badge('Operativa · avisos', 'b-warn');
    return this.badge('Operativa', 'b-ok');
  },
  progress(pct, cls) { return `<div class="bar ${cls || ''}"><span style="width:${Math.max(0, Math.min(100, pct))}%"></span></div>`; },
  gauge(l, cap) {
    const n = 10, on = Math.round(n * l / cap);
    return `<div class="gauge ${l / cap < .25 ? 'low' : ''}">${Array.from({ length: n }, (_, i) => `<i class="${i < on ? 'on' : ''}" style="height:${40 + i * 6}%"></i>`).join('')}</div>`;
  },
  sil(color) {
    return `<svg class="ac-sil" viewBox="0 0 120 60" style="color:${color}"><path fill="currentColor" d="M58 6h4l2 18h44c3 0 5 2 5 4s-2 4-5 4H64l-1 14 11 3v4l-14-1-14 1v-4l11-3-1-14H12c-3 0-5-2-5-4s2-4 5-4h44z" opacity=".9"/></svg>`;
  },
  table(head, rows, empty = 'Sin registros') {
    if (!rows.length) return `<div class="empty">${empty}</div>`;
    return `<div class="table-wrap"><table class="t"><thead><tr>${head.map(h => typeof h === 'string' ? `<th>${h}</th>` : `<th class="${h.c || ''}">${h.t}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
  }
};

document.addEventListener('DOMContentLoaded', () => App.init());
