/* =========================================================
   Almacenamiento, modelo de datos y reglas de negocio
   Los datos se guardan en el navegador (localStorage).
   ========================================================= */
const STORE_KEY = 'cac_flota_v2';

const DB = {
  s: null,

  load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      this.s = raw ? JSON.parse(raw) : null;
    } catch (e) { this.s = null; }
    if (!this.s || !this.s.version) { this.s = Seed.build(); this.save(); }
    this.migrate();
  },
  save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(this.s)); }
    catch (e) { alert('No fue posible guardar los datos en este navegador: ' + e.message); }
  },
  migrate() {
    const d = this.s;
    ['users', 'aircraft', 'maintItems', 'maintRecords', 'squawks', 'reservations', 'flights', 'fuelLogs', 'fuelPurchases', 'oilLogs', 'transactions', 'notices', 'audit']
      .forEach(k => { if (!Array.isArray(d[k])) d[k] = []; });
    d.config = Object.assign(Seed.defaultConfig(), d.config || {});
    if (!d.fuelStock) d.fuelStock = { litros: 0, capacidad: 5000 };
    // Nombres de personas en vez de cargos (datos de ejemplo antiguos)
    const renames = { 'Presidente del Club': 'Andrés Valenzuela', 'Jefe de Mantenimiento': 'Ricardo Pérez' };
    let changed = false;
    d.users.forEach(u => { if (renames[u.nombre]) { u.nombre = renames[u.nombre]; changed = true; } });
    // Se eliminó el perfil de demostración de piloto instructora (jsoto)
    const inst = d.users.find(u => u.usuario === 'jsoto' && u.nombre === 'Javiera Soto');
    if (inst) {
      d.users = d.users.filter(u => u !== inst);
      d.reservations = d.reservations.filter(r => r.pilotId !== inst.id);
      d.transactions = d.transactions.filter(t => t.userId !== inst.id);
      changed = true;
    }
    // Nombre genérico del club y aeródromo (datos guardados con versiones anteriores)
    const c = d.config;
    if (/curacav/i.test(c.club)) { c.club = 'Club Aéreo'; changed = true; }
    if (/curacav/i.test(c.aerodromoInfo || '')) { c.aerodromoInfo = ''; changed = true; }
    if (c.aerodromo === 'SCCV') {
      c.aerodromo = 'BASE';
      d.flights.forEach(f => { if (f.origen === 'SCCV') f.origen = 'BASE'; if (f.destino === 'SCCV') f.destino = 'BASE'; });
      d.reservations.forEach(r => { if (r.destino === 'SCCV') r.destino = 'BASE'; });
      changed = true;
    }
    if (changed) this.save();
  },
  reset() { this.s = Seed.build(); this.save(); },

  get cfg() { return this.s.config; },
  ac(id) { return this.s.aircraft.find(a => a.id === id); },
  user(id) { return this.s.users.find(u => u.id === id); },
  userName(id) { const u = this.user(id); return u ? u.nombre : '—'; },
  acName(id) { const a = this.ac(id); return a ? a.matricula : '—'; },
  pilots() { return this.s.users.filter(u => u.rol === 'piloto' || (u.rol === 'admin' && u.vuela)); },

  log(userId, accion) {
    this.s.audit.unshift({ fecha: U.isoDT(new Date()), user: userId, accion });
    if (this.s.audit.length > 1500) this.s.audit.length = 1500;
  },

  /* ---------------- Mantenimiento ---------------- */
  itemStatus(item) {
    const ac = this.ac(item.aircraftId);
    const cfg = this.cfg;
    let remH = null, remD = null, nextTach = null, nextDate = null;
    if (item.intervaloHoras) {
      nextTach = (Number(item.ultimoTach) || 0) + Number(item.intervaloHoras);
      remH = U.round(nextTach - (ac ? ac.tach : 0), 1);
    }
    if (item.intervaloMeses && item.ultimaFecha) {
      nextDate = U.isoDate(U.addMonths(item.ultimaFecha, Number(item.intervaloMeses)));
      remD = U.daysUntil(nextDate);
    }
    let estado = 'ok';
    if ((remH !== null && remH <= 0) || (remD !== null && remD < 0)) estado = 'vencido';
    else if ((remH !== null && remH <= cfg.avisoHoras) || (remD !== null && remD <= cfg.avisoDias)) estado = 'proximo';
    // Proyección de fecha por uso promedio
    let proyeccion = null;
    if (remH !== null && remH > 0 && ac) {
      const rate = this.dailyUse(ac.id);
      if (rate > 0) proyeccion = U.isoDate(U.addDays(U.today(), Math.round(remH / rate)));
    }
    return { remH, remD, nextTach, nextDate, estado, proyeccion };
  },

  /* horas tacómetro promedio por día en los últimos 90 días */
  dailyUse(acId) {
    const desde = U.isoDate(U.addDays(U.today(), -90));
    const h = this.s.flights.filter(f => f.aircraftId === acId && f.fecha >= desde)
      .reduce((t, f) => t + (f.tachFin - f.tachIni), 0);
    return h / 90;
  },

  docStatus(doc) {
    if (!doc.vence) return { estado: 'ok', dias: null };
    const dias = U.daysUntil(doc.vence);
    return { dias, estado: dias < 0 ? 'vencido' : dias <= this.cfg.avisoDias ? 'proximo' : 'ok' };
  },

  oilRate(acId) {
    // qt/h desde el último cambio de aceite (reposiciones / horas tach)
    const ac = this.ac(acId);
    const logs = this.s.oilLogs.filter(o => o.aircraftId === acId).sort((a, b) => a.tach - b.tach);
    const lastChange = [...logs].reverse().find(o => o.tipo === 'cambio');
    const desdeTach = lastChange ? lastChange.tach : (logs[0] ? logs[0].tach : ac.tach);
    const added = logs.filter(o => o.tipo === 'reposicion' && o.tach > desdeTach).reduce((t, o) => t + Number(o.qt), 0);
    const horas = ac.tach - desdeTach;
    return { rate: horas >= 5 ? added / horas : 0, horas: U.round(horas, 1), added, desdeTach, lastChange };
  },

  fuelRate(acId, n = 10) {
    const fl = this.s.flights.filter(f => f.aircraftId === acId && f.consumoLh > 0)
      .sort((a, b) => (a.fecha + a.hobbsIni) < (b.fecha + b.hobbsIni) ? 1 : -1).slice(0, n);
    if (!fl.length) return 0;
    const L = fl.reduce((t, f) => t + f.consumidoL, 0), h = fl.reduce((t, f) => t + (f.hobbsFin - f.hobbsIni), 0);
    return h > 0 ? L / h : 0;
  },

  aircraftStatus(ac) {
    const reasons = [], warnings = [];
    if (ac.estado === 'mantenimiento') reasons.push('En mantenimiento');
    if (ac.estado === 'fuera_servicio') reasons.push('Fuera de servicio');
    this.s.maintItems.filter(i => i.aircraftId === ac.id).forEach(i => {
      const st = this.itemStatus(i);
      if (st.estado === 'vencido') reasons.push(`${i.nombre} vencido`);
      else if (st.estado === 'proximo') warnings.push(`${i.nombre}: ${st.remH !== null ? U.num(st.remH) + ' h' : ''}${st.remH !== null && st.remD !== null ? ' / ' : ''}${st.remD !== null ? st.remD + ' días' : ''}`);
    });
    (ac.docs || []).forEach(d => {
      const st = this.docStatus(d);
      if (st.estado === 'vencido') reasons.push(`${d.nombre} vencido`);
      else if (st.estado === 'proximo') warnings.push(`${d.nombre} vence en ${st.dias} días`);
    });
    this.s.squawks.filter(q => q.aircraftId === ac.id && q.estado === 'abierta').forEach(q => {
      if (q.severidad === 'grounding') reasons.push('Novedad que impide el vuelo: ' + q.descripcion);
      else warnings.push('Novedad abierta: ' + q.descripcion);
    });
    if (ac.motorTBO && ac.motorTSO >= ac.motorTBO) warnings.push('Motor alcanzó el TBO');
    else if (ac.motorTBO && ac.motorTBO - ac.motorTSO <= 100) warnings.push(`Motor a ${U.num(ac.motorTBO - ac.motorTSO)} h del TBO`);
    return { ok: reasons.length === 0, reasons, warnings };
  },

  /* ---------------- Pilotos ---------------- */
  balance(userId) {
    return this.s.transactions.filter(t => t.userId === userId)
      .reduce((s, t) => s + (t.tipo === 'abono' ? 1 : -1) * Number(t.monto), 0);
  },
  pilotStatus(u, acId) {
    const reasons = [], warnings = [];
    if (!u) return { ok: false, reasons: ['Piloto no encontrado'], warnings };
    if (!u.activo) reasons.push('Socio inactivo');
    const chk = (label, fecha) => {
      if (!fecha) { warnings.push(`${label} sin fecha registrada`); return; }
      const d = U.daysUntil(fecha);
      if (d < 0) reasons.push(`${label} vencida/o (${U.fmtDate(fecha)})`);
      else if (d <= this.cfg.avisoDias) warnings.push(`${label} vence en ${d} días`);
    };
    chk('Licencia', u.licVence);
    chk('Certificado médico', u.medVence);
    if (acId && u.rol === 'piloto' && !(u.habilitaciones || []).includes(acId)) reasons.push(`No habilitado en ${this.acName(acId)}`);
    const bal = this.balance(u.id);
    if (this.cfg.bloquearSaldo && bal < -Math.abs(this.cfg.limiteSaldo)) reasons.push(`Saldo deudor ${U.money(bal)} supera el límite`);
    return { ok: reasons.length === 0, reasons, warnings };
  },

  /* ---------------- Reservas ---------------- */
  overlaps(r, ignoreId) {
    return this.s.reservations.filter(x => x.id !== ignoreId && !['cancelada', 'rechazada'].includes(x.estado) &&
      (x.aircraftId === r.aircraftId || x.pilotId === r.pilotId) && x.inicio < r.fin && r.inicio < x.fin);
  },

  /* ---------------- Alertas globales ---------------- */
  alerts(forUser) {
    const out = [];
    const isAdmin = !forUser || forUser.rol !== 'piloto';
    this.s.aircraft.forEach(ac => {
      const st = this.aircraftStatus(ac);
      st.reasons.forEach(r => out.push({ nivel: 'danger', area: ac.matricula, texto: r, link: isAdmin ? '#/aeronave/' + ac.id : '#/reservas' }));
      if (isAdmin) st.warnings.forEach(w => out.push({ nivel: 'warn', area: ac.matricula, texto: w, link: '#/aeronave/' + ac.id }));
    });
    const users = isAdmin ? this.s.users.filter(u => u.activo && u.rol !== 'mecanico') : [forUser];
    users.forEach(u => {
      const ps = this.pilotStatus(u);
      ps.reasons.forEach(r => out.push({ nivel: 'danger', area: u.nombre, texto: r, link: isAdmin ? '#/pilotos' : '#/perfil' }));
      ps.warnings.forEach(r => out.push({ nivel: 'warn', area: u.nombre, texto: r, link: isAdmin ? '#/pilotos' : '#/perfil' }));
    });
    if (isAdmin) {
      const fs = this.s.fuelStock;
      if (fs.litros < this.cfg.stockMinimo) out.push({ nivel: 'warn', area: 'AVGAS', texto: `Estanque del club bajo: ${U.int(fs.litros)} L`, link: '#/combustible' });
      const pend = this.s.reservations.filter(r => r.estado === 'pendiente').length;
      if (pend) out.push({ nivel: 'info', area: 'Reservas', texto: `${pend} reserva(s) pendiente(s) de aprobación`, link: '#/reservas' });
    }
    return out;
  }
};

/* =========================================================
   Datos de demostración
   ========================================================= */
const Seed = {
  defaultConfig() {
    return {
      club: 'Club Aéreo',
      aerodromo: 'BASE',
      aerodromoInfo: '',
      precioAvgas: 2900,
      cuotaSocial: 45000,
      cobroBase: 'hobbs',
      requiereAprobacion: true,
      maxHorasReserva: 4,
      maxDiasAnticipacion: 60,
      bloquearSaldo: true,
      limiteSaldo: 300000,
      avisoDias: 30,
      avisoHoras: 10,
      stockMinimo: 800,
      horaInicio: 7,
      horaFin: 21
    };
  },

  makeItems(ac, today) {
    const base = (nombre, extra) => Object.assign({ id: U.uid(), aircraftId: ac.id, nombre, tipo: 'inspeccion', intervaloHoras: 0, intervaloMeses: 0, ultimoTach: ac.tach, ultimaFecha: today, notas: '' }, extra);
    return [
      base('Cambio de aceite y filtro', { clave: 'aceite', intervaloHoras: 50, intervaloMeses: 4 }),
      base('Inspección de 100 horas', { clave: '100h', intervaloHoras: 100 }),
      base('Inspección anual', { clave: 'anual', intervaloMeses: 12 }),
      base('Inspección de magnetos', { tipo: 'componente', intervaloHoras: 500 }),
      base('Transponder y sistema pitot-estático', { tipo: 'componente', intervaloMeses: 24 }),
      base('Inspección ELT y batería', { tipo: 'componente', intervaloMeses: 12 })
    ];
  },

  build() {
    const R = U.rng(20261207);
    const pick = arr => arr[Math.floor(R() * arr.length)];
    const today = U.today();
    const s = {
      version: 1, config: this.defaultConfig(),
      users: [], aircraft: [], maintItems: [], maintRecords: [], squawks: [], reservations: [], flights: [],
      fuelLogs: [], fuelPurchases: [], oilLogs: [], transactions: [], notices: [], audit: [],
      fuelStock: { litros: 3200, capacidad: 5000 }
    };
    const dPlus = n => U.isoDate(U.addDays(today, n));

    /* ---- Aeronaves (monomotores) ---- */
    const acDefs = [
      { matricula: 'CC-CVA', fabricante: 'Cessna', modelo: '172N Skyhawk', anio: 1978, serie: '172xxxxx', motor: 'Lycoming O-320-H2AD · 160 hp', helice: 'McCauley 1C160 paso fijo',
        asientos: 4, combCapL: 163, combUsableL: 151, consumoLh: 32, aceiteCapQt: 8, aceiteMinQt: 5, aceiteConsumoMaxQtH: 0.25, tarifaHora: 125000, tarifaTipo: 'humeda',
        hobbs: 4210.4, tach: 3580.2, horasFuselaje: 8920.6, motorTSO: 1110.5, motorTBO: 2000, heliceTSO: 640.2, heliceTBO: 2000, color: '#e05a47', velocidadCrucero: 110, pesoVacio: 600, pesoMax: 1043 },
      { matricula: 'CC-CVB', fabricante: 'Cessna', modelo: '152', anio: 1979, serie: '152xxxxx', motor: 'Lycoming O-235-L2C · 110 hp', helice: 'McCauley 1A103 paso fijo',
        asientos: 2, combCapL: 98, combUsableL: 93, consumoLh: 23, aceiteCapQt: 6, aceiteMinQt: 4, aceiteConsumoMaxQtH: 0.2, tarifaHora: 95000, tarifaTipo: 'humeda',
        hobbs: 7820.1, tach: 6540.7, horasFuselaje: 11240.3, motorTSO: 1450.4, motorTBO: 2400, heliceTSO: 980.0, heliceTBO: 2000, color: '#2f80ed', velocidadCrucero: 95, pesoVacio: 500, pesoMax: 757 },
      { matricula: 'CC-CVC', fabricante: 'Piper', modelo: 'PA-28-161 Warrior II', anio: 1982, serie: '28-82xxxxx', motor: 'Lycoming O-320-D3G · 160 hp', helice: 'Sensenich 74DM6 paso fijo',
        asientos: 4, combCapL: 189, combUsableL: 182, consumoLh: 32, aceiteCapQt: 8, aceiteMinQt: 2, aceiteConsumoMaxQtH: 0.25, tarifaHora: 135000, tarifaTipo: 'humeda',
        hobbs: 5120.8, tach: 4390.5, horasFuselaje: 6890.2, motorTSO: 820.3, motorTBO: 2000, heliceTSO: 820.3, heliceTBO: 2000, color: '#27ae60', velocidadCrucero: 115, pesoVacio: 680, pesoMax: 1055 },
      { matricula: 'CC-CVD', fabricante: 'Cessna', modelo: '182P Skylane', anio: 1976, serie: '182xxxxx', motor: 'Continental O-470-S · 230 hp', helice: 'McCauley 2A34C paso variable',
        asientos: 4, combCapL: 246, combUsableL: 227, consumoLh: 47, aceiteCapQt: 12, aceiteMinQt: 9, aceiteConsumoMaxQtH: 0.3, tarifaHora: 185000, tarifaTipo: 'humeda',
        hobbs: 3980.6, tach: 3410.9, horasFuselaje: 5620.4, motorTSO: 1380.2, motorTBO: 1500, heliceTSO: 410.7, heliceTBO: 1500, color: '#9b51e0', velocidadCrucero: 135, pesoVacio: 800, pesoMax: 1338 },
      { matricula: 'CC-CVE', fabricante: 'Piper', modelo: 'PA-18-150 Super Cub', anio: 1974, serie: '18-74xxxxx', motor: 'Lycoming O-320-A2B · 150 hp', helice: 'Sensenich 76AM paso fijo',
        asientos: 2, combCapL: 136, combUsableL: 132, consumoLh: 30, aceiteCapQt: 8, aceiteMinQt: 2, aceiteConsumoMaxQtH: 0.25, tarifaHora: 115000, tarifaTipo: 'humeda',
        hobbs: 2890.3, tach: 2510.6, horasFuselaje: 4720.9, motorTSO: 640.8, motorTBO: 2000, heliceTSO: 640.8, heliceTBO: 2000, color: '#f2994a', velocidadCrucero: 90, pesoVacio: 470, pesoMax: 794 }
    ];
    acDefs.forEach(d => {
      const ac = Object.assign({ id: U.uid(), estado: 'operativa', combActualL: Math.round(d.combCapL * 0.7), notas: '', docs: [] }, d);
      ac.docs = [
        { id: U.uid(), nombre: 'Certificado de aeronavegabilidad', numero: '', vence: dPlus(120 + Math.floor(R() * 200)) },
        { id: U.uid(), nombre: 'Seguro de responsabilidad civil', numero: '', vence: dPlus(60 + Math.floor(R() * 250)) },
        { id: U.uid(), nombre: 'Certificado de matrícula', numero: '', vence: '' },
        { id: U.uid(), nombre: 'Licencia de estación de radio', numero: '', vence: dPlus(200 + Math.floor(R() * 300)) }
      ];
      s.aircraft.push(ac);
    });
    const [CVA, CVB, CVC, CVD, CVE] = s.aircraft;
    CVE.docs[1].vence = dPlus(18); // seguro próximo a vencer

    /* ---- Usuarios ---- */
    const h = p => U.sha256(p);
    const allIds = s.aircraft.map(a => a.id);
    s.users.push({ id: U.uid(), usuario: 'admin', pass: h('admin123'), rol: 'admin', nombre: 'Andrés Valenzuela', rut: '', email: 'avalenzuela@club.cl', telefono: '', licTipo: 'Piloto privado de avión', licNumero: '', licVence: dPlus(400), medClase: 'Clase 2', medVence: dPlus(300), horasTotales: 1250, habilitaciones: allIds, activo: true, vuela: true, socioDesde: '2008-03-01' });
    s.users.push({ id: U.uid(), usuario: 'taller', pass: h('taller123'), rol: 'mecanico', nombre: 'Ricardo Pérez', rut: '', email: 'taller@club.cl', telefono: '', habilitaciones: [], activo: true, horasTotales: 0 });
    const pilotDefs = [
      ['mrojas', 'Martín Rojas', 'Piloto privado de avión', '', [CVA, CVB, CVC], 260, 160, 12],
      ['cfuentes', 'Camila Fuentes', 'Piloto comercial de avión', '', [CVA, CVC, CVD], 180, 900, 95],
      ['daraya', 'Diego Araya', 'Piloto privado de avión', '', [CVB, CVE], 90, 140, 240],
      ['fcontreras', 'Felipe Contreras', 'Piloto privado de avión', '', [CVA, CVB], -15, 420, 180],
      ['vmunoz', 'Valentina Muñoz', 'Alumno piloto', '', [CVB], 330, 35, 150]
    ];
    pilotDefs.forEach(([usuario, nombre, licTipo, obs, acs, licD, horas, medD]) => {
      s.users.push({ id: U.uid(), usuario, pass: h('piloto123'), rol: 'piloto', nombre, rut: '', email: usuario + '@correo.cl', telefono: '+56 9 ' + Math.floor(10000000 + R() * 89999999),
        licTipo, licNumero: String(Math.floor(1000 + R() * 8999)), licVence: dPlus(licD), medClase: 'Clase 2', medVence: dPlus(medD), horasTotales: horas,
        habilitaciones: acs.map(a => a.id), activo: true, notas: obs, socioDesde: dPlus(-Math.floor(300 + R() * 3000)) });
    });
    const admin = s.users[0];
    const pilotsAll = s.users.filter(u => u.rol === 'piloto' || u.vuela);

    /* ---- Simulación de 120 días de operación ---- */
    const DAYS = 120;
    const sinceOil = {}, since100 = {};
    s.aircraft.forEach((ac, i) => { sinceOil[ac.id] = [12, 31, 44, 20, 8][i]; since100[ac.id] = [40, 71, 22, 88, 55][i]; });
    // Retroceder horas para que la simulación termine cerca de los valores definidos
    const plannedHours = { [CVA.id]: 46, [CVB.id]: 58, [CVC.id]: 38, [CVD.id]: 22, [CVE.id]: 24 };
    s.aircraft.forEach(ac => {
      const back = plannedHours[ac.id];
      ac.hobbs = U.round(ac.hobbs - back, 1); ac.tach = U.round(ac.tach - back * 0.86, 1);
      ac.horasFuselaje = U.round(ac.horasFuselaje - back * 0.86, 1); ac.motorTSO = U.round(ac.motorTSO - back * 0.86, 1); ac.heliceTSO = U.round(ac.heliceTSO - back * 0.86, 1);
    });
    const items = {};
    s.aircraft.forEach(ac => {
      items[ac.id] = this.makeItems(ac, today);
      items[ac.id].forEach(it => {
        if (it.clave === 'aceite') { it.ultimoTach = U.round(ac.tach - sinceOil[ac.id], 1); it.ultimaFecha = dPlus(-DAYS + 5); }
        else if (it.clave === '100h') { it.ultimoTach = U.round(ac.tach - since100[ac.id], 1); it.ultimaFecha = dPlus(-DAYS - 20); }
        else if (it.clave === 'anual') { it.ultimaFecha = dPlus(-Math.floor(60 + R() * 250)); it.ultimoTach = ac.tach; }
        else if (it.intervaloHoras === 500) { it.ultimoTach = U.round(ac.tach - (100 + R() * 350), 1); it.ultimaFecha = dPlus(-300); }
        else { it.ultimaFecha = dPlus(-Math.floor(30 + R() * 300)); it.ultimoTach = ac.tach; }
      });
      s.maintItems.push(...items[ac.id]);
      s.oilLogs.push({ id: U.uid(), aircraftId: ac.id, fecha: dPlus(-DAYS - 5), qt: ac.aceiteCapQt, tach: U.round(ac.tach - sinceOil[ac.id], 1), tipo: 'cambio', userId: s.users[1].id, notas: 'Cambio de aceite' });
    });

    const cmaName = 'CMA Aeroservicios (ejemplo)';
    let fuelStock = s.fuelStock.litros;
    for (let d = -DAYS; d <= -1; d++) {
      const date = dPlus(d);
      const dow = U.parse(date).getDay();
      const weekend = dow === 0 || dow === 6;
      // compra de combustible si el estanque baja
      if (fuelStock < 900) {
        s.fuelPurchases.push({ id: U.uid(), fecha: date, litros: 3000, precioL: 2750 + Math.floor(R() * 200), proveedor: 'Distribuidor AVGAS 100LL', documento: 'Factura ' + Math.floor(10000 + R() * 89999) });
        fuelStock += 3000;
      }
      // cuota social el primer día de cada mes
      if (U.parse(date).getDate() === 1) {
        s.users.filter(u => u.rol === 'piloto' || u.vuela).forEach(u => s.transactions.push({ id: U.uid(), userId: u.id, fecha: date, tipo: 'cargo', concepto: 'Cuota social ' + U.monthName(U.parse(date).getMonth()), monto: s.config.cuotaSocial, ref: 'cuota-' + date.slice(0, 7) }));
      }
      const nFlights = weekend ? 2 + Math.floor(R() * 4) : Math.floor(R() * 2.2);
      const usedToday = {};
      for (let k = 0; k < nFlights; k++) {
        const ac = pick(s.aircraft);
        if (ac === CVD && d > -12) continue; // C182 en mantenimiento los últimos días
        const candidates = pilotsAll.filter(p => p.habilitaciones.includes(ac.id) && !(p.usuario === 'fcontreras' && d > -15));
        if (!candidates.length) continue;
        const p = pick(candidates);
        const slot = usedToday[ac.id] || 0;
        if (slot >= 2) continue;
        usedToday[ac.id] = slot + 1;
        const startH = slot === 0 ? 9 + Math.floor(R() * 3) : 14 + Math.floor(R() * 2);
        const travesia = R() < 0.18;
        const dur = U.round(travesia ? 1.8 + R() * 1.6 : 0.6 + R() * 1.1, 1);
        const tachDur = U.round(dur * (0.82 + R() * 0.08), 1);
        // carga de combustible previa
        let cargado = 0;
        if (ac.combActualL < ac.combCapL * 0.6 || travesia) {
          cargado = Math.round(ac.combCapL - ac.combActualL);
          fuelStock -= cargado;
          s.fuelLogs.push({ id: U.uid(), aircraftId: ac.id, fecha: date, litros: cargado, precioL: s.config.precioAvgas, origen: 'club', userId: p.id, flightId: null, notas: 'Carga previa al vuelo' });
        }
        const combAntes = ac.combActualL;
        const combIni = Math.min(ac.combCapL, ac.combActualL + cargado);
        const consumido = U.round(ac.consumoLh * dur * (0.9 + R() * 0.22), 1);
        const remanente = Math.max(10, U.round(combIni - consumido, 0));
        const fl = {
          id: U.uid(), reservaId: null, aircraftId: ac.id, pilotId: p.id, fecha: date,
          origen: 'BASE', destino: travesia ? pick(['SCVM', 'SCRG', 'SCSN', 'SCLL', 'SCVD', 'SCIC']) : 'BASE', tipo: travesia ? 'travesia' : pick(['local', 'local', 'instruccion', 'local']),
          hobbsIni: ac.hobbs, hobbsFin: U.round(ac.hobbs + dur, 1), tachIni: ac.tach, tachFin: U.round(ac.tach + tachDur, 1),
          aterrizajes: travesia ? 2 : 1 + Math.floor(R() * 5), combAntesL: combAntes, combCargadoL: cargado, combOrigen: cargado ? 'club' : '', combInicialL: combIni, combRemanenteL: remanente,
          consumidoL: U.round(combIni - remanente, 1), consumoLh: U.round((combIni - remanente) / dur, 1), aceiteQt: 0, novedades: '', costo: 0
        };
        // aceite
        if (R() < (ac === CVD ? 0.4 : 0.22)) {
          fl.aceiteQt = 1;
          s.oilLogs.push({ id: U.uid(), aircraftId: ac.id, fecha: date, qt: 1, tach: fl.tachIni, tipo: 'reposicion', userId: p.id, flightId: fl.id, notas: '' });
        }
        fl.costo = Math.round(dur * ac.tarifaHora);
        s.flights.push(fl);
        s.transactions.push({ id: U.uid(), userId: p.id, fecha: date, tipo: 'cargo', concepto: `Vuelo ${ac.matricula} · ${U.num(dur)} h`, monto: fl.costo, ref: fl.id });
        s.reservations.push({ id: U.uid(), aircraftId: ac.id, pilotId: p.id, inicio: `${date}T${U.pad(startH)}:00`, fin: `${date}T${U.pad(Math.min(20, startH + Math.ceil(dur) + 1))}:00`, tipo: fl.tipo, destino: fl.destino, estado: 'completada', notas: '', creado: date, flightId: fl.id });
        fl.reservaId = s.reservations[s.reservations.length - 1].id;
        p.horasTotales = U.round(p.horasTotales + 0, 1);
        // actualizar aeronave
        ac.hobbs = fl.hobbsFin; ac.tach = fl.tachFin;
        ac.horasFuselaje = U.round(ac.horasFuselaje + tachDur, 1); ac.motorTSO = U.round(ac.motorTSO + tachDur, 1); ac.heliceTSO = U.round(ac.heliceTSO + tachDur, 1);
        ac.combActualL = remanente;
        // mantenimientos programados alcanzados en la simulación
        const itOil = items[ac.id].find(i => i.clave === 'aceite');
        const it100 = items[ac.id].find(i => i.clave === '100h');
        if (ac.tach - it100.ultimoTach >= 98) {
          it100.ultimoTach = ac.tach; it100.ultimaFecha = date; itOil.ultimoTach = ac.tach; itOil.ultimaFecha = date;
          s.maintRecords.push({ id: U.uid(), aircraftId: ac.id, fecha: dPlus(d + 1), tipo: 'programado', descripcion: 'Inspección de 100 horas, cambio de aceite y filtro', itemIds: [it100.id, itOil.id], tach: ac.tach, cma: cmaName, ot: 'OT-' + Math.floor(1000 + R() * 8999), costo: 950000 + Math.floor(R() * 400000), diasFuera: 3, userId: s.users[1].id });
          s.oilLogs.push({ id: U.uid(), aircraftId: ac.id, fecha: dPlus(d + 1), qt: ac.aceiteCapQt, tach: ac.tach, tipo: 'cambio', userId: s.users[1].id, notas: 'Inspección 100 h' });
        } else if (ac.tach - itOil.ultimoTach >= 49) {
          itOil.ultimoTach = ac.tach; itOil.ultimaFecha = date;
          s.maintRecords.push({ id: U.uid(), aircraftId: ac.id, fecha: dPlus(d + 1), tipo: 'programado', descripcion: 'Cambio de aceite y filtro (50 h)', itemIds: [itOil.id], tach: ac.tach, cma: cmaName, ot: 'OT-' + Math.floor(1000 + R() * 8999), costo: 180000 + Math.floor(R() * 60000), diasFuera: 1, userId: s.users[1].id });
          s.oilLogs.push({ id: U.uid(), aircraftId: ac.id, fecha: dPlus(d + 1), qt: ac.aceiteCapQt, tach: ac.tach, tipo: 'cambio', userId: s.users[1].id, notas: 'Cambio 50 h' });
        }
      }
      // pagos de socios a mitad de mes
      if (U.parse(date).getDate() === 10) {
        pilotsAll.forEach(u => {
          if (u.usuario === 'fcontreras') return; // socio con deuda
          const bal = s.transactions.filter(t => t.userId === u.id).reduce((a, t) => a + (t.tipo === 'abono' ? 1 : -1) * t.monto, 0);
          if (bal < 0) s.transactions.push({ id: U.uid(), userId: u.id, fecha: date, tipo: 'abono', concepto: 'Pago transferencia', monto: Math.round(-bal * (0.8 + R() * 0.2) / 1000) * 1000, ref: 'pago' });
        });
      }
    }
    s.fuelStock.litros = Math.round(fuelStock);

    /* Pagos recientes para dejar saldos realistas (un socio queda con deuda sobre el límite) */
    pilotsAll.forEach(u => {
      const bal = s.transactions.filter(t => t.userId === u.id).reduce((a, t) => a + (t.tipo === 'abono' ? 1 : -1) * t.monto, 0);
      const target = u.usuario === 'fcontreras' ? -420000 : Math.round((-180000 + R() * 230000) / 1000) * 1000;
      if (target > bal) s.transactions.push({ id: U.uid(), userId: u.id, fecha: dPlus(-2 - Math.floor(R() * 5)), tipo: 'abono', concepto: 'Pago transferencia', monto: target - bal, ref: 'pago' });
    });

    /* Reparaciones no programadas y novedades */
    s.maintRecords.push({ id: U.uid(), aircraftId: CVB.id, fecha: dPlus(-64), tipo: 'reparacion', descripcion: 'Reemplazo de neumático tren principal izquierdo', itemIds: [], tach: U.round(CVB.tach - 30, 1), cma: cmaName, ot: 'OT-3321', costo: 320000, diasFuera: 1, userId: s.users[1].id });
    s.maintRecords.push({ id: U.uid(), aircraftId: CVA.id, fecha: dPlus(-38), tipo: 'no_programado', descripcion: 'Cambio de alternador por falla de carga', itemIds: [], tach: U.round(CVA.tach - 18, 1), cma: cmaName, ot: 'OT-3402', costo: 780000, diasFuera: 4, userId: s.users[1].id });
    s.squawks.push({ id: U.uid(), aircraftId: CVD.id, fecha: dPlus(-11), reportadoPor: s.users[4].id, descripcion: 'Caída de RPM excesiva en prueba de magneto izquierdo', severidad: 'grounding', estado: 'abierta', notas: 'Enviado a CMA para diagnóstico' });
    s.squawks.push({ id: U.uid(), aircraftId: CVC.id, fecha: dPlus(-6), reportadoPor: s.users[3].id, descripcion: 'Luz de navegación ala derecha intermitente', severidad: 'menor', estado: 'abierta', notas: '' });
    s.squawks.push({ id: U.uid(), aircraftId: CVA.id, fecha: dPlus(-40), reportadoPor: s.users[2].id, descripcion: 'Amperímetro indica descarga en crucero', severidad: 'mayor', estado: 'cerrada', cierre: { fecha: dPlus(-38), por: s.users[1].id, accion: 'Reemplazo de alternador (OT-3402)' } });
    CVD.estado = 'mantenimiento';
    CVD.notas = 'En CMA por problema de magneto izquierdo.';

    /* Reservas futuras y de hoy */
    const nowH = new Date().getHours();
    const fut = [
      [0, Math.max(8, Math.min(nowH - 2, 17)), 2, CVA, 'mrojas', 'confirmada', 'local'],
      [0, Math.min(nowH + 2, 18), 2, CVB, 'vmunoz', 'confirmada', 'instruccion'],
      [1, 10, 3, CVC, 'cfuentes', 'confirmada', 'travesia', 'SCVM'],
      [2, 9, 2, CVB, 'daraya', 'pendiente', 'local'],
      [3, 15, 2, CVA, 'mrojas', 'confirmada', 'chequeo'],
      [5, 9, 4, CVC, 'mrojas', 'pendiente', 'travesia', 'SCRG'],
      [5, 10, 2, CVE, 'daraya', 'confirmada', 'local'],
      [6, 11, 2, CVA, 'cfuentes', 'confirmada', 'local'],
      [8, 9, 3, CVB, 'vmunoz', 'confirmada', 'instruccion']
    ];
    fut.forEach(([dd, hh, dur, ac, usr, estado, tipo, dest]) => {
      const p = s.users.find(u => u.usuario === usr);
      const date = dPlus(dd);
      s.reservations.push({ id: U.uid(), aircraftId: ac.id, pilotId: p.id, inicio: `${date}T${U.pad(hh)}:00`, fin: `${date}T${U.pad(Math.min(21, hh + dur))}:00`, tipo, destino: dest || 'BASE', estado, notas: '', creado: today });
    });

    /* Horas totales de pilotos según vuelos simulados */
    s.flights.forEach(f => { const u = s.users.find(x => x.id === f.pilotId); u.horasTotales = U.round(u.horasTotales + (f.hobbsFin - f.hobbsIni), 1); });

    s.notices.push({ id: U.uid(), fecha: dPlus(-3), titulo: 'CC-CVD en mantenimiento', texto: 'El Cessna 182 permanecerá en el CMA hasta resolver la falla de magneto. Las reservas quedan bloqueadas hasta nuevo aviso.', autor: admin.id, importante: true });
    s.notices.push({ id: U.uid(), fecha: dPlus(-10), titulo: 'Registro obligatorio de combustible', texto: 'Recuerden registrar en la app toda carga de AVGAS y el remanente al terminar cada vuelo. Así controlamos consumos y el estanque del club.', autor: admin.id });
    s.audit.push({ fecha: U.isoDT(new Date()), user: admin.id, accion: 'Base de datos inicializada con datos de demostración' });
    return s;
  }
};
