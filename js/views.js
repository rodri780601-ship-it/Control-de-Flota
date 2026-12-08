/* =========================================================
   Vistas (pantallas) de la aplicación
   ========================================================= */
const Views = {

  /* ============================ PANEL ============================ */
  panel() {
    const s = DB.s, me = App.me, today = U.today();
    const mStart = today.slice(0, 7) + '-01';
    const flMes = s.flights.filter(f => f.fecha >= mStart);
    const hMes = flMes.reduce((t, f) => t + (f.hobbsFin - f.hobbsIni), 0);
    const oper = s.aircraft.filter(a => DB.aircraftStatus(a).ok).length;
    const resHoy = s.reservations.filter(r => r.inicio.slice(0, 10) === today && !['cancelada', 'rechazada'].includes(r.estado)).sort((a, b) => a.inicio < b.inicio ? -1 : 1);
    const alerts = DB.alerts(me);
    const notices = s.notices.slice().sort((a, b) => a.fecha < b.fecha ? 1 : -1).slice(0, 3);
    let kpis, side = '';

    if (App.isPilot) {
      const bal = DB.balance(me.id);
      const mine = s.reservations.filter(r => r.pilotId === me.id && r.fin >= U.isoDT(new Date()) && ['pendiente', 'confirmada'].includes(r.estado)).sort((a, b) => a.inicio < b.inicio ? -1 : 1);
      const myH = s.flights.filter(f => f.pilotId === me.id && f.fecha >= U.isoDate(U.addDays(today, -90))).reduce((t, f) => t + (f.hobbsFin - f.hobbsIni), 0);
      kpis = `
        <div class="card kpi link accent" data-action="go" data-href="#/cuenta"><div class="label">Mi saldo</div><div class="value">${U.money(bal)}</div><div class="sub">${bal < 0 ? 'Saldo deudor' : 'Al día'}</div></div>
        <div class="card kpi link" data-action="go" data-href="#/vuelos"><div class="label">Mis horas (90 días)</div><div class="value">${U.num(myH)}</div><div class="sub">Totales: ${U.num(me.horasTotales)} h</div></div>
        <div class="card kpi link" data-action="go" data-href="#/reservas"><div class="label">Aeronaves disponibles</div><div class="value">${oper} / ${s.aircraft.length}</div><div class="sub">Estado de la flota hoy</div></div>
        <div class="card kpi link" data-action="go" data-href="#/reservas"><div class="label">Próximas reservas</div><div class="value">${mine.length}</div><div class="sub">${mine[0] ? U.fmtDT(mine[0].inicio) : 'Sin reservas'}</div></div>`;
      side = `
        <div class="card"><div class="card-head"><h3>Acciones rápidas</h3></div>
          <div class="grid g2">
            <button class="btn btn-accent btn-block" data-action="res-new">📅 Reservar aeronave</button>
            <button class="btn btn-primary btn-block" data-action="flight-new">✈ Registrar vuelo</button>
            <button class="btn btn-block" data-action="fuel-new">⛽ Carga de combustible</button>
            <button class="btn btn-block" data-action="squawk-new">⚠ Reportar novedad</button>
          </div></div>
        <div class="card section"><div class="card-head"><h3>Mis próximas reservas</h3><a href="#/reservas">Ver calendario →</a></div>
          ${mine.length ? mine.slice(0, 5).map(r => this.resLine(r)).join('') : '<div class="empty">No tienes reservas próximas.</div>'}</div>`;
    } else {
      const pendRes = s.reservations.filter(r => r.estado === 'pendiente').length;
      const sq = s.squawks.filter(q => q.estado === 'abierta').length;
      kpis = `
        <div class="card kpi link accent" data-action="go" data-href="#/aeronaves"><div class="label">Aeronaves disponibles</div><div class="value">${oper} / ${s.aircraft.length}</div><div class="sub">${s.aircraft.length - oper} fuera de servicio</div></div>
        <div class="card kpi link" data-action="go" data-href="#/vuelos"><div class="label">Horas voladas este mes</div><div class="value">${U.num(hMes)}</div><div class="sub">${flMes.length} vuelos</div></div>
        ${App.isAdmin ? `<div class="card kpi link" data-action="go" data-href="#/reservas"><div class="label">Reservas hoy</div><div class="value">${resHoy.length}</div><div class="sub">${pendRes} pendiente(s) de aprobación</div></div>`
          : `<div class="card kpi link" data-action="go" data-href="#/mantenimiento"><div class="label">Tareas vencidas / próximas</div><div class="value">${s.maintItems.filter(i => DB.itemStatus(i).estado === 'vencido').length} / ${s.maintItems.filter(i => DB.itemStatus(i).estado === 'proximo').length}</div><div class="sub">Programa de mantenimiento</div></div>`}
        <div class="card kpi link" data-action="go" data-href="#/combustible"><div class="label">AVGAS en estanque</div><div class="value">${U.int(s.fuelStock.litros)} L</div><div class="sub">${sq} novedad(es) técnica(s) abierta(s)</div></div>`;
      side = App.isAdmin ? `<div class="card"><div class="card-head"><h3>Reservas de hoy</h3><a href="#/reservas">Calendario →</a></div>
        ${resHoy.length ? resHoy.map(r => this.resLine(r)).join('') : '<div class="empty">Sin reservas para hoy.</div>'}</div>` : '';
    }

    const html = `
      <div class="grid g4">${kpis}</div>
      <div class="grid g3 section">
        <div class="span2">
          <div class="card-head"><h3>Estado de la flota</h3>${App.isPilot ? '' : '<a href="#/aeronaves">Ver aeronaves →</a>'}</div>
          <div class="fleet">${s.aircraft.map(a => this.acCard(a, !App.isPilot)).join('')}</div>
        </div>
        <div>
          ${side}
          <div class="card ${side ? 'section' : ''}"><div class="card-head"><h3>Alertas</h3><span class="badge ${alerts.some(a => a.nivel === 'danger') ? 'b-danger' : 'b-ok'}">${alerts.length}</span></div>
            <div class="alert-list">${alerts.length ? alerts.map(a => `<a class="alert ${a.nivel}" href="${a.link}"><b>${U.esc(a.area)}</b><span>${U.esc(a.texto)}</span></a>`).join('') : '<div class="empty">Sin alertas. Todo en orden ✔</div>'}</div>
          </div>
          <div class="card section"><div class="card-head"><h3>Avisos del club</h3><a href="#/avisos">Todos →</a></div>
            ${notices.length ? notices.map(n => `<div class="notice ${n.importante ? 'imp' : ''}"><h4>${U.esc(n.titulo)}</h4><div class="small muted">${U.fmtDate(n.fecha)}</div><div>${U.esc(n.texto)}</div></div>`).join('') : '<div class="empty">Sin avisos.</div>'}
          </div>
        </div>
      </div>`;
    return { title: 'Panel', html };
  },

  acCard(ac, compact = false) {
    const st = DB.aircraftStatus(ac);
    const full = !compact; // versión resumida: sin próxima reserva
    const items = DB.s.maintItems.filter(i => i.aircraftId === ac.id).map(i => ({ i, st: DB.itemStatus(i) }));
    const byH = items.filter(x => x.st.remH !== null).sort((a, b) => a.st.remH - b.st.remH)[0];
    const next = DB.s.reservations.filter(r => r.aircraftId === ac.id && r.fin >= U.isoDT(new Date()) && ['pendiente', 'confirmada'].includes(r.estado)).sort((a, b) => a.inicio < b.inicio ? -1 : 1)[0];
    const pctM = byH ? 100 - (byH.st.remH / byH.i.intervaloHoras) * 100 : 0;
    const link = App.isPilot ? 'data-action="res-new" data-ac="' + ac.id + '" title="Reservar esta aeronave"' : `data-action="go" data-href="#/aeronave/${ac.id}"`;
    return `<div class="card ac-card" ${link} style="--c:${ac.color}">
      <div class="ac-top">
        <div><div class="ac-reg">${U.esc(ac.matricula)}</div><div class="ac-model">${U.esc(ac.fabricante)} ${U.esc(ac.modelo)}</div></div>
        ${App.acBadge(ac)}
      </div>
      <div class="ac-body">
        <div class="ac-stats">
          <div class="ac-stat"><div class="l">Horómetro</div><div class="v">${U.num(ac.hobbs)}</div></div>
          <div class="ac-stat"><div class="l">Tacómetro</div><div class="v">${U.num(ac.tach)}</div></div>
          <div class="ac-stat"><div class="l">Motor TSO</div><div class="v">${U.int(ac.motorTSO)}</div></div>
        </div>
        ${byH ? `<div><div class="ac-row"><span>🔧 ${U.esc(byH.i.nombre)}</span><b>${byH.st.remH <= 0 ? 'VENCIDO' : U.num(byH.st.remH) + ' h'}</b></div>
          ${App.progress(pctM, byH.st.estado === 'vencido' ? 'danger' : byH.st.estado === 'proximo' ? 'warn' : '')}</div>` : ''}
        ${full ? `<div class="ac-row"><span>📅 Próxima reserva</span><b>${next ? U.fmtDT(next.inicio) + ' · ' + U.esc(DB.userName(next.pilotId).split(' ')[0]) : '—'}</b></div>` : ''}
        ${st.reasons.length || st.warnings.length ? `<div class="ac-alerts">${st.reasons.slice(0, 2).map(r => `<div style="color:var(--danger)">⛔ ${U.esc(r)}</div>`).join('')}${st.warnings.slice(0, 2).map(r => `<div style="color:var(--warn)">⚠ ${U.esc(r)}</div>`).join('')}</div>` : ''}
      </div>
    </div>`;
  },

  resLine(r) {
    const ac = DB.ac(r.aircraftId);
    return `<div class="alert" data-action="res-open" data-id="${r.id}" style="cursor:pointer;border-left-color:${ac ? ac.color : '#ccc'}">
      <div style="flex:1"><b>${U.esc(ac ? ac.matricula : '—')}</b> · ${U.esc(DB.userName(r.pilotId))}<div class="small muted">${U.fmtDate(r.inicio)} ${U.fmtTime(r.inicio)}–${U.fmtTime(r.fin)} · ${U.esc((RES_TIPOS.find(t => t[0] === r.tipo) || [, r.tipo])[1])}${r.destino && r.destino !== DB.cfg.aerodromo ? ' → ' + U.esc(r.destino) : ''}</div></div>
      ${App.badge(r.estado, RES_ESTADO[r.estado])}</div>`;
  },

  /* ============================ RESERVAS ============================ */
  reservas() {
    const ui = App.ui, cfg = DB.cfg;
    const d = ui.calDate;
    const selAc = ui.calAc && DB.ac(ui.calAc);
    const acBar = `<div class="toolbar ac-picker ac-picker-lg">
      <button class="btn ${selAc ? '' : 'active'}" data-action="cal-ac" data-ac="">Todas</button>
      ${DB.s.aircraft.map(ac => `<button class="btn ${selAc && selAc.id === ac.id ? 'active' : ''}" data-action="cal-ac" data-ac="${ac.id}" style="--c:${ac.color}"><span class="dot" style="background:${ac.color}"></span> ${U.esc(ac.matricula)}</button>`).join('')}
    </div>`;
    const head = `<div class="toolbar">
      <div class="seg">${[['dia', 'Día'], ['semana', 'Semana'], ['lista', 'Lista']].map(([k, l]) => `<button class="${ui.calView === k ? 'active' : ''}" data-action="cal-view" data-v="${k}">${l}</button>`).join('')}</div>
      ${ui.calView !== 'lista' ? `<button class="btn btn-sm" data-action="cal-move" data-n="-1">◀</button>
      <button class="btn btn-sm" data-action="cal-today">Hoy</button>
      <button class="btn btn-sm" data-action="cal-move" data-n="1">▶</button>
      <input type="date" value="${d}" id="calDateInput" style="width:auto">
      <b>${ui.calView === 'dia' ? `${['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'][U.parse(d).getDay()]} ${U.fmtDate(d)}` : `Semana del ${U.fmtDate(U.startOfWeek(d))}`}</b>` : `
      <select id="resFilter">${[['todas', 'Todas las reservas'], ['mias', 'Mis reservas'], ['pendientes', 'Pendientes de aprobación'], ['historial', 'Historial (últimos 60 días)']].map(([k, l]) => `<option value="${k}" ${ui.resFilter === k ? 'selected' : ''}>${l}</option>`).join('')}</select>`}
      <span class="spacer"></span>
      <button class="btn btn-accent" data-action="res-new">+ Nueva reserva</button>
    </div>`;
    let body;
    if (ui.calView === 'dia') body = this.dayCal(d, selAc) + `<p class="small muted">Haz clic en un espacio libre de la columna de una aeronave para reservar a esa hora. Las reservas rayadas están pendientes de aprobación. Horario de operación configurado: ${U.pad(cfg.horaInicio)}:00–${U.pad(cfg.horaFin)}:00.</p>`;
    else if (ui.calView === 'semana') body = selAc ? this.acWeekCal(d, selAc) : this.weekCal(d);
    else body = this.resList(selAc);
    return {
      title: 'Reservas', html: acBar + head + body,
      after() {
        const inp = document.getElementById('calDateInput');
        if (inp) inp.addEventListener('change', () => { if (inp.value) { App.ui.calDate = inp.value; App.refresh(); } });
        const f = document.getElementById('resFilter');
        if (f) f.addEventListener('change', () => { App.ui.resFilter = f.value; App.refresh(); });
        const now = document.querySelector('.cal-now');
        if (now) now.scrollIntoView({ block: 'center' });
      }
    };
  },

  dayCal(date, onlyAc) {
    const acs = onlyAc ? [onlyAc] : DB.s.aircraft;
    return this.timeGrid(acs.map(ac => {
      const ok = DB.aircraftStatus(ac).ok;
      return { ac, date, head: `<span class="dot" style="background:${ac.color}"></span> ${U.esc(ac.matricula)}<div class="small muted" style="font-weight:500">${U.esc(ac.modelo)}${ok ? '' : ' · <span style="color:var(--danger)">no disponible</span>'}</div>` };
    }));
  },

  // Calendario semanal con horas de una sola aeronave: una columna por día
  acWeekCal(date, ac) {
    const start = U.startOfWeek(date), today = U.today();
    const st = DB.aircraftStatus(ac);
    const days = Array.from({ length: 7 }, (_, i) => U.isoDate(U.addDays(start, i)));
    const info = `<div class="card-head" style="margin-bottom:10px"><h3><span class="dot" style="background:${ac.color}"></span> ${U.esc(ac.matricula)} · ${U.esc(ac.fabricante)} ${U.esc(ac.modelo)}</h3>${App.acBadge(ac)}</div>
      ${st.ok ? '' : `<div class="msg danger"><b>No disponible:</b> ${U.esc(st.reasons.join(' · '))}</div>`}`;
    return info + this.timeGrid(days.map(d => ({ ac, date: d, today: d === today, head: `${U.dayName(d)}<div class="small muted" style="font-weight:500">${U.parse(d).getDate()}/${U.parse(d).getMonth() + 1}</div>` })))
      + `<p class="small muted">Haz clic en un espacio libre de un día para reservar ${U.esc(ac.matricula)} a esa hora. Las reservas rayadas están pendientes de aprobación.</p>`;
  },

  timeGrid(cols) {
    const cfg = DB.cfg, H0 = cfg.horaInicio, H1 = cfg.horaFin, PX = 48;
    const all = DB.s.reservations.filter(r => !['cancelada', 'rechazada'].includes(r.estado));
    const hours = Array.from({ length: H1 - H0 }, (_, i) => `<div>${U.pad(H0 + i)}:00</div>`).join('');
    const now = new Date(), todayS = U.isoDate(now);
    const body = cols.map(({ ac, date }) => {
      const st = DB.aircraftStatus(ac);
      const nowTop = todayS === date ? ((now.getHours() + now.getMinutes() / 60) - H0) * PX : -1;
      const evs = all.filter(r => r.aircraftId === ac.id && r.inicio.slice(0, 10) <= date && r.fin.slice(0, 10) >= date).map(r => {
        const s = U.parse(r.inicio), e = U.parse(r.fin);
        const sh = r.inicio.slice(0, 10) < date ? H0 : s.getHours() + s.getMinutes() / 60;
        const eh = r.fin.slice(0, 10) > date ? H1 : e.getHours() + e.getMinutes() / 60;
        const top = (Math.max(sh, H0) - H0) * PX, h = Math.max(22, (Math.min(eh, H1) - Math.max(sh, H0)) * PX - 2);
        const mine = r.pilotId === App.me.id;
        const who = App.isPilot && !mine ? 'Reservado' : DB.userName(r.pilotId);
        return `<div class="cal-ev ${r.estado}" style="top:${top}px;height:${h}px;background-color:${ac.color}" data-action="res-open" data-id="${r.id}">
          <b>${U.fmtTime(r.inicio)}–${U.fmtTime(r.fin)}</b>${U.esc(who)}${mine ? ' (yo)' : ''}<br><span style="opacity:.85">${U.esc((RES_TIPOS.find(t => t[0] === r.tipo) || [, ''])[1])}${r.estado === 'pendiente' ? ' · pendiente' : ''}</span></div>`;
      }).join('');
      return `<div class="cal-col ${st.ok ? '' : 'blocked'}" style="height:${(H1 - H0) * PX}px" data-action="cal-click" data-ac="${ac.id}" data-date="${date}" title="${st.ok ? 'Clic para reservar' : U.esc(st.reasons.join(' · '))}">${evs}${nowTop >= 0 && nowTop <= (H1 - H0) * PX ? `<div class="cal-now" style="top:${nowTop}px"></div>` : ''}</div>`;
    }).join('');
    return `<div class="cal-day" style="grid-template-columns:60px repeat(${cols.length}, minmax(110px,1fr))">
      <div class="cal-head"><div></div>${cols.map(c => `<div class="${c.today ? 'today' : ''}">${c.head}</div>`).join('')}</div>
      <div class="cal-times">${hours}</div>${body}</div>`;
  },

  weekCal(date) {
    const start = U.startOfWeek(date);
    const days = Array.from({ length: 7 }, (_, i) => U.isoDate(U.addDays(start, i)));
    const today = U.today();
    const res = DB.s.reservations.filter(r => !['cancelada', 'rechazada'].includes(r.estado));
    return `<div class="table-wrap"><table class="cal-week"><thead><tr><th style="width:120px">Aeronave</th>${days.map(d => `<th class="${d === today ? 'today' : ''}">${U.dayName(d)} ${U.parse(d).getDate()}/${U.parse(d).getMonth() + 1}</th>`).join('')}</tr></thead>
      <tbody>${DB.s.aircraft.map(ac => `<tr><td class="ac-cell"><span class="dot" style="background:${ac.color}"></span> ${U.esc(ac.matricula)}<div class="small muted" style="font-weight:400">${U.esc(ac.modelo)}</div>${DB.aircraftStatus(ac).ok ? '' : App.badge('No disponible', 'b-danger')}</td>
        ${days.map(d => `<td data-action="week-click" data-ac="${ac.id}" data-date="${d}">${res.filter(r => r.aircraftId === ac.id && r.inicio.slice(0, 10) === d).sort((a, b) => a.inicio < b.inicio ? -1 : 1).map(r =>
          `<span class="chip ${r.estado}" style="background-color:${ac.color}" data-action="res-open" data-id="${r.id}">${U.fmtTime(r.inicio)}–${U.fmtTime(r.fin)} ${U.esc(App.isPilot && r.pilotId !== App.me.id ? 'Reservado' : DB.userName(r.pilotId).split(' ')[0])}</span>`).join('')}</td>`).join('')}</tr>`).join('')}
      </tbody></table></div><p class="small muted">Haz clic en una celda para reservar ese día.</p>`;
  },

  resList(onlyAc) {
    const f = App.ui.resFilter, me = App.me, nowS = U.isoDT(new Date());
    let list = DB.s.reservations.filter(r => !onlyAc || r.aircraftId === onlyAc.id);
    if (f === 'historial') list = list.filter(r => r.inicio >= U.isoDate(U.addDays(U.today(), -60)) && r.fin < nowS);
    else list = list.filter(r => r.fin >= nowS || r.estado === 'pendiente');
    if (f === 'mias') list = list.filter(r => r.pilotId === me.id);
    if (f === 'pendientes') list = list.filter(r => r.estado === 'pendiente');
    if (App.isPilot && f !== 'mias') list = list.filter(r => r.pilotId === me.id || !['cancelada', 'rechazada'].includes(r.estado));
    list.sort((a, b) => (a.inicio < b.inicio ? -1 : 1) * (f === 'historial' ? -1 : 1));
    const rows = list.map(r => {
      const ac = DB.ac(r.aircraftId);
      const hide = App.isPilot && r.pilotId !== me.id;
      return `<tr><td class="nowrap">${U.dayName(r.inicio)} ${U.fmtDate(r.inicio)}</td><td class="mono">${U.fmtTime(r.inicio)}–${U.fmtTime(r.fin)}${r.fin.slice(0, 10) !== r.inicio.slice(0, 10) ? ' (' + U.fmtDate(r.fin) + ')' : ''}</td>
        <td><span class="dot" style="background:${ac ? ac.color : '#ccc'}"></span> <b>${U.esc(ac ? ac.matricula : '—')}</b></td><td>${hide ? '<span class="muted">Reservado</span>' : U.esc(DB.userName(r.pilotId))}</td>
        <td>${U.esc((RES_TIPOS.find(t => t[0] === r.tipo) || [, r.tipo])[1])}${r.destino && r.destino !== DB.cfg.aerodromo ? ' → ' + U.esc(r.destino) : ''}</td>
        <td>${App.badge(r.estado, RES_ESTADO[r.estado])}</td>
        <td><div class="actions">${App.isAdmin && r.estado === 'pendiente' ? `<button class="btn btn-sm" data-action="res-approve" data-id="${r.id}">✔ Aprobar</button>` : ''}<button class="btn btn-sm" data-action="res-open" data-id="${r.id}">Ver</button></div></td></tr>`;
    });
    return `<div class="card">${App.table(['Fecha', 'Horario', 'Aeronave', 'Piloto', 'Tipo / destino', 'Estado', { t: '', c: 'num' }], rows, 'No hay reservas para este filtro.')}</div>`;
  },

  /* ============================ BITÁCORA DE VUELOS ============================ */
  vuelos() {
    const f = App.ui.vFilter;
    const month = f.mes || U.today().slice(0, 7);
    let list = DB.s.flights.filter(x => (f.mes === 'todo' || x.fecha.slice(0, 7) === month));
    if (f.ac) list = list.filter(x => x.aircraftId === f.ac);
    if (App.isPilot) list = list.filter(x => x.pilotId === App.me.id);
    else if (f.pil && !App.isMec) list = list.filter(x => x.pilotId === f.pil);
    const showPil = !App.isPilot && !App.isMec; // el piloto solo ve sus vuelos; mantenimiento no ve pilotos
    list.sort((a, b) => b.fecha.localeCompare(a.fecha) || b.hobbsIni - a.hobbsIni);
    const tot = list.reduce((t, x) => ({ h: t.h + (x.hobbsFin - x.hobbsIni), tach: t.tach + (x.tachFin - x.tachIni), at: t.at + (x.aterrizajes || 0), l: t.l + (x.combCargadoL || 0), q: t.q + (x.aceiteQt || 0), c: t.c + (x.costo || 0) }), { h: 0, tach: 0, at: 0, l: 0, q: 0, c: 0 });
    const months = [...new Set(DB.s.flights.map(x => x.fecha.slice(0, 7)))].sort().reverse();
    if (!months.includes(U.today().slice(0, 7))) months.unshift(U.today().slice(0, 7));
    const rows = list.map(x => {
      const ac = DB.ac(x.aircraftId);
      const last = ac && Math.abs(ac.hobbs - x.hobbsFin) < 0.05;
      return `<tr><td class="nowrap">${U.fmtDate(x.fecha)}</td><td><span class="dot" style="background:${ac ? ac.color : '#ccc'}"></span> <b>${U.esc(ac ? ac.matricula : '—')}</b></td>
        ${showPil ? `<td>${U.esc(DB.userName(x.pilotId))}</td>` : ''}<td class="nowrap">${U.esc(x.origen)} → ${U.esc(x.destino)}</td>
        <td class="num mono">${U.num(x.hobbsIni)} – ${U.num(x.hobbsFin)}</td><td class="num"><b>${U.num(x.hobbsFin - x.hobbsIni)}</b></td><td class="num">${U.num(x.tachFin - x.tachIni)}</td>
        <td class="num">${x.aterrizajes || 0}</td><td class="num">${x.combCargadoL ? U.int(x.combCargadoL) + ' L' : '—'}</td><td class="num">${x.consumoLh ? U.num(x.consumoLh) : '—'}</td>
        <td class="num">${x.aceiteQt ? U.num(x.aceiteQt) : '—'}</td>${App.isMec ? '' : `<td class="num">${U.money(x.costo)}</td>`}
        <td><div class="actions"><button class="btn btn-sm" data-action="flight-view" data-id="${x.id}">Ver</button>${App.isAdmin && last ? `<button class="btn btn-sm btn-danger" data-action="flight-del" data-id="${x.id}" title="Solo se puede anular el último vuelo de cada aeronave">Anular</button>` : ''}</div></td></tr>`;
    });
    const html = `<div class="toolbar">
        <select id="vfMes"><option value="todo" ${f.mes === 'todo' ? 'selected' : ''}>Todos los meses</option>${months.map(m => `<option value="${m}" ${m === month && f.mes !== 'todo' ? 'selected' : ''}>${U.monthName(+m.slice(5) - 1)} ${m.slice(0, 4)}</option>`).join('')}</select>
        <select id="vfAc"><option value="">Todas las aeronaves</option>${DB.s.aircraft.map(a => `<option value="${a.id}" ${f.ac === a.id ? 'selected' : ''}>${a.matricula}</option>`).join('')}</select>
        ${!showPil ? '' : `<select id="vfPil"><option value="">Todos los pilotos</option>${DB.pilots().map(u => `<option value="${u.id}" ${f.pil === u.id ? 'selected' : ''}>${U.esc(u.nombre)}</option>`).join('')}</select>`}
        <span class="spacer"></span>
        <button class="btn" data-action="export-flights">⬇ CSV</button>
        ${App.isMec ? '' : '<button class="btn btn-accent" data-action="flight-new">+ Registrar vuelo</button>'}
      </div>
      <div class="grid g4">
        <div class="card kpi"><div class="label">Vuelos</div><div class="value">${list.length}</div></div>
        <div class="card kpi"><div class="label">Horas de horómetro</div><div class="value">${U.num(tot.h)}</div><div class="sub">Tacómetro: ${U.num(tot.tach)} h</div></div>
        <div class="card kpi"><div class="label">Aterrizajes</div><div class="value">${tot.at}</div></div>
        <div class="card kpi"><div class="label">Combustible cargado</div><div class="value">${U.int(tot.l)} L</div><div class="sub">Aceite agregado: ${U.num(tot.q)} qt</div></div>
      </div>
      <div class="card section">${App.table(['Fecha', 'Aeronave', ...(showPil ? ['Piloto'] : []), 'Ruta', { t: 'Horómetro', c: 'num' }, { t: 'Tiempo', c: 'num' }, { t: 'Tach', c: 'num' }, { t: 'Aterr.', c: 'num' }, { t: 'Comb.', c: 'num' }, { t: 'L/h', c: 'num' }, { t: 'Aceite qt', c: 'num' }, ...(App.isMec ? [] : [{ t: 'Cargo', c: 'num' }]), ''], rows, 'No hay vuelos registrados en este período.')}</div>
      <div class="card section"><div class="card-head"><h3>¿Qué significa cada columna?</h3></div>
        <dl class="dl small">
          <dt>Horómetro</dt><dd>Lectura del horómetro (Hobbs) al inicio y al final del vuelo. Mide el tiempo real con el motor encendido: una hora de reloj es una hora de horómetro.</dd>
          <dt>Tiempo</dt><dd>Horas voladas según el horómetro (final − inicial). Normalmente es la base para cobrar el vuelo.</dd>
          <dt>Tach</dt><dd>Horas de tacómetro del vuelo. El tacómetro avanza según las revoluciones del motor (RPM): en crucero avanza casi como el reloj y en ralentí o rodaje más lento, por eso suele marcar algo menos que el horómetro. Se usa para programar el mantenimiento (aceite cada 50 h, inspección de 100 h), controlar las horas del motor y la hélice (TSO/TBO) y calcular el consumo de aceite.</dd>
          <dt>Aterr.</dt><dd>Cantidad de aterrizajes realizados en el vuelo.</dd>
          <dt>Comb.</dt><dd>Litros de combustible cargados para el vuelo.</dd>
          <dt>L/h</dt><dd>Consumo real de combustible en litros por hora, calculado con el combustible al inicio menos el remanente informado al terminar.</dd>
          <dt>Aceite qt</dt><dd>Aceite agregado en el vuelo, en cuartos de galón (1 qt ≈ 0,95 L).</dd>
          ${App.isMec ? '' : `<dt>Cargo</dt><dd>Monto cobrado al piloto por el vuelo según la tarifa de la aeronave, más el combustible si corresponde.</dd>`}
        </dl></div>`;
    return {
      title: 'Bitácora de vuelos', html,
      after() {
        const bind = (id, k) => { const el = document.getElementById(id); if (el) el.addEventListener('change', () => { App.ui.vFilter[k] = el.value; App.refresh(); }); };
        bind('vfMes', 'mes'); bind('vfAc', 'ac'); bind('vfPil', 'pil');
      }
    };
  },

  /* ============================ AERONAVES ============================ */
  aeronaves() {
    const rows = DB.s.aircraft.map(a => `<tr data-action="go" data-href="#/aeronave/${a.id}" style="cursor:pointer"><td><span class="dot" style="background:${a.color}"></span> <b class="mono">${U.esc(a.matricula)}</b></td><td>${U.esc(a.fabricante)} ${U.esc(a.modelo)}</td><td>${a.anio || ''}</td><td>${U.esc(a.motor)}</td>
      <td class="num">${U.num(a.hobbs)}</td><td class="num">${U.num(a.tach)}</td><td class="num">${U.num(a.horasFuselaje)}</td><td class="num">${U.int(a.motorTSO)} / ${U.int(a.motorTBO)}</td><td class="num">${U.money(a.tarifaHora)}</td><td>${App.acBadge(a)}</td></tr>`);
    const html = `<div class="toolbar"><span class="spacer"></span>${App.isAdmin ? '<button class="btn btn-accent" data-action="ac-new">+ Agregar aeronave</button>' : ''}</div>
      <div class="fleet">${DB.s.aircraft.map(a => this.acCard(a)).join('')}</div>
      <div class="card section"><div class="card-head"><h3>Resumen técnico</h3></div>${App.table(['Matrícula', 'Modelo', 'Año', 'Motor', { t: 'Horómetro', c: 'num' }, { t: 'Tach', c: 'num' }, { t: 'TT fuselaje', c: 'num' }, { t: 'Motor TSO/TBO', c: 'num' }, { t: 'Tarifa/h', c: 'num' }, 'Estado'], rows)}</div>`;
    return { title: 'Aeronaves', html };
  },

  aeronave(id) {
    const ac = DB.ac(id);
    if (!ac) return { title: 'Aeronave', html: '<div class="empty">Aeronave no encontrada.</div>' };
    const st = DB.aircraftStatus(ac);
    const tab = App.ui.acTab;
    const tabs = [['resumen', 'Resumen'], ['mant', 'Mantenimiento'], ['comb', 'Combustible'], ['vuelos', 'Vuelos'], ['nov', 'Novedades'], ['docs', 'Documentos']];
    const hero = `<div class="hero">
      ${App.sil('#f5b301')}
      <div><div class="ac-reg">${U.esc(ac.matricula)}</div><div class="muted">${U.esc(ac.fabricante)} ${U.esc(ac.modelo)} · ${ac.anio || ''} · ${ac.asientos} plazas</div><div style="margin-top:6px">${App.acBadge(ac)}</div></div>
      <div class="hero-stats">
        <div class="hs"><div class="l">Horómetro</div><div class="v">${U.num(ac.hobbs)}</div></div>
        <div class="hs"><div class="l">Tacómetro</div><div class="v">${U.num(ac.tach)}</div></div>
        <div class="hs"><div class="l">Tarifa</div><div class="v">${U.money(ac.tarifaHora)}</div></div>
      </div></div>`;
    const tools = `<div class="toolbar">
      <a class="btn btn-sm" href="#/aeronaves">← Flota</a><span class="spacer"></span>
      ${App.isPilot ? `<button class="btn btn-sm btn-accent" data-action="res-new" data-ac="${ac.id}">Reservar</button>` : ''}
      <button class="btn btn-sm" data-action="squawk-new" data-ac="${ac.id}">⚠ Reportar novedad</button>
      ${App.isMec ? '' : `<button class="btn btn-sm" data-action="fuel-new" data-ac="${ac.id}">⛽ Carga combustible</button>`}
      ${App.canMaint ? `<button class="btn btn-sm" data-action="maint-new" data-ac="${ac.id}">🔧 Registrar mantenimiento</button>` : ''}
      ${App.isAdmin ? `<button class="btn btn-sm btn-primary" data-action="ac-edit" data-id="${ac.id}">Editar</button>` : ''}
    </div>`;
    const statusBox = !st.ok ? `<div class="msg danger"><b>Aeronave no disponible para vuelo:</b><ul>${st.reasons.map(r => `<li>${U.esc(r)}</li>`).join('')}</ul></div>` : st.warnings.length ? `<div class="msg warn"><b>Avisos:</b><ul>${st.warnings.map(r => `<li>${U.esc(r)}</li>`).join('')}</ul></div>` : '<div class="msg ok">Aeronave operativa, sin observaciones.</div>';
    let body = '';
    const flights = DB.s.flights.filter(f => f.aircraftId === ac.id).sort((a, b) => b.hobbsIni - a.hobbsIni);

    if (tab === 'resumen') {
      const tboPct = ac.motorTBO ? ac.motorTSO / ac.motorTBO * 100 : 0;
      const hPct = ac.heliceTBO ? ac.heliceTSO / ac.heliceTBO * 100 : 0;
      const use = DB.dailyUse(ac.id) * 30;
      body = `${statusBox}<div class="grid g2">
        <div class="card"><div class="card-head"><h3>Características</h3></div><dl class="dl">
          <dt>Fabricante / modelo</dt><dd>${U.esc(ac.fabricante)} ${U.esc(ac.modelo)}</dd><dt>Año · N° de serie</dt><dd>${ac.anio || '—'} · ${U.esc(ac.serie || '—')}</dd>
          <dt>Motor</dt><dd>${U.esc(ac.motor)}</dd><dt>Hélice</dt><dd>${U.esc(ac.helice)}</dd><dt>Plazas</dt><dd>${ac.asientos}</dd>
          <dt>Combustible total / utilizable</dt><dd>${U.int(ac.combCapL)} L / ${U.int(ac.combUsableL)} L (${U.num(U.L2G(ac.combUsableL))} gal US)</dd>
          <dt>Consumo típico</dt><dd>${U.num(ac.consumoLh)} L/h (${U.num(U.L2G(ac.consumoLh))} GPH)</dd>
          <dt>Aceite: capacidad / mínimo</dt><dd>${ac.aceiteCapQt} qt / ${ac.aceiteMinQt} qt · máx. consumo ${ac.aceiteConsumoMaxQtH} qt/h</dd>
          <dt>Velocidad de crucero</dt><dd>${ac.velocidadCrucero || '—'} kt</dd><dt>Peso vacío / máximo</dt><dd>${ac.pesoVacio || '—'} kg / ${ac.pesoMax || '—'} kg</dd>
          <dt>Tarifa</dt><dd>${U.money(ac.tarifaHora)} por hora ${ac.tarifaTipo === 'seca' ? 'seca (combustible aparte)' : 'húmeda (incluye combustible)'} · base ${DB.cfg.cobroBase}</dd>
          ${ac.notas ? `<dt>Notas</dt><dd>${U.esc(ac.notas)}</dd>` : ''}</dl></div>
        <div class="card"><div class="card-head"><h3>Horas y vida útil</h3></div>
          <dl class="dl"><dt>Horómetro</dt><dd>${U.num(ac.hobbs)} h</dd><dt>Tacómetro</dt><dd>${U.num(ac.tach)} h</dd><dt>Tiempo total fuselaje</dt><dd>${U.num(ac.horasFuselaje)} h</dd>
          <dt>Uso promedio</dt><dd>${U.num(use)} h tach por mes (últimos 90 días)</dd></dl>
          <div class="section"><div class="ac-row"><span>Motor · TSO ${U.num(ac.motorTSO)} h de TBO ${U.int(ac.motorTBO)} h</span><b>${U.num(ac.motorTBO - ac.motorTSO)} h restantes</b></div>${App.progress(tboPct, tboPct >= 100 ? 'danger' : tboPct > 90 ? 'warn' : 'info')}</div>
          <div class="section"><div class="ac-row"><span>Hélice · TSO ${U.num(ac.heliceTSO)} h de TBO ${U.int(ac.heliceTBO)} h</span><b>${U.num(ac.heliceTBO - ac.heliceTSO)} h restantes</b></div>${App.progress(hPct, hPct >= 100 ? 'danger' : hPct > 90 ? 'warn' : 'info')}</div>
        </div>
        <div class="card span2"><div class="card-head"><h3>Horas voladas por mes</h3></div><canvas class="chart" id="chAcMes"></canvas></div>
      </div>`;
      App.chart(() => {
        const m = this.lastMonths(12);
        Charts.bar(document.getElementById('chAcMes'), { labels: m.map(x => x.label), series: [{ name: ac.matricula, color: ac.color, values: m.map(x => flights.filter(f => f.fecha.slice(0, 7) === x.key).reduce((t, f) => t + f.hobbsFin - f.hobbsIni, 0)) }], fmt: v => U.num(v, 0) });
      });
    }
    if (tab === 'mant') body = statusBox + this.maintItemsTable(ac.id) + `<div class="card section"><div class="card-head"><h3>Historial de mantenimiento</h3></div>${this.maintRecordsTable(DB.s.maintRecords.filter(r => r.aircraftId === ac.id))}</div>`;
    if (tab === 'comb') {
      const logs = DB.s.fuelLogs.filter(l => l.aircraftId === ac.id).sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 40);
      const real = DB.fuelRate(ac.id);
      body = `<div class="grid g2"><div class="card kpi"><div class="label">Consumo nominal</div><div class="value">${U.num(ac.consumoLh)} L/h</div><div class="sub">${U.num(U.L2G(ac.consumoLh))} GPH</div></div>
        <div class="card kpi"><div class="label">Consumo real (últ. 10 vuelos)</div><div class="value">${U.num(real)} L/h</div><div class="sub">${real ? (real > ac.consumoLh ? '+' : '') + U.num((real / ac.consumoLh - 1) * 100, 0) + '% vs nominal' : 'Sin datos'}</div></div></div>
        <div class="card section"><div class="card-head"><h3>Consumo real por vuelo (L/h)</h3></div><canvas class="chart" id="chAcFuel"></canvas></div>
        <div class="card section"><div class="card-head"><h3>Cargas y ajustes</h3></div>${this.fuelLogTable(logs)}</div>`;
      App.chart(() => {
        const fl = flights.filter(f => f.consumoLh > 0).slice(0, 30).reverse();
        Charts.line(document.getElementById('chAcFuel'), { labels: fl.map(f => U.fmtDate(f.fecha).slice(0, 5)), series: [{ name: 'Consumo real', color: ac.color, values: fl.map(f => f.consumoLh) }], ref: { value: ac.consumoLh, label: 'Nominal' } });
      });
    }
    if (tab === 'vuelos') {
      body = `<div class="card">${App.table(['Fecha', 'Piloto', 'Ruta', { t: 'Horómetro', c: 'num' }, { t: 'Tiempo', c: 'num' }, { t: 'Tach', c: 'num' }, { t: 'Aterr.', c: 'num' }, { t: 'L/h', c: 'num' }, 'Novedades'],
        flights.slice(0, 60).map(f => `<tr><td>${U.fmtDate(f.fecha)}</td><td>${U.esc(App.isPilot && f.pilotId !== App.me.id ? '—' : DB.userName(f.pilotId))}</td><td>${U.esc(f.origen)} → ${U.esc(f.destino)}</td><td class="num mono">${U.num(f.hobbsIni)}–${U.num(f.hobbsFin)}</td><td class="num">${U.num(f.hobbsFin - f.hobbsIni)}</td><td class="num">${U.num(f.tachFin - f.tachIni)}</td><td class="num">${f.aterrizajes}</td><td class="num">${U.num(f.consumoLh)}</td><td class="small">${U.esc(f.novedades || '')}</td></tr>`))}</div>`;
    }
    if (tab === 'nov') body = this.squawkTable(DB.s.squawks.filter(q => q.aircraftId === ac.id), true);
    if (tab === 'docs') {
      body = `<div class="card"><div class="card-head"><h3>Documentos y certificados</h3>${App.isAdmin ? `<button class="btn btn-sm btn-accent" data-action="doc-new" data-ac="${ac.id}">+ Documento</button>` : ''}</div>
        ${App.table(['Documento', 'Número', 'Vencimiento', 'Estado', ''], (ac.docs || []).map(d => { const s = DB.docStatus(d); return `<tr class="${s.estado === 'vencido' ? 'row-danger' : s.estado === 'proximo' ? 'row-warn' : ''}"><td><b>${U.esc(d.nombre)}</b></td><td>${U.esc(d.numero || '—')}</td><td>${d.vence ? U.fmtDate(d.vence) + ` <span class="muted small">(${s.dias} días)</span>` : 'No vence'}</td><td>${App.stateBadge(s.estado)}</td><td><div class="actions">${App.isAdmin ? `<button class="btn btn-sm" data-action="doc-edit" data-ac="${ac.id}" data-id="${d.id}">Editar</button><button class="btn btn-sm btn-danger" data-action="doc-del" data-ac="${ac.id}" data-id="${d.id}">✕</button>` : ''}</div></td></tr>`; }))}</div>`;
    }
    return { title: `${ac.matricula} · ${ac.modelo}`, html: hero + tools + `<div class="tabs">${tabs.map(([k, l]) => `<button class="${tab === k ? 'active' : ''}" data-action="ac-tab" data-t="${k}">${l}</button>`).join('')}</div>` + body };
  },

  /* ============================ MANTENIMIENTO ============================ */
  maintItemsTable(acId, onlyDue) {
    const items = DB.s.maintItems.filter(i => !acId || i.aircraftId === acId).map(i => ({ i, st: DB.itemStatus(i), ac: DB.ac(i.aircraftId) })).filter(x => !onlyDue || x.st.estado !== 'ok')
      .sort((a, b) => ({ vencido: 0, proximo: 1, ok: 2 }[a.st.estado] - { vencido: 0, proximo: 1, ok: 2 }[b.st.estado]) || ((a.st.remH ?? 9999) - (b.st.remH ?? 9999)));
    const rows = items.map(({ i, st, ac }) => {
      const pctH = i.intervaloHoras && st.remH !== null ? 100 - st.remH / i.intervaloHoras * 100 : null;
      return `<tr class="${st.estado === 'vencido' ? 'row-danger' : st.estado === 'proximo' ? 'row-warn' : ''}">
        ${acId ? '' : `<td><span class="dot" style="background:${ac.color}"></span> <b>${U.esc(ac.matricula)}</b></td>`}
        <td><b>${U.esc(i.nombre)}</b><div class="small muted">${[i.intervaloHoras ? `cada ${i.intervaloHoras} h` : '', i.intervaloMeses ? `cada ${i.intervaloMeses} meses` : ''].filter(Boolean).join(' o ')}</div></td>
        <td class="small">${i.ultimaFecha ? U.fmtDate(i.ultimaFecha) : '—'}${i.intervaloHoras ? `<br>${U.num(i.ultimoTach)} h` : ''}</td>
        <td class="small">${st.nextTach !== null ? U.num(st.nextTach) + ' h' : ''}${st.nextTach !== null && st.nextDate ? '<br>' : ''}${st.nextDate ? U.fmtDate(st.nextDate) : ''}</td>
        <td style="min-width:140px">${st.remH !== null ? `<div class="ac-row"><span>Horas</span><b>${U.num(st.remH)} h</b></div>${App.progress(pctH, st.remH <= 0 ? 'danger' : st.remH <= DB.cfg.avisoHoras ? 'warn' : '')}` : ''}${st.remD !== null ? `<div class="small">${st.remD < 0 ? `<b style="color:var(--danger)">Vencido hace ${-st.remD} días</b>` : `${st.remD} días`}</div>` : ''}</td>
        <td class="small">${st.proyeccion ? U.fmtDate(st.proyeccion) : '—'}</td>
        <td>${App.stateBadge(st.estado)}</td>
        <td><div class="actions">${App.canMaint ? `<button class="btn btn-sm" data-action="item-edit" data-id="${i.id}">Editar</button>` : ''}</div></td></tr>`;
    });
    return `<div class="card"><div class="card-head"><h3>Programa de mantenimiento</h3>${App.canMaint ? `<button class="btn btn-sm" data-action="item-new" data-ac="${acId || ''}">+ Ítem del programa</button>` : ''}</div>
      ${App.table([...(acId ? [] : ['Aeronave']), 'Tarea', 'Última', 'Próxima', 'Restante', 'Proyección*', 'Estado', ''], rows)}
      <p class="small muted">* Fecha estimada en que se alcanzan las horas, según el uso promedio de los últimos 90 días. Los intervalos son referenciales: verifíquelos con el manual del fabricante, las directivas de aeronavegabilidad y su CMA.</p></div>`;
  },

  maintRecordsTable(list) {
    list = list.slice().sort((a, b) => b.fecha.localeCompare(a.fecha));
    return App.table(['Fecha', 'Aeronave', 'Tipo', 'Descripción', { t: 'Tach', c: 'num' }, 'CMA / OT', { t: 'Días', c: 'num' }, { t: 'Costo', c: 'num' }, ''],
      list.map(r => `<tr><td class="nowrap">${U.fmtDate(r.fecha)}</td><td><b>${U.esc(DB.acName(r.aircraftId))}</b></td><td>${App.badge((MANT_TIPOS.find(t => t[0] === r.tipo) || [, r.tipo])[1], r.tipo === 'programado' ? 'b-info' : r.tipo === 'reparacion' ? 'b-danger' : 'b-warn')}</td>
        <td>${U.esc(r.descripcion)}</td><td class="num">${U.num(r.tach)}</td><td class="small">${U.esc(r.cma || '')}<br>${U.esc(r.ot || '')}</td><td class="num">${r.diasFuera || 0}</td><td class="num">${App.isPilot ? '—' : U.money(r.costo)}</td>
        <td><div class="actions">${App.canMaint ? `<button class="btn btn-sm btn-danger" data-action="maint-del" data-id="${r.id}">✕</button>` : ''}</div></td></tr>`), 'Sin trabajos registrados');
  },

  squawkTable(list, withHead) {
    list = list.slice().sort((a, b) => (a.estado === b.estado ? b.fecha.localeCompare(a.fecha) : a.estado === 'abierta' ? -1 : 1));
    const t = App.table(['Fecha', 'Aeronave', 'Descripción', 'Severidad', 'Reportado por', 'Estado', ''],
      list.map(q => `<tr class="${q.estado === 'abierta' && q.severidad === 'grounding' ? 'row-danger' : ''}"><td class="nowrap">${U.fmtDate(q.fecha)}</td><td><b>${U.esc(DB.acName(q.aircraftId))}</b></td>
        <td>${U.esc(q.descripcion)}${q.cierre ? `<div class="small muted">✔ ${U.fmtDate(q.cierre.fecha)}: ${U.esc(q.cierre.accion)}</div>` : ''}${q.notas ? `<div class="small muted">${U.esc(q.notas)}</div>` : ''}</td>
        <td>${App.badge({ menor: 'Menor', mayor: 'Mayor', grounding: 'Impide vuelo' }[q.severidad], q.severidad === 'grounding' ? 'b-danger' : q.severidad === 'mayor' ? 'b-warn' : '')}</td>
        <td>${U.esc(DB.userName(q.reportadoPor))}</td><td>${App.badge(q.estado === 'abierta' ? 'Abierta' : 'Cerrada', q.estado === 'abierta' ? 'b-warn' : 'b-ok')}</td>
        <td><div class="actions">${App.canMaint && q.estado === 'abierta' ? `<button class="btn btn-sm" data-action="squawk-close" data-id="${q.id}">Cerrar</button>` : ''}</div></td></tr>`), 'Sin novedades registradas');
    return withHead ? `<div class="card"><div class="card-head"><h3>Novedades / discrepancias técnicas</h3><button class="btn btn-sm" data-action="squawk-new" data-ac="${list[0] ? list[0].aircraftId : ''}">+ Reportar</button></div>${t}</div>` : t;
  },

  mantenimiento() {
    const selAc = App.ui.maintAc && DB.ac(App.ui.maintAc);
    const acBar = `<div class="toolbar ac-picker ac-picker-lg">
      <button class="btn ${selAc ? '' : 'active'}" data-action="maint-ac" data-ac="">Todas</button>
      ${DB.s.aircraft.map(ac => `<button class="btn ${selAc && selAc.id === ac.id ? 'active' : ''}" data-action="maint-ac" data-ac="${ac.id}"><span class="dot" style="background:${ac.color}"></span> ${U.esc(ac.matricula)}</button>`).join('')}
    </div>`;
    const topBar = `<div class="toolbar"><span class="spacer"></span>
        <button class="btn" data-action="squawk-new" data-ac="${selAc ? selAc.id : ''}">⚠ Reportar novedad</button>
        ${App.canMaint ? `<button class="btn" data-action="export-maint">⬇ CSV</button><button class="btn btn-accent" data-action="maint-new" data-ac="${selAc ? selAc.id : ''}">+ Registrar trabajo</button>` : ''}</div>`;
    if (selAc) return { title: 'Mantenimiento', html: topBar + acBar + this.maintFicha(selAc) };
    const tbo = DB.s.aircraft.map(a => `<tr><td><b>${U.esc(a.matricula)}</b></td><td>${U.esc(a.motor)}</td><td class="num">${U.num(a.motorTSO)}</td><td class="num">${U.int(a.motorTBO)}</td><td style="min-width:140px">${App.progress(a.motorTSO / a.motorTBO * 100, a.motorTSO >= a.motorTBO ? 'danger' : a.motorTBO - a.motorTSO < 100 ? 'warn' : 'info')}<div class="small">${U.num(a.motorTBO - a.motorTSO)} h restantes</div></td>
      <td class="num">${U.num(a.heliceTSO)} / ${U.int(a.heliceTBO)}</td></tr>`);
    const yearStart = U.today().slice(0, 4) + '-01-01';
    const cost = DB.s.maintRecords.filter(r => r.fecha >= yearStart).reduce((t, r) => t + Number(r.costo || 0), 0);
    const open = DB.s.squawks.filter(q => q.estado === 'abierta');
    const html = topBar + acBar + `
      <div class="grid g4">
        <div class="card kpi link ${DB.s.aircraft.some(a => !DB.aircraftStatus(a).ok) ? 'accent' : ''}" data-action="maint-kpi" data-k="tierra"><div class="label">Aeronaves en tierra</div><div class="value">${DB.s.aircraft.filter(a => !DB.aircraftStatus(a).ok).length}</div></div>
        <div class="card kpi link" data-action="maint-kpi" data-k="tareas"><div class="label">Tareas vencidas / próximas</div><div class="value">${DB.s.maintItems.filter(i => DB.itemStatus(i).estado === 'vencido').length} / ${DB.s.maintItems.filter(i => DB.itemStatus(i).estado === 'proximo').length}</div></div>
        <div class="card kpi link" data-action="maint-kpi" data-k="novedades"><div class="label">Novedades abiertas</div><div class="value">${open.length}</div><div class="sub">${open.filter(q => q.severidad === 'grounding').length} impiden el vuelo</div></div>
        <div class="card kpi link" data-action="maint-kpi" data-k="costo"><div class="label">Costo mantenimiento ${U.today().slice(0, 4)}</div><div class="value">${App.isPilot ? '—' : U.money(cost)}</div></div>
      </div>
      <div class="section">${this.maintItemsTable(null)}</div>
      <div class="section">${this.squawkTable(DB.s.squawks.filter(q => q.estado === 'abierta' || q.fecha >= U.isoDate(U.addDays(U.today(), -90))), true)}</div>
      <div class="card section"><div class="card-head"><h3>Motores y hélices (TBO)</h3></div>${App.table(['Aeronave', 'Motor', { t: 'TSO motor', c: 'num' }, { t: 'TBO', c: 'num' }, 'Avance', { t: 'Hélice TSO/TBO', c: 'num' }], tbo)}</div>
      <div class="card section"><div class="card-head"><h3>Historial de trabajos</h3></div>${this.maintRecordsTable(DB.s.maintRecords)}</div>`;
    return { title: 'Mantenimiento', html };
  },

  // Ficha de mantenimiento de una aeronave
  maintFicha(ac, noLink) {
    const st = DB.aircraftStatus(ac);
    const items = DB.s.maintItems.filter(i => i.aircraftId === ac.id).map(i => DB.itemStatus(i));
    const open = DB.s.squawks.filter(q => q.aircraftId === ac.id && q.estado === 'abierta');
    const recs = DB.s.maintRecords.filter(r => r.aircraftId === ac.id);
    const yearStart = U.today().slice(0, 4) + '-01-01';
    const cost = recs.filter(r => r.fecha >= yearStart).reduce((t, r) => t + Number(r.costo || 0), 0);
    const last = recs.slice().sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
    const tboPct = ac.motorTBO ? ac.motorTSO / ac.motorTBO * 100 : 0;
    const hPct = ac.heliceTBO ? ac.heliceTSO / ac.heliceTBO * 100 : 0;
    const statusBox = !st.ok ? `<div class="msg danger"><b>Aeronave no disponible para vuelo:</b><ul>${st.reasons.map(r => `<li>${U.esc(r)}</li>`).join('')}</ul></div>` : st.warnings.length ? `<div class="msg warn"><b>Avisos:</b><ul>${st.warnings.map(r => `<li>${U.esc(r)}</li>`).join('')}</ul></div>` : '<div class="msg ok">Aeronave operativa, sin observaciones.</div>';
    return `<div class="hero">
        ${App.sil('#f5b301')}
        <div><div class="ac-reg">${U.esc(ac.matricula)}</div><div class="muted">${U.esc(ac.fabricante)} ${U.esc(ac.modelo)} · ${ac.anio || ''} · S/N ${U.esc(ac.serie || '—')}</div><div style="margin-top:6px">${App.acBadge(ac)}</div></div>
        <div class="hero-stats">
          <div class="hs"><div class="l">Horómetro</div><div class="v">${U.num(ac.hobbs)}</div></div>
          <div class="hs"><div class="l">Tacómetro</div><div class="v">${U.num(ac.tach)}</div></div>
          <div class="hs"><div class="l">TT fuselaje</div><div class="v">${U.num(ac.horasFuselaje)}</div></div>
        </div></div>
      ${noLink ? '' : `<div class="toolbar"><a class="btn btn-sm" href="#/aeronave/${ac.id}">Ver ficha completa de la aeronave →</a></div>`}
      ${statusBox}
      <div class="grid g4 section">
        <div class="card kpi link" data-action="maint-kpi" data-k="tareas" data-ac="${ac.id}"><div class="label">Tareas vencidas / próximas</div><div class="value">${items.filter(x => x.estado === 'vencido').length} / ${items.filter(x => x.estado === 'proximo').length}</div><div class="sub">${items.length} tareas en el programa</div></div>
        <div class="card kpi link" data-action="maint-kpi" data-k="novedades" data-ac="${ac.id}"><div class="label">Novedades abiertas</div><div class="value">${open.length}</div><div class="sub">${open.filter(q => q.severidad === 'grounding').length} impiden el vuelo</div></div>
        <div class="card kpi link" data-action="maint-kpi" data-k="ultimo" data-ac="${ac.id}"><div class="label">Último trabajo</div><div class="value" style="font-size:20px">${last ? U.fmtDate(last.fecha) : '—'}</div><div class="sub">${last ? U.esc(last.descripcion) : 'Sin registros'}</div></div>
        <div class="card kpi link" data-action="maint-kpi" data-k="costo" data-ac="${ac.id}"><div class="label">Costo ${U.today().slice(0, 4)}</div><div class="value">${App.isPilot ? '—' : U.money(cost)}</div><div class="sub">${recs.length} trabajos en total</div></div>
      </div>
      <div class="card section"><div class="card-head"><h3>Motor y hélice</h3></div>
        <dl class="dl"><dt>Motor</dt><dd>${U.esc(ac.motor || '—')}</dd><dt>Hélice</dt><dd>${U.esc(ac.helice || '—')}</dd></dl>
        <div class="section"><div class="ac-row"><span>Motor · TSO ${U.num(ac.motorTSO)} h de TBO ${U.int(ac.motorTBO)} h</span><b>${U.num(ac.motorTBO - ac.motorTSO)} h restantes</b></div>${App.progress(tboPct, tboPct >= 100 ? 'danger' : tboPct > 90 ? 'warn' : 'info')}</div>
        <div class="section"><div class="ac-row"><span>Hélice · TSO ${U.num(ac.heliceTSO)} h de TBO ${U.int(ac.heliceTBO)} h</span><b>${U.num(ac.heliceTBO - ac.heliceTSO)} h restantes</b></div>${App.progress(hPct, hPct >= 100 ? 'danger' : hPct > 90 ? 'warn' : 'info')}</div>
      </div>
      <div class="section">${this.maintItemsTable(ac.id)}</div>
      <div class="section">${this.squawkTable(DB.s.squawks.filter(q => q.aircraftId === ac.id), true)}</div>
      <div class="card section"><div class="card-head"><h3>Historial de trabajos</h3></div>${this.maintRecordsTable(recs)}</div>`;
  },

  /* ============================ COMBUSTIBLE ============================ */
  fuelLogTable(logs) {
    return App.table(['Fecha', 'Aeronave', 'Litros', 'Origen', 'Registrado por', { t: 'Valor', c: 'num' }, 'Notas'],
      logs.map(l => `<tr><td>${U.fmtDate(l.fecha)}</td><td><b>${U.esc(DB.acName(l.aircraftId))}</b></td><td class="num">${l.origen === 'ajuste' ? (l.litros > 0 ? '+' : '') : ''}${U.int(l.litros)} L</td>
        <td>${l.origen === 'ajuste' ? App.badge('Medición / ajuste', 'b-info') : U.esc((COMB_ORIGEN.find(o => o[0] === l.origen) || [, l.origen])[1])}</td><td>${U.esc(DB.userName(l.userId))}</td>
        <td class="num">${l.origen === 'ajuste' ? '—' : U.money(l.litros * (l.precioL || 0))}</td><td class="small">${U.esc(l.notas || '')}</td></tr>`), 'Sin cargas registradas');
  },

  combustible() {
    const s = DB.s, fs = s.fuelStock;
    const mStart = U.today().slice(0, 7) + '-01';
    const mes = s.fuelLogs.filter(l => l.fecha >= mStart && l.origen !== 'ajuste');
    const lMes = mes.reduce((t, l) => t + l.litros, 0);
    const rows = s.aircraft.map(a => {
      const real = DB.fuelRate(a.id);
      const diff = real ? (real / a.consumoLh - 1) * 100 : null;
      return `<tr><td><span class="dot" style="background:${a.color}"></span> <b>${U.esc(a.matricula)}</b></td><td class="num">${U.num(a.consumoLh)}</td><td class="num">${real ? U.num(real) : '—'}</td>
        <td class="num">${diff === null ? '—' : `<span style="color:${Math.abs(diff) > 12 ? 'var(--danger)' : 'inherit'}">${diff > 0 ? '+' : ''}${U.num(diff, 0)}%</span>`}</td>
        ${App.isMec ? '' : `<td><div class="actions"><button class="btn btn-sm" data-action="fuel-new" data-ac="${a.id}">Cargar</button></div></td>`}</tr>`;
    });
    const consumo = `<div class="card ${App.isMec ? '' : 'section'}"><div class="card-head"><h3>Consumo por aeronave</h3></div>
        ${App.table(['Aeronave', { t: 'Nominal L/h', c: 'num' }, { t: 'Real L/h*', c: 'num' }, { t: 'Desvío', c: 'num' }, ...(App.isMec ? [] : [''])], rows)}
        <p class="small muted">* Promedio de los últimos 10 vuelos, calculado con el combustible al inicio menos el remanente informado al terminar.</p></div>
      <div class="grid g2 section">
        <div class="card"><div class="card-head"><h3>Consumo real vs nominal (L/h)</h3></div><canvas class="chart" id="chFuelCmp"></canvas></div>
        <div class="card"><div class="card-head"><h3>Litros cargados por mes</h3></div><canvas class="chart" id="chFuelMes"></canvas></div>
      </div>`;
    const charts = () => App.chart(() => {
      Charts.hbar(document.getElementById('chFuelCmp'), s.aircraft.map(a => ({ label: a.matricula, value: DB.fuelRate(a.id), ref: a.consumoLh, color: a.color })), v => U.num(v) + ' L/h');
      const m = this.lastMonths(6);
      Charts.bar(document.getElementById('chFuelMes'), { labels: m.map(x => x.label), stacked: true, series: s.aircraft.map(a => ({ name: a.matricula, color: a.color, values: m.map(x => s.fuelLogs.filter(l => l.aircraftId === a.id && l.origen !== 'ajuste' && l.fecha.slice(0, 7) === x.key).reduce((t, l) => t + l.litros, 0)) })) });
    });
    // Perfil de mantenimiento: solo consumo por aeronave y litros cargados
    if (App.isMec) { charts(); return { title: 'Combustible', html: consumo }; }
    const logs = s.fuelLogs.filter(l => !App.isPilot || l.userId === App.me.id).sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 50);
    const html = `<div class="toolbar"><span class="spacer"></span>${App.isPilot ? '' : '<button class="btn" data-action="export-fuel">⬇ CSV</button>'}${App.isAdmin ? '<button class="btn" data-action="fuel-buy">🚚 Compra de AVGAS</button>' : ''}<button class="btn btn-accent" data-action="fuel-new">+ Registrar carga</button></div>
      <div class="grid g3">
        <div class="card kpi accent"><div class="label">Estanque del club (AVGAS 100LL)</div><div class="value">${U.int(fs.litros)} L</div><div class="sub">Capacidad ${U.int(fs.capacidad)} L · mínimo ${U.int(DB.cfg.stockMinimo)} L</div>${App.progress(fs.litros / fs.capacidad * 100, fs.litros < DB.cfg.stockMinimo ? 'danger' : 'info')}</div>
        <div class="card kpi"><div class="label">Cargado este mes</div><div class="value">${U.int(lMes)} L</div><div class="sub">${mes.length} cargas</div></div>
        <div class="card kpi"><div class="label">Precio de referencia</div><div class="value">${U.money(DB.cfg.precioAvgas)}</div><div class="sub">por litro</div></div>
      </div>
      ${consumo}
      <div class="card section"><div class="card-head"><h3>${App.isPilot ? 'Mis cargas' : 'Últimas cargas y mediciones'}</h3></div>${this.fuelLogTable(logs)}</div>
      ${App.isPilot ? '' : `<div class="card section"><div class="card-head"><h3>Compras de AVGAS para el estanque</h3></div>${App.table(['Fecha', 'Proveedor', 'Documento', { t: 'Litros', c: 'num' }, { t: 'Precio/L', c: 'num' }, { t: 'Total', c: 'num' }],
        s.fuelPurchases.slice().sort((a, b) => b.fecha.localeCompare(a.fecha)).map(p => `<tr><td>${U.fmtDate(p.fecha)}</td><td>${U.esc(p.proveedor)}</td><td>${U.esc(p.documento || '')}</td><td class="num">${U.int(p.litros)}</td><td class="num">${U.money(p.precioL)}</td><td class="num">${U.money(p.litros * p.precioL)}</td></tr>`))}</div>`}`;
    charts();
    return { title: 'Combustible', html };
  },

  /* ============================ ACEITE ============================ */
  oilLogTable(logs) {
    return App.table(['Fecha', 'Aeronave', 'Tipo', { t: 'Cantidad', c: 'num' }, { t: 'Tach', c: 'num' }, 'Registrado por', 'Notas'],
      logs.map(l => `<tr><td>${U.fmtDate(l.fecha)}</td><td><b>${U.esc(DB.acName(l.aircraftId))}</b></td><td>${l.tipo === 'cambio' ? App.badge('Cambio', 'b-info') : App.badge('Reposición')}</td><td class="num">${U.num(l.qt)} qt</td><td class="num">${U.num(l.tach)}</td><td>${U.esc(DB.userName(l.userId))}</td><td class="small">${U.esc(l.notas || '')}</td></tr>`), 'Sin registros de aceite');
  },

  aceite() {
    const s = DB.s;
    const rows = s.aircraft.map(a => {
      const o = DB.oilRate(a.id);
      const item = s.maintItems.find(i => i.aircraftId === a.id && i.clave === 'aceite');
      const ist = item ? DB.itemStatus(item) : null;
      const high = a.aceiteConsumoMaxQtH && o.rate > a.aceiteConsumoMaxQtH;
      return `<tr class="${high ? 'row-warn' : ''}"><td><span class="dot" style="background:${a.color}"></span> <b>${U.esc(a.matricula)}</b></td><td class="num">${a.aceiteCapQt} / ${a.aceiteMinQt} qt</td>
        <td class="num">${o.lastChange ? U.fmtDate(o.lastChange.fecha) : '—'}</td><td class="num">${U.num(o.horas)} h</td><td class="num">${U.num(o.added)} qt</td>
        <td class="num"><b>${U.num(o.rate, 2)}</b></td><td class="num">${a.aceiteConsumoMaxQtH}</td>
        <td>${high ? App.badge('Consumo alto', 'b-danger') : App.badge('Normal', 'b-ok')}</td>
        <td>${ist ? App.stateBadge(ist.estado) + ` <span class="small">${ist.remH !== null ? U.num(ist.remH) + ' h' : ''}</span>` : '—'}</td>
        ${App.isMec ? '' : `<td><div class="actions"><button class="btn btn-sm" data-action="oil-new" data-ac="${a.id}">Registrar</button></div></td>`}</tr>`;
    });
    const logs = s.oilLogs.filter(l => !App.isPilot || l.userId === App.me.id).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.tach - a.tach).slice(0, 60);
    // Perfil de mantenimiento: solo consumo por aeronave y aceite agregado, sin registrar
    const html = `${App.isMec ? '' : '<div class="toolbar"><span class="spacer"></span><button class="btn btn-accent" data-action="oil-new">+ Registrar aceite</button></div>'}
      <div class="card"><div class="card-head"><h3>Control de aceite por aeronave</h3></div>
        ${App.table(['Aeronave', { t: 'Capacidad / mín.', c: 'num' }, { t: 'Último cambio', c: 'num' }, { t: 'Horas desde cambio', c: 'num' }, { t: 'Agregado', c: 'num' }, { t: 'Consumo qt/h', c: 'num' }, { t: 'Máx. qt/h', c: 'num' }, 'Consumo', 'Próximo cambio', ...(App.isMec ? [] : [''])], rows)}
        <p class="small muted">El consumo se calcula como el aceite repuesto desde el último cambio dividido por las horas de tacómetro voladas. Un aumento sostenido puede indicar desgaste de anillos, guías de válvulas o fugas: consulte con su CMA.</p></div>
      <div class="card section"><div class="card-head"><h3>Consumo de aceite (qt/h) · la línea marca el máximo aceptable</h3></div><canvas class="chart" id="chOil"></canvas></div>
      ${App.isMec ? '' : `<div class="card section"><div class="card-head"><h3>Registro</h3></div>${this.oilLogTable(logs)}</div>`}`;
    App.chart(() => Charts.hbar(document.getElementById('chOil'), s.aircraft.map(a => ({ label: a.matricula, value: DB.oilRate(a.id).rate, ref: a.aceiteConsumoMaxQtH, color: a.color })), v => U.num(v, 2) + ' qt/h'));
    return { title: 'Aceite', html };
  },

  /* ============================ PILOTOS ============================ */
  pilotos() {
    const rows = DB.s.users.slice().sort((a, b) => a.nombre.localeCompare(b.nombre)).map(u => {
      const ps = DB.pilotStatus(u);
      const bal = DB.balance(u.id);
      const vb = f => { if (!f) return '—'; const d = U.daysUntil(f); return `<span style="color:${d < 0 ? 'var(--danger)' : d <= DB.cfg.avisoDias ? 'var(--warn)' : 'inherit'}">${U.fmtDate(f)}</span>`; };
      return `<tr class="${!u.activo ? '' : ps.reasons.length ? 'row-danger' : ps.warnings.length ? 'row-warn' : ''}" style="${u.activo ? '' : 'opacity:.55'}">
        <td><b>${U.esc(u.nombre)}</b><div class="small muted">${U.esc(u.usuario)} · ${U.esc(u.email || '')}</div></td><td>${App.badge(ROLE_LABEL[u.rol], u.rol === 'admin' ? 'b-info' : '')}</td>
        <td class="small">${U.esc(u.licTipo || '—')}${u.licNumero ? ' N° ' + U.esc(u.licNumero) : ''}</td><td class="small">${vb(u.licVence)}</td><td class="small">${vb(u.medVence)}</td>
        <td class="num">${u.rol === 'mecanico' ? '—' : U.num(u.horasTotales)}</td><td class="small">${(u.habilitaciones || []).map(id => DB.acName(id)).join(', ') || '—'}</td>
        <td class="num" style="color:${bal < 0 ? 'var(--danger)' : 'inherit'}">${u.rol === 'mecanico' ? '—' : U.money(bal)}</td>
        <td>${!u.activo ? App.badge('Inactivo') : ps.reasons.length ? App.badge('Restringido', 'b-danger') : App.badge('Habilitado', 'b-ok')}</td>
        <td><div class="actions"><button class="btn btn-sm" data-action="user-edit" data-id="${u.id}">Editar</button></div></td></tr>`;
    });
    const html = `<div class="toolbar"><span class="spacer"></span><button class="btn btn-accent" data-action="user-new">+ Nuevo usuario</button></div>
      <div class="card">${App.table(['Nombre', 'Perfil', 'Licencia', 'Vence licencia', 'Vence médico', { t: 'Horas', c: 'num' }, 'Habilitado en', { t: 'Saldo', c: 'num' }, 'Estado', ''], rows)}</div>
      <p class="small muted">Un piloto queda restringido para reservar si su licencia o certificado médico está vencido, si no está habilitado en la aeronave o si su saldo deudor supera el límite configurado.</p>`;
    return { title: 'Pilotos y usuarios', html };
  },

  /* ============================ CUENTAS ============================ */
  statement(userId) {
    const tx = DB.s.transactions.filter(t => t.userId === userId).sort((a, b) => a.fecha.localeCompare(b.fecha));
    let run = 0;
    const rows = tx.map(t => { run += (t.tipo === 'abono' ? 1 : -1) * t.monto; return { t, run }; }).reverse().map(({ t, run }) =>
      `<tr><td>${U.fmtDate(t.fecha)}</td><td>${U.esc(t.concepto)}</td><td class="num">${t.tipo === 'cargo' ? U.money(t.monto) : ''}</td><td class="num" style="color:var(--ok)">${t.tipo === 'abono' ? U.money(t.monto) : ''}</td><td class="num"><b>${U.money(run)}</b></td>${App.isAdmin ? `<td><div class="actions"><button class="btn btn-sm btn-danger" data-action="tx-del" data-id="${t.id}">✕</button></div></td>` : ''}</tr>`);
    return App.table(['Fecha', 'Concepto', { t: 'Cargo', c: 'num' }, { t: 'Abono', c: 'num' }, { t: 'Saldo', c: 'num' }, ...(App.isAdmin ? [''] : [])], rows, 'Sin movimientos');
  },

  cuenta() {
    const me = App.me, bal = DB.balance(me.id);
    const mStart = U.today().slice(0, 7) + '-01';
    const cargosMes = DB.s.transactions.filter(t => t.userId === me.id && t.tipo === 'cargo' && t.fecha >= mStart).reduce((s, t) => s + t.monto, 0);
    return {
      title: 'Mi cuenta', html: `<div class="grid g3"><div class="card kpi accent"><div class="label">Saldo actual</div><div class="value">${U.money(bal)}</div><div class="sub">${bal < 0 ? 'Monto adeudado al club' : 'Saldo a favor'}</div></div>
      <div class="card kpi"><div class="label">Cargos de este mes</div><div class="value">${U.money(cargosMes)}</div></div>
      <div class="card kpi"><div class="label">Límite de crédito</div><div class="value">${U.money(DB.cfg.limiteSaldo)}</div><div class="sub">${DB.cfg.bloquearSaldo ? 'Superado este límite no podrá reservar' : 'Sin bloqueo automático'}</div></div></div>
      <div class="card section"><div class="card-head"><h3>Estado de cuenta</h3><button class="btn btn-sm" data-action="export-statement" data-id="${me.id}">⬇ CSV</button></div>${this.statement(me.id)}</div>`
    };
  },

  cuentas(id) {
    if (id) {
      const u = DB.user(id);
      return { title: 'Estado de cuenta · ' + (u ? u.nombre : ''), html: `<div class="toolbar"><a class="btn btn-sm" href="#/cuentas">← Cuentas</a><span class="spacer"></span><button class="btn btn-sm" data-action="export-statement" data-id="${id}">⬇ CSV</button><button class="btn btn-sm" data-action="tx-new" data-id="${id}" data-tipo="cargo">+ Cargo</button><button class="btn btn-sm btn-accent" data-action="tx-new" data-id="${id}" data-tipo="abono">+ Registrar pago</button></div>
        <div class="card kpi accent" style="max-width:320px"><div class="label">Saldo</div><div class="value">${U.money(DB.balance(id))}</div></div>
        <div class="card section">${this.statement(id)}</div>` };
    }
    const users = DB.s.users.filter(u => u.rol !== 'mecanico');
    const total = users.reduce((s, u) => s + Math.min(0, DB.balance(u.id)), 0);
    const mStart = U.today().slice(0, 7) + '-01';
    const ingresos = DB.s.transactions.filter(t => t.tipo === 'abono' && t.fecha >= mStart).reduce((s, t) => s + t.monto, 0);
    const vuelosMes = DB.s.flights.filter(f => f.fecha >= mStart).reduce((s, f) => s + f.costo, 0);
    const rows = users.map(u => {
      const bal = DB.balance(u.id);
      const lastPay = DB.s.transactions.filter(t => t.userId === u.id && t.tipo === 'abono').sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
      return `<tr class="${bal < -DB.cfg.limiteSaldo ? 'row-danger' : ''}"><td><b>${U.esc(u.nombre)}</b></td><td>${u.activo ? 'Activo' : 'Inactivo'}</td><td>${lastPay ? U.fmtDate(lastPay.fecha) + ' · ' + U.money(lastPay.monto) : '—'}</td>
        <td class="num" style="color:${bal < 0 ? 'var(--danger)' : 'var(--ok)'}"><b>${U.money(bal)}</b></td>
        <td><div class="actions"><button class="btn btn-sm" data-action="go" data-href="#/cuentas/${u.id}">Estado de cuenta</button><button class="btn btn-sm btn-accent" data-action="tx-new" data-id="${u.id}" data-tipo="abono">Pago</button></div></td></tr>`;
    });
    return {
      title: 'Cuentas de socios', html: `<div class="toolbar"><span class="spacer"></span><button class="btn" data-action="fees-gen">Generar cuotas del mes</button></div>
      <div class="grid g3"><div class="card kpi accent"><div class="label">Deuda total de socios</div><div class="value">${U.money(-total)}</div></div>
      <div class="card kpi"><div class="label">Cargos por vuelos (mes)</div><div class="value">${U.money(vuelosMes)}</div></div>
      <div class="card kpi"><div class="label">Pagos recibidos (mes)</div><div class="value">${U.money(ingresos)}</div></div></div>
      <div class="card section">${App.table(['Socio', 'Estado', 'Último pago', { t: 'Saldo', c: 'num' }, ''], rows)}</div>`
    };
  },

  /* ============================ REPORTES ============================ */
  lastMonths(n) {
    const out = [], d = new Date(); d.setDate(1);
    for (let i = n - 1; i >= 0; i--) {
      const x = new Date(d.getFullYear(), d.getMonth() - i, 1);
      out.push({ key: `${x.getFullYear()}-${U.pad(x.getMonth() + 1)}`, label: `${U.monthName(x.getMonth())}${n > 6 ? '' : ' ' + String(x.getFullYear()).slice(2)}` });
    }
    return out;
  },

  repData() {
    const s = DB.s, n = App.ui.repMeses;
    const months = this.lastMonths(n);
    const from = months[0].key + '-01';
    const fl = s.flights.filter(f => f.fecha >= from);
    const mr = s.maintRecords.filter(r => r.fecha >= from);
    const sum = s.aircraft.map(a => {
      const f = fl.filter(x => x.aircraftId === a.id);
      const h = f.reduce((t, x) => t + x.hobbsFin - x.hobbsIni, 0);
      const mc = mr.filter(r => r.aircraftId === a.id).reduce((t, r) => t + Number(r.costo || 0), 0);
      return { a, n: f.length, h, at: f.reduce((t, x) => t + (x.aterrizajes || 0), 0), L: f.reduce((t, x) => t + (x.consumidoL || 0), 0), q: s.oilLogs.filter(o => o.aircraftId === a.id && o.tipo === 'reposicion' && o.fecha >= from).reduce((t, o) => t + o.qt, 0), ing: f.reduce((t, x) => t + (x.costo || 0), 0), mc, dias: mr.filter(r => r.aircraftId === a.id).reduce((t, r) => t + (r.diasFuera || 0), 0) };
    });
    const pil = DB.pilots().map(u => { const f = fl.filter(x => x.pilotId === u.id); return { u, n: f.length, h: f.reduce((t, x) => t + x.hobbsFin - x.hobbsIni, 0), ing: f.reduce((t, x) => t + (x.costo || 0), 0) }; }).filter(x => x.h > 0).sort((a, b) => b.h - a.h);
    const totH = sum.reduce((t, x) => t + x.h, 0);
    return { s, n, months, from, fl, mr, sum, pil, totH };
  },

  reportes() {
    if (App.isMec) return this.repMant();
    const { s, n, months, fl, sum, pil, totH } = this.repData();
    const exp = [['vuelos', '✈', 'Vuelos', 'Horas, pilotos y detalle de cada vuelo'], ['mant', '🔧', 'Mantenimiento', 'Estado, programa, novedades y costos'],
      ['comb', '⛽', 'Combustible', 'Consumo, cargas y compras de AVGAS'], ['res', '📅', 'Reservas', 'Uso por aeronave, piloto y detalle']];
    const html = `<div class="toolbar"><select id="repN">${[[3, 'Últimos 3 meses'], [6, 'Últimos 6 meses'], [12, 'Últimos 12 meses']].map(([v, l]) => `<option value="${v}" ${n == v ? 'selected' : ''}>${l}</option>`).join('')}</select><span class="spacer"></span>
        <div class="pdf-group"><span class="pdf-label">Descargar PDF</span>${exp.filter(([k]) => k !== 'res' || App.isAdmin).map(([k, ico, t, sub]) => `<button class="btn" data-action="pdf-report" data-k="${k}" title="${sub} · últimos ${n} meses">${ico} ${t}</button>`).join('')}</div>
        <button class="btn" onclick="window.print()">🖨 Imprimir</button></div>
      <div class="grid g4">
        <div class="card kpi link accent" data-action="rep-kpi" data-k="horas"><div class="label">Horas voladas</div><div class="value">${U.num(totH)}</div><div class="sub">${fl.length} vuelos</div></div>
        <div class="card kpi link" data-action="rep-kpi" data-k="ingresos"><div class="label">Ingresos por vuelos</div><div class="value">${U.money(sum.reduce((t, x) => t + x.ing, 0))}</div></div>
        <div class="card kpi link" data-action="rep-kpi" data-k="mant"><div class="label">Costo de mantenimiento</div><div class="value">${U.money(sum.reduce((t, x) => t + x.mc, 0))}</div><div class="sub">${U.money(totH ? sum.reduce((t, x) => t + x.mc, 0) / totH : 0)} por hora volada</div></div>
        <div class="card kpi link" data-action="rep-kpi" data-k="comb"><div class="label">Combustible consumido</div><div class="value">${U.int(sum.reduce((t, x) => t + x.L, 0))} L</div></div>
      </div>
      <div class="grid g2 section">
        <div class="card span2"><div class="card-head"><h3>Horas voladas por mes y aeronave</h3></div><canvas class="chart tall" id="chRepMes"></canvas></div>
        <div class="card"><div class="card-head"><h3>Horas por piloto</h3></div><canvas class="chart" id="chRepPil" style="height:${Math.max(220, pil.length * 30 + 20)}px"></canvas></div>
        <div class="card"><div class="card-head"><h3>Costo de mantenimiento por hora volada</h3></div><canvas class="chart" id="chRepMc"></canvas></div>
      </div>
      <div class="card section"><div class="card-head"><h3>Resumen por aeronave</h3></div>${App.table(['Aeronave', { t: 'Vuelos', c: 'num' }, { t: 'Horas', c: 'num' }, { t: 'Aterrizajes', c: 'num' }, { t: 'Combustible', c: 'num' }, { t: 'L/h', c: 'num' }, { t: 'Aceite repuesto', c: 'num' }, { t: 'Días en taller', c: 'num' }, { t: 'Ingresos', c: 'num' }, { t: 'Mantenimiento', c: 'num' }, { t: 'Mant./h', c: 'num' }],
        sum.map(x => `<tr><td><span class="dot" style="background:${x.a.color}"></span> <b>${U.esc(x.a.matricula)}</b> <span class="muted small">${U.esc(x.a.modelo)}</span></td><td class="num">${x.n}</td><td class="num">${U.num(x.h)}</td><td class="num">${x.at}</td><td class="num">${U.int(x.L)} L</td><td class="num">${x.h ? U.num(x.L / x.h) : '—'}</td><td class="num">${U.num(x.q)} qt</td><td class="num">${x.dias}</td><td class="num">${U.money(x.ing)}</td><td class="num">${U.money(x.mc)}</td><td class="num">${x.h ? U.money(x.mc / x.h) : '—'}</td></tr>`))}</div>`;
    App.chart(() => {
      Charts.bar(document.getElementById('chRepMes'), { labels: months.map(m => m.label), stacked: true, series: s.aircraft.map(a => ({ name: a.matricula, color: a.color, values: months.map(m => fl.filter(f => f.aircraftId === a.id && f.fecha.slice(0, 7) === m.key).reduce((t, f) => t + f.hobbsFin - f.hobbsIni, 0)) })) });
      Charts.hbar(document.getElementById('chRepPil'), pil.map(x => ({ label: x.u.nombre.split(' ')[0] + ' ' + (x.u.nombre.split(' ')[1] || '').slice(0, 1) + '.', value: x.h, color: '#2f80ed' })), v => U.num(v) + ' h');
      Charts.hbar(document.getElementById('chRepMc'), sum.map(x => ({ label: x.a.matricula, value: x.h ? x.mc / x.h : 0, color: x.a.color })), v => U.money(v));
    });
    return { title: 'Reportes', html, after() { document.getElementById('repN').addEventListener('change', e => { App.ui.repMeses = +e.target.value; App.refresh(); }); } };
  },

  /* ---------- Reportes del perfil de mantenimiento: resumen por aeronave ---------- */
  repMant() {
    const s = DB.s, sel = App.ui.repAc && DB.ac(App.ui.repAc);
    if (sel) {
      const oil = s.oilLogs.filter(l => l.aircraftId === sel.id && l.tipo === 'cambio').sort((a, b) => b.fecha.localeCompare(a.fecha));
      const docs = sel.docs || [];
      return { title: `Reporte de mantenimiento · ${sel.matricula}`, html: `<div class="toolbar">
          <button class="btn" data-action="rep-ac" data-ac="">← Todas las aeronaves</button><span class="spacer"></span>
          <button class="btn btn-accent" data-action="pdf-ac-maint" data-ac="${sel.id}">📄 Descargar PDF</button></div>
        ${this.maintFicha(sel, true)}
        <div class="grid g2 section">
          <div class="card"><div class="card-head"><h3>Documentos y certificados</h3></div>${App.table(['Documento', 'Vencimiento', 'Estado'], docs.map(d => { const st = DB.docStatus(d); return `<tr><td><b>${U.esc(d.nombre)}</b></td><td>${d.vence ? U.fmtDate(d.vence) + ` <span class="muted small">(${st.dias} días)</span>` : 'No vence'}</td><td>${App.stateBadge(st.estado)}</td></tr>`; }), 'Sin documentos')}</div>
          <div class="card"><div class="card-head"><h3>Cambios de aceite</h3></div>${App.table(['Fecha', { t: 'Tach', c: 'num' }, { t: 'Cantidad', c: 'num' }, 'Notas'], oil.map(l => `<tr><td>${U.fmtDate(l.fecha)}</td><td class="num">${U.num(l.tach)}</td><td class="num">${U.num(l.qt)} qt</td><td class="small">${U.esc(l.notas || '')}</td></tr>`), 'Sin cambios registrados')}</div>
        </div>` };
    }
    const cards = s.aircraft.map(ac => {
      const st = DB.aircraftStatus(ac);
      const items = s.maintItems.filter(i => i.aircraftId === ac.id).map(i => ({ i, st: DB.itemStatus(i) }));
      const next = items.filter(x => x.st.remH !== null).sort((a, b) => a.st.remH - b.st.remH)[0];
      const venc = items.filter(x => x.st.estado === 'vencido').length, prox = items.filter(x => x.st.estado === 'proximo').length;
      const open = s.squawks.filter(q => q.aircraftId === ac.id && q.estado === 'abierta');
      const last = s.maintRecords.filter(r => r.aircraftId === ac.id).sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
      return `<div class="card ac-card" data-action="rep-ac" data-ac="${ac.id}" style="--c:${ac.color}">
        <div class="ac-top"><div><div class="ac-reg">${U.esc(ac.matricula)}</div><div class="ac-model">${U.esc(ac.fabricante)} ${U.esc(ac.modelo)}</div></div>${App.acBadge(ac)}</div>
        <div class="ac-body">
          <div class="ac-stats">
            <div class="ac-stat"><div class="l">Tacómetro</div><div class="v">${U.num(ac.tach)}</div></div>
            <div class="ac-stat"><div class="l">Motor TSO</div><div class="v">${U.int(ac.motorTSO)}</div></div>
            <div class="ac-stat"><div class="l">Hasta TBO</div><div class="v">${U.int(ac.motorTBO - ac.motorTSO)}</div></div>
          </div>
          ${next ? `<div class="ac-row"><span>🔧 ${U.esc(next.i.nombre)}</span><b>${next.st.remH <= 0 ? 'VENCIDO' : U.num(next.st.remH) + ' h'}</b></div>` : ''}
          <div class="ac-row"><span>📋 Tareas vencidas / próximas</span><b>${venc} / ${prox}</b></div>
          <div class="ac-row"><span>⚠ Novedades abiertas</span><b>${open.length}</b></div>
          <div class="ac-row"><span>🗓 Último trabajo</span><b>${last ? U.fmtDate(last.fecha) : '—'}</b></div>
          ${st.reasons.length ? `<div class="ac-alerts">${st.reasons.slice(0, 2).map(r => `<div style="color:var(--danger)">⛔ ${U.esc(r)}</div>`).join('')}</div>` : ''}
          <div class="small" style="color:var(--sky);font-weight:600">Ver detalle e historial →</div>
        </div></div>`;
    }).join('');
    return { title: 'Reportes', html: `<p class="muted" style="margin-top:0">Resumen de mantenimiento por aeronave. Presione una aeronave para ver su detalle completo e historial, y descargarlo en PDF.</p><div class="fleet">${cards}</div>` };
  },

  /* ============================ AVISOS ============================ */
  avisos() {
    const list = DB.s.notices.slice().sort((a, b) => b.fecha.localeCompare(a.fecha));
    return {
      title: 'Avisos', html: `<div class="toolbar"><span class="spacer"></span>${App.isAdmin ? '<button class="btn btn-accent" data-action="notice-new">+ Publicar aviso</button>' : ''}</div>
      <div class="card">${list.length ? list.map(n => `<div class="notice ${n.importante ? 'imp' : ''}"><div class="card-head" style="margin:0"><h4 style="flex:1">${U.esc(n.titulo)}</h4>${App.isAdmin ? `<button class="btn btn-sm btn-danger" data-action="notice-del" data-id="${n.id}">✕</button>` : ''}</div><div class="small muted">${U.fmtDate(n.fecha)} · ${U.esc(DB.userName(n.autor))}</div><p style="margin:6px 0 0;white-space:pre-line">${U.esc(n.texto)}</p></div>`).join('') : '<div class="empty">Sin avisos publicados.</div>'}</div>`
    };
  },

  /* ============================ PERFIL ============================ */
  perfil() {
    const u = App.me, ps = DB.pilotStatus(u);
    const d90 = U.isoDate(U.addDays(U.today(), -90));
    const mine = DB.s.flights.filter(f => f.pilotId === u.id);
    const ld90 = mine.filter(f => f.fecha >= d90).reduce((t, f) => t + (f.aterrizajes || 0), 0);
    const byAc = DB.s.aircraft.map(a => ({ a, h: mine.filter(f => f.aircraftId === a.id).reduce((t, f) => t + f.hobbsFin - f.hobbsIni, 0) })).filter(x => x.h > 0);
    const flies = u.rol !== 'mecanico';
    return {
      title: 'Mi perfil', html: `<div class="grid g2">
      <div class="card"><div class="card-head"><h3>Datos personales</h3><button class="btn btn-sm" data-action="me-edit">Editar</button><button class="btn btn-sm" data-action="me-pass">Cambiar contraseña</button></div>
        <dl class="dl"><dt>Nombre</dt><dd>${U.esc(u.nombre)}</dd><dt>Usuario</dt><dd>${U.esc(u.usuario)}</dd><dt>Perfil</dt><dd>${ROLE_LABEL[u.rol]}</dd><dt>RUT</dt><dd>${U.esc(u.rut || '—')}</dd><dt>Correo</dt><dd>${U.esc(u.email || '—')}</dd><dt>Teléfono</dt><dd>${U.esc(u.telefono || '—')}</dd>${u.socioDesde ? `<dt>Socio desde</dt><dd>${U.fmtDate(u.socioDesde)}</dd>` : ''}</dl></div>
      ${flies ? `<div class="card"><div class="card-head"><h3>Licencia y habilitaciones</h3></div>
        ${ps.reasons.length ? `<div class="msg danger"><ul>${ps.reasons.map(r => `<li>${U.esc(r)}</li>`).join('')}</ul></div>` : ''}${ps.warnings.length ? `<div class="msg warn"><ul>${ps.warnings.map(r => `<li>${U.esc(r)}</li>`).join('')}</ul></div>` : ''}
        <dl class="dl"><dt>Licencia</dt><dd>${U.esc(u.licTipo || '—')} ${u.licNumero ? 'N° ' + U.esc(u.licNumero) : ''}</dd><dt>Vence</dt><dd>${U.fmtDate(u.licVence)}</dd><dt>Certificado médico</dt><dd>${U.esc(u.medClase || '')} · vence ${U.fmtDate(u.medVence)}</dd>
        <dt>Horas totales</dt><dd>${U.num(u.horasTotales)} h</dd><dt>Habilitado en</dt><dd>${(u.habilitaciones || []).map(id => DB.acName(id)).join(', ') || '—'}</dd>
        <dt>Experiencia reciente</dt><dd>${ld90} aterrizajes en 90 días ${ld90 >= 3 ? App.badge('OK para pasajeros', 'b-ok') : App.badge('Menos de 3', 'b-warn')}</dd></dl>
        <p class="small muted">Referencia: para llevar pasajeros se exigen al menos 3 despegues y aterrizajes en los últimos 90 días. Verifique la normativa DGAC vigente.</p></div>` : ''}
      ${flies && byAc.length ? `<div class="card span2"><div class="card-head"><h3>Mis horas por aeronave (registradas en la app)</h3></div><canvas class="chart" id="chMe" style="height:${byAc.length * 34 + 20}px"></canvas></div>` : ''}
      </div>`,
      after() { if (byAc.length) Charts.hbar(document.getElementById('chMe'), byAc.map(x => ({ label: x.a.matricula, value: x.h, color: x.a.color })), v => U.num(v) + ' h'); }
    };
  },

  /* ============================ CONFIGURACIÓN ============================ */
  config() {
    const c = DB.cfg;
    const audit = DB.s.audit.slice(0, 150);
    return {
      title: 'Configuración', html: `<div class="grid g2">
      <div class="card"><div class="card-head"><h3>Parámetros del club</h3></div><form id="cfgForm">${App.fields([
        { t: 'sec', l: 'Club' },
        { n: 'club', l: 'Nombre del club', v: c.club, req: 1, full: 1 },
        { n: 'aerodromo', l: 'Aeródromo base (OACI)', v: c.aerodromo, req: 1 },
        { n: 'aerodromoInfo', l: 'Descripción del aeródromo', v: c.aerodromoInfo },
        { t: 'sec', l: 'Cobros' },
        { n: 'precioAvgas', l: 'Precio AVGAS por litro ($)', t: 'number', v: c.precioAvgas, min: 0 },
        { n: 'cuotaSocial', l: 'Cuota social mensual ($)', t: 'number', v: c.cuotaSocial, min: 0 },
        { n: 'cobroBase', l: 'Horas que se cobran', t: 'select', v: c.cobroBase, o: [['hobbs', 'Horómetro'], ['tach', 'Tacómetro']] },
        { n: 'limiteSaldo', l: 'Límite de saldo deudor ($)', t: 'number', v: c.limiteSaldo, min: 0 },
        { n: 'bloquearSaldo', l: 'Bloquear reservas si se supera el límite', t: 'checkbox', v: c.bloquearSaldo, full: 1 },
        { t: 'sec', l: 'Reservas' },
        { n: 'requiereAprobacion', l: 'Las reservas de pilotos requieren aprobación del administrador', t: 'checkbox', v: c.requiereAprobacion, full: 1 },
        { n: 'maxHorasReserva', l: 'Duración máxima de una reserva local (h)', t: 'number', v: c.maxHorasReserva, min: 1, hint: 'Las travesías no tienen este límite' },
        { n: 'maxDiasAnticipacion', l: 'Anticipación máxima (días)', t: 'number', v: c.maxDiasAnticipacion, min: 1 },
        { n: 'horaInicio', l: 'Inicio de operación (hora)', t: 'number', v: c.horaInicio, min: 0, max: 23 },
        { n: 'horaFin', l: 'Término de operación (hora)', t: 'number', v: c.horaFin, min: 1, max: 24 },
        { t: 'sec', l: 'Alertas' },
        { n: 'avisoDias', l: 'Avisar vencimientos con (días)', t: 'number', v: c.avisoDias, min: 1 },
        { n: 'avisoHoras', l: 'Avisar mantenimiento con (horas)', t: 'number', v: c.avisoHoras, min: 1 },
        { n: 'stockMinimo', l: 'Stock mínimo del estanque (L)', t: 'number', v: c.stockMinimo, min: 0 },
        { n: 'stockCap', l: 'Capacidad del estanque (L)', t: 'number', v: DB.s.fuelStock.capacidad, min: 0 }
      ])}<div class="form-actions"><button class="btn btn-primary" type="submit">Guardar configuración</button></div></form></div>
      <div>
        <div class="card"><div class="card-head"><h3>Respaldo de datos</h3></div>
          <p class="small muted">Los datos se guardan en este navegador. Descargue respaldos periódicos y úselos para trasladar la información a otro equipo.</p>
          <div class="grid g2"><button class="btn btn-primary btn-block" data-action="backup">⬇ Descargar respaldo</button><label class="btn btn-block" style="justify-content:center">⬆ Restaurar respaldo<input type="file" id="restoreFile" accept=".json,application/json" hidden></label></div>
          <div class="section"><button class="btn btn-danger btn-block" data-action="reset-demo">Reiniciar con datos de demostración</button></div>
          <div class="section"><button class="btn btn-danger btn-block" data-action="reset-empty">Comenzar con el club vacío (conserva usuarios y aeronaves)</button></div>
        </div>
        <div class="card section"><div class="card-head"><h3>Registro de actividad</h3></div><div style="max-height:420px;overflow:auto">${App.table(['Fecha', 'Usuario', 'Acción'], audit.map(a => `<tr><td class="nowrap small">${U.fmtDT(a.fecha)}</td><td class="small">${U.esc(DB.userName(a.user))}</td><td class="small">${U.esc(a.accion)}</td></tr>`))}</div></div>
      </div></div>`,
      after() {
        document.getElementById('cfgForm').addEventListener('submit', e => {
          e.preventDefault();
          const d = App.read(e.target);
          DB.s.fuelStock.capacidad = d.stockCap || DB.s.fuelStock.capacidad; delete d.stockCap;
          if (d.horaFin <= d.horaInicio) return App.toast('La hora de término debe ser posterior a la de inicio', true);
          Object.assign(DB.s.config, d);
          DB.log(App.me.id, 'Configuración actualizada'); DB.save(); App.applyBranding(); App.toast('Configuración guardada'); App.refresh();
        });
        document.getElementById('restoreFile').addEventListener('change', e => Actions.restore(e.target.files[0]));
      }
    };
  }
};
