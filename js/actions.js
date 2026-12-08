/* =========================================================
   Acciones: formularios, validaciones y operaciones
   ========================================================= */
const Actions = {
  go(d) { location.hash = d.href; },

  /* ---------------- Calendario ---------------- */
  'cal-view'(d) { App.ui.calView = d.v; App.refresh(); },
  'pdf-report'(d) {
    try { Actions.pdfReport(d.k); App.toast('PDF descargado'); }
    catch (e) { console.error(e); App.toast('No fue posible generar el PDF: ' + e.message, true); }
  },
  pdfReport(k) {
    const { s, n, from, fl, mr, sum, pil, totH } = Views.repData();
    const sub = `Período: ${U.fmtDate(from)} al ${U.fmtDate(U.today())} (últimos ${n} meses)`;
    const acN = a => a.matricula + ' · ' + a.modelo;
    const tipoRes = t => (RES_TIPOS.find(x => x[0] === t) || [, t || '—'])[1];
    const fname = t => `${t}_${U.today()}.pdf`;
    const pct = (a, b) => b ? U.num(a / b * 100, 0) + '%' : '—';

    if (k === 'vuelos') {
      const doc = new PDF.Doc('Reporte de vuelos', sub);
      const tach = fl.reduce((t, f) => t + (f.tachFin - f.tachIni), 0), ing = sum.reduce((t, x) => t + x.ing, 0), L = sum.reduce((t, x) => t + x.L, 0);
      doc.kpis([['Vuelos', U.int(fl.length)], ['Horas de horómetro', U.num(totH)], ['Horas de tacómetro', U.num(tach)], ['Aterrizajes', U.int(sum.reduce((t, x) => t + x.at, 0))], ['Combustible consumido', U.int(L) + ' L'], ['Ingresos por vuelos', U.money(ing)]]);
      doc.h2('Resumen por aeronave');
      doc.table([{ t: 'Aeronave', w: 3 }, { t: 'Vuelos', a: 'r' }, { t: 'Horas', a: 'r' }, { t: '% del total', a: 'r' }, { t: 'Aterrizajes', a: 'r' }, { t: 'Litros', a: 'r' }, { t: 'L/h', a: 'r' }, { t: 'Tarifa/h', w: 1.3, a: 'r' }, { t: 'Ingresos', w: 1.5, a: 'r' }],
        sum.map(x => [acN(x.a), x.n, U.num(x.h), pct(x.h, totH), x.at, U.int(x.L), x.h ? U.num(x.L / x.h) : '—', U.money(x.a.tarifaHora), U.money(x.ing)]),
        { total: ['Total', fl.length, U.num(totH), '100%', sum.reduce((t, x) => t + x.at, 0), U.int(L), totH ? U.num(L / totH) : '—', '', U.money(ing)] });
      doc.h2('Resumen por piloto');
      doc.table([{ t: 'Piloto', w: 3 }, { t: 'Vuelos', a: 'r' }, { t: 'Horas', a: 'r' }, { t: '% del total', a: 'r' }, { t: 'Cargos', w: 1.5, a: 'r' }],
        pil.map(x => [x.u.nombre, x.n, U.num(x.h), pct(x.h, totH), U.money(x.ing)]));
      doc.h2('Detalle de vuelos');
      doc.table([{ t: 'Fecha', w: 1.1 }, { t: 'Aeronave', w: 1 }, { t: 'Piloto', w: 2 }, { t: 'Tipo', w: 1.3 }, { t: 'Ruta', w: 1.4 }, { t: 'Horómetro', w: 1.6, a: 'r' }, { t: 'Tiempo', w: 0.8, a: 'r' }, { t: 'Tach', w: 0.7, a: 'r' }, { t: 'Aterr.', w: 0.7, a: 'r' }, { t: 'Comb. L', w: 0.8, a: 'r' }, { t: 'L/h', w: 0.7, a: 'r' }, { t: 'Aceite qt', w: 0.9, a: 'r' }, { t: 'Cargo', w: 1.2, a: 'r' }, { t: 'Novedades', w: 2.2, wrap: true }],
        fl.slice().sort((a, b) => a.fecha.localeCompare(b.fecha) || a.hobbsIni - b.hobbsIni).map(f => [U.fmtDate(f.fecha), DB.acName(f.aircraftId), DB.userName(f.pilotId), tipoRes(f.tipo), `${f.origen || ''} -> ${f.destino || ''}`,
          `${U.num(f.hobbsIni)} – ${U.num(f.hobbsFin)}`, U.num(f.hobbsFin - f.hobbsIni), U.num(f.tachFin - f.tachIni), f.aterrizajes || 0, f.combCargadoL ? U.int(f.combCargadoL) : '—', f.consumoLh ? U.num(f.consumoLh) : '—', f.aceiteQt ? U.num(f.aceiteQt) : '—', U.money(f.costo), f.novedades || '']), { size: 7 });
      doc.para('Horómetro: tiempo real con el motor encendido, base habitual del cobro. Tach: horas de tacómetro, que avanzan según las RPM del motor y se usan para el mantenimiento. L/h: consumo real calculado con el combustible al inicio menos el remanente informado.');
      return doc.save(fname('reporte_vuelos'));
    }

    if (k === 'mant') {
      const doc = new PDF.Doc('Reporte de mantenimiento', sub);
      const mc = sum.reduce((t, x) => t + x.mc, 0), dias = sum.reduce((t, x) => t + x.dias, 0);
      const items = s.maintItems.map(i => ({ i, st: DB.itemStatus(i), ac: DB.ac(i.aircraftId) })).filter(x => x.ac);
      const open = s.squawks.filter(q => q.estado === 'abierta');
      const tierra = s.aircraft.filter(a => !DB.aircraftStatus(a).ok);
      doc.kpis([['Trabajos en el período', U.int(mr.length)], ['Costo total', U.money(mc)], ['Costo por hora volada', totH ? U.money(mc / totH) : '—'], ['Días en taller', U.int(dias)], ['Aeronaves en tierra', `${tierra.length} de ${s.aircraft.length}`], ['Vencidas / próximas', `${items.filter(x => x.st.estado === 'vencido').length} / ${items.filter(x => x.st.estado === 'proximo').length}`]]);
      doc.h2('Estado de la flota');
      doc.table([{ t: 'Aeronave', w: 2.2 }, { t: 'Estado', w: 1.2 }, { t: 'Horómetro', a: 'r' }, { t: 'Tacómetro', a: 'r' }, { t: 'Motivos y avisos', w: 6, wrap: true }],
        s.aircraft.map(a => { const st = DB.aircraftStatus(a); return [acN(a), st.ok ? 'Disponible' : 'En tierra', U.num(a.hobbs), U.num(a.tach), [...st.reasons, ...st.warnings].join(' · ') || 'Sin observaciones']; }));
      doc.h2('Costos por aeronave');
      doc.table([{ t: 'Aeronave', w: 3 }, { t: 'Trabajos', a: 'r' }, { t: 'Días en taller', a: 'r' }, { t: 'Horas voladas', a: 'r' }, { t: 'Costo', w: 1.5, a: 'r' }, { t: 'Costo por hora', w: 1.5, a: 'r' }],
        sum.map(x => [acN(x.a), mr.filter(r => r.aircraftId === x.a.id).length, x.dias, U.num(x.h), U.money(x.mc), x.h ? U.money(x.mc / x.h) : '—']),
        { total: ['Total', mr.length, dias, U.num(totH), U.money(mc), totH ? U.money(mc / totH) : '—'] });
      doc.h2('Programa de mantenimiento');
      const ord = { vencido: 0, proximo: 1, ok: 2 }, est = { vencido: 'VENCIDO', proximo: 'Próximo', ok: 'Al día' };
      doc.table([{ t: 'Aeronave', w: 1 }, { t: 'Tarea', w: 3 }, { t: 'Intervalo', w: 1.6 }, { t: 'Última', w: 1.6 }, { t: 'Próxima', w: 1.6 }, { t: 'Restante', w: 1.4, a: 'r' }, { t: 'Proyección', w: 1.1 }, { t: 'Estado', w: 0.9 }],
        items.sort((a, b) => a.ac.matricula.localeCompare(b.ac.matricula) || ord[a.st.estado] - ord[b.st.estado]).map(({ i, st, ac }) => [ac.matricula, i.nombre,
          [i.intervaloHoras ? `${i.intervaloHoras} h` : '', i.intervaloMeses ? `${i.intervaloMeses} meses` : ''].filter(Boolean).join(' o '),
          [i.ultimaFecha ? U.fmtDate(i.ultimaFecha) : '', i.intervaloHoras ? `${U.num(i.ultimoTach)} h` : ''].filter(Boolean).join(' · ') || '—',
          [st.nextTach !== null ? `${U.num(st.nextTach)} h` : '', st.nextDate ? U.fmtDate(st.nextDate) : ''].filter(Boolean).join(' · ') || '—',
          [st.remH !== null ? `${U.num(st.remH)} h` : '', st.remD !== null ? `${st.remD} días` : ''].filter(Boolean).join(' / ') || '—',
          st.proyeccion ? U.fmtDate(st.proyeccion) : '—', est[st.estado]]), { size: 7 });
      doc.h2('Novedades técnicas abiertas');
      const sev = { menor: 'Menor', mayor: 'Mayor', grounding: 'Impide el vuelo' };
      doc.table([{ t: 'Fecha', w: 1 }, { t: 'Aeronave', w: 1 }, { t: 'Descripción', w: 6, wrap: true }, { t: 'Severidad', w: 1.4 }, { t: 'Reportado por', w: 2 }],
        open.sort((a, b) => b.fecha.localeCompare(a.fecha)).map(q => [U.fmtDate(q.fecha), DB.acName(q.aircraftId), q.descripcion, sev[q.severidad] || q.severidad, DB.userName(q.reportadoPor)]), { empty: 'Sin novedades abiertas.' });
      doc.h2('Motores y hélices');
      doc.table([{ t: 'Aeronave', w: 1 }, { t: 'Motor', w: 3 }, { t: 'TSO motor', a: 'r' }, { t: 'TBO motor', a: 'r' }, { t: 'Restante', a: 'r' }, { t: 'Avance', a: 'r' }, { t: 'Hélice', w: 2.5 }, { t: 'TSO / TBO hélice', w: 1.4, a: 'r' }],
        s.aircraft.map(a => [a.matricula, a.motor || '—', U.num(a.motorTSO), U.int(a.motorTBO), U.num(a.motorTBO - a.motorTSO) + ' h', pct(a.motorTSO, a.motorTBO), a.helice || '—', `${U.num(a.heliceTSO)} / ${U.int(a.heliceTBO)}`]));
      doc.h2('Trabajos realizados en el período');
      doc.table([{ t: 'Fecha', w: 1 }, { t: 'Aeronave', w: 0.9 }, { t: 'Tipo', w: 1.2 }, { t: 'Descripción', w: 4.5, wrap: true }, { t: 'Tach', w: 0.8, a: 'r' }, { t: 'CMA', w: 1.8 }, { t: 'OT', w: 0.9 }, { t: 'Días', w: 0.6, a: 'r' }, { t: 'Costo', w: 1.2, a: 'r' }],
        mr.slice().sort((a, b) => a.fecha.localeCompare(b.fecha)).map(r => [U.fmtDate(r.fecha), DB.acName(r.aircraftId), (MANT_TIPOS.find(t => t[0] === r.tipo) || [, r.tipo])[1], r.descripcion, U.num(r.tach), r.cma || '—', r.ot || '—', r.diasFuera || 0, U.money(r.costo)]),
        { total: ['Total', '', '', `${mr.length} trabajos`, '', '', '', dias, U.money(mc)], size: 7 });
      doc.para('Los intervalos de mantenimiento son referenciales: verifíquelos con el manual del fabricante, las directivas de aeronavegabilidad, la normativa DGAC y su CMA. La proyección estima la fecha en que se alcanzan las horas según el uso de los últimos 90 días.');
      return doc.save(fname('reporte_mantenimiento'));
    }

    if (k === 'comb') {
      const doc = new PDF.Doc('Reporte de combustible', sub);
      const fs = s.fuelStock, logs = s.fuelLogs.filter(l => l.fecha >= from), cargas = logs.filter(l => l.origen !== 'ajuste');
      const buys = (s.fuelPurchases || []).filter(p => p.fecha >= from);
      const L = sum.reduce((t, x) => t + x.L, 0), Lc = cargas.reduce((t, l) => t + l.litros, 0);
      const orig = o => o === 'ajuste' ? 'Medición / ajuste' : (COMB_ORIGEN.find(x => x[0] === o) || [, o])[1];
      doc.kpis([['Estanque del club', `${U.int(fs.litros)} / ${U.int(fs.capacidad)} L`], ['Precio de referencia', U.money(DB.cfg.precioAvgas) + ' / L'], ['Litros cargados', U.int(Lc) + ' L'], ['Litros consumidos', U.int(L) + ' L'], ['Consumo promedio', totH ? U.num(L / totH) + ' L/h' : '—'], ['Compras de AVGAS', `${U.int(buys.reduce((t, p) => t + p.litros, 0))} L`]]);
      doc.h2('Consumo por aeronave');
      doc.table([{ t: 'Aeronave', w: 3 }, { t: 'Horas', a: 'r' }, { t: 'Litros consumidos', w: 1.3, a: 'r' }, { t: 'L/h real', a: 'r' }, { t: 'L/h nominal', a: 'r' }, { t: 'Desvío', a: 'r' }, { t: 'Capacidad', a: 'r' }, { t: 'Utilizable', a: 'r' }],
        sum.map(x => { const r = x.h ? x.L / x.h : 0, dv = r ? (r / x.a.consumoLh - 1) * 100 : null; return [acN(x.a), U.num(x.h), U.int(x.L) + ' L', r ? U.num(r) : '—', U.num(x.a.consumoLh), dv === null ? '—' : (dv > 0 ? '+' : '') + U.num(dv, 0) + '%', U.int(x.a.combCapL) + ' L', U.int(x.a.combUsableL) + ' L']; }),
        { total: ['Total', U.num(totH), U.int(L) + ' L', totH ? U.num(L / totH) : '—', '', '', '', ''] });
      doc.h2('Cargas por aeronave');
      doc.table([{ t: 'Aeronave', w: 3 }, { t: 'Cargas', a: 'r' }, { t: 'Litros', a: 'r' }, { t: 'Del estanque del club', w: 1.5, a: 'r' }, { t: 'Externo', a: 'r' }, { t: 'Valor', w: 1.3, a: 'r' }],
        s.aircraft.map(a => { const c = cargas.filter(l => l.aircraftId === a.id), club = c.filter(l => l.origen === 'club').reduce((t, l) => t + l.litros, 0), tot = c.reduce((t, l) => t + l.litros, 0);
          return [acN(a), c.length, U.int(tot) + ' L', U.int(club) + ' L', U.int(tot - club) + ' L', U.money(c.reduce((t, l) => t + l.litros * (l.precioL || 0), 0))]; }),
        { total: ['Total', cargas.length, U.int(Lc) + ' L', U.int(cargas.filter(l => l.origen === 'club').reduce((t, l) => t + l.litros, 0)) + ' L', U.int(cargas.filter(l => l.origen !== 'club').reduce((t, l) => t + l.litros, 0)) + ' L', U.money(cargas.reduce((t, l) => t + l.litros * (l.precioL || 0), 0))] });
      doc.h2('Compras de AVGAS para el estanque');
      doc.table([{ t: 'Fecha' }, { t: 'Litros', a: 'r' }, { t: 'Precio por litro', a: 'r' }, { t: 'Total', w: 1.3, a: 'r' }, { t: 'Proveedor', w: 3 }, { t: 'Documento', w: 2 }],
        buys.slice().sort((a, b) => a.fecha.localeCompare(b.fecha)).map(p => [U.fmtDate(p.fecha), U.int(p.litros) + ' L', U.money(p.precioL), U.money(p.litros * p.precioL), p.proveedor || '—', p.documento || '—']), { empty: 'Sin compras en el período.' });
      doc.h2('Detalle de cargas y ajustes');
      doc.table([{ t: 'Fecha', w: 1 }, { t: 'Aeronave', w: 0.9 }, { t: 'Litros', w: 0.8, a: 'r' }, { t: 'Origen', w: 2.4 }, { t: 'Precio/L', w: 0.9, a: 'r' }, { t: 'Valor', w: 1.1, a: 'r' }, { t: 'Registrado por', w: 1.8 }, { t: 'Notas', w: 3, wrap: true }],
        logs.slice().sort((a, b) => a.fecha.localeCompare(b.fecha)).map(l => [U.fmtDate(l.fecha), DB.acName(l.aircraftId), U.int(l.litros) + ' L', orig(l.origen), l.origen === 'ajuste' ? '—' : U.money(l.precioL), l.origen === 'ajuste' ? '—' : U.money(l.litros * (l.precioL || 0)), DB.userName(l.userId), l.notas || '']), { size: 7 });
      doc.para('Consumo real: combustible al inicio de cada vuelo menos el remanente informado al terminar. Un desvío sostenido de más de ±12% respecto del consumo nominal merece revisión.');
      return doc.save(fname('reporte_combustible'));
    }

    if (k === 'res') {
      const doc = new PDF.Doc('Reporte de reservas', `Desde ${U.fmtDate(from)} (últimos ${n} meses y reservas futuras)`);
      const list = s.reservations.filter(r => r.inicio.slice(0, 10) >= from).sort((a, b) => a.inicio.localeCompare(b.inicio));
      const hrs = r => Math.max(0, (U.parse(r.fin) - U.parse(r.inicio)) / 36e5);
      const cnt = e => list.filter(r => r.estado === e).length;
      const activas = list.filter(r => !['cancelada', 'rechazada'].includes(r.estado));
      doc.kpis([['Reservas', U.int(list.length)], ['Confirmadas', U.int(cnt('confirmada'))], ['Pendientes', U.int(cnt('pendiente'))], ['Completadas', U.int(cnt('completada'))], ['Canceladas', U.int(cnt('cancelada') + cnt('rechazada'))], ['Horas reservadas', U.num(activas.reduce((t, r) => t + hrs(r), 0))]]);
      doc.h2('Resumen por aeronave');
      doc.table([{ t: 'Aeronave', w: 3 }, { t: 'Reservas', a: 'r' }, { t: 'Confirmadas', a: 'r' }, { t: 'Pendientes', a: 'r' }, { t: 'Completadas', a: 'r' }, { t: 'Canceladas / rechazadas', w: 1.5, a: 'r' }, { t: 'Horas reservadas', w: 1.2, a: 'r' }],
        s.aircraft.map(a => { const l = list.filter(r => r.aircraftId === a.id), c = e => l.filter(r => r.estado === e).length;
          return [acN(a), l.length, c('confirmada'), c('pendiente'), c('completada'), c('cancelada') + c('rechazada'), U.num(l.filter(r => !['cancelada', 'rechazada'].includes(r.estado)).reduce((t, r) => t + hrs(r), 0))]; }));
      doc.h2('Resumen por piloto');
      doc.table([{ t: 'Piloto', w: 3 }, { t: 'Reservas', a: 'r' }, { t: 'Completadas', a: 'r' }, { t: 'Canceladas / rechazadas', w: 1.5, a: 'r' }, { t: 'Horas reservadas', w: 1.2, a: 'r' }],
        [...new Set(list.map(r => r.pilotId))].map(id => { const l = list.filter(r => r.pilotId === id);
          return [DB.userName(id), l.length, l.filter(r => r.estado === 'completada').length, l.filter(r => ['cancelada', 'rechazada'].includes(r.estado)).length, U.num(l.filter(r => !['cancelada', 'rechazada'].includes(r.estado)).reduce((t, r) => t + hrs(r), 0))]; })
          .sort((a, b) => b[1] - a[1]));
      doc.h2('Detalle de reservas');
      const estN = { pendiente: 'Pendiente', confirmada: 'Confirmada', completada: 'Completada', cancelada: 'Cancelada', rechazada: 'Rechazada' };
      doc.table([{ t: 'Fecha', w: 1.3 }, { t: 'Horario', w: 1.6 }, { t: 'Aeronave', w: 0.9 }, { t: 'Piloto', w: 2 }, { t: 'Tipo', w: 1.5 }, { t: 'Destino', w: 1 }, { t: 'Estado', w: 1 }, { t: 'Notas', w: 3.2, wrap: true }],
        list.map(r => [`${U.dayName(r.inicio)} ${U.fmtDate(r.inicio)}`, `${U.fmtTime(r.inicio)} – ${U.fmtTime(r.fin)}${r.fin.slice(0, 10) !== r.inicio.slice(0, 10) ? ' (' + U.fmtDate(r.fin) + ')' : ''}`, DB.acName(r.aircraftId), DB.userName(r.pilotId), tipoRes(r.tipo), r.destino || '—', estN[r.estado] || r.estado, r.notas || '']), { size: 7 });
      return doc.save(fname('reporte_reservas'));
    }
  },
  'rep-ac'(d) { App.ui.repAc = d.ac; App.refresh(); window.scrollTo(0, 0); },
  'pdf-ac-maint'(d) {
    try { Actions.pdfAcMaint(DB.ac(d.ac)); App.toast('PDF descargado'); }
    catch (e) { console.error(e); App.toast('No fue posible generar el PDF: ' + e.message, true); }
  },
  pdfAcMaint(ac) {
    const s = DB.s, st = DB.aircraftStatus(ac);
    const doc = new PDF.Doc(`Ficha de mantenimiento · ${ac.matricula}`, `${ac.fabricante} ${ac.modelo} · ${ac.anio || ''} · S/N ${ac.serie || '—'}`);
    const items = s.maintItems.filter(i => i.aircraftId === ac.id).map(i => ({ i, st: DB.itemStatus(i) }));
    const sq = s.squawks.filter(q => q.aircraftId === ac.id).sort((a, b) => b.fecha.localeCompare(a.fecha));
    const recs = s.maintRecords.filter(r => r.aircraftId === ac.id).sort((a, b) => b.fecha.localeCompare(a.fecha));
    const oil = s.oilLogs.filter(l => l.aircraftId === ac.id && l.tipo === 'cambio').sort((a, b) => b.fecha.localeCompare(a.fecha));
    const cost = recs.reduce((t, r) => t + Number(r.costo || 0), 0), dias = recs.reduce((t, r) => t + (r.diasFuera || 0), 0);
    const est = { vencido: 'VENCIDO', proximo: 'Próximo', ok: 'Al día' };
    doc.kpis([['Estado', st.ok ? 'Disponible' : 'En tierra'], ['Horómetro', U.num(ac.hobbs) + ' h'], ['Tacómetro', U.num(ac.tach) + ' h'], ['TT fuselaje', U.num(ac.horasFuselaje) + ' h'],
      ['Vencidas / próximas', `${items.filter(x => x.st.estado === 'vencido').length} / ${items.filter(x => x.st.estado === 'proximo').length}`], ['Novedades abiertas', String(sq.filter(q => q.estado === 'abierta').length)]]);
    doc.h2('Estado para el vuelo');
    if (!st.reasons.length && !st.warnings.length) doc.para('Aeronave operativa, sin observaciones.', 9, [30, 41, 59]);
    else doc.table([{ t: 'Tipo', w: 1 }, { t: 'Detalle', w: 8, wrap: true }], [...st.reasons.map(r => ['Impide el vuelo', r]), ...st.warnings.map(r => ['Aviso', r])]);
    doc.h2('Datos de la aeronave');
    doc.table([{ t: 'Fabricante / modelo', w: 2 }, { t: 'Año', w: 0.6 }, { t: 'N° de serie', w: 1 }, { t: 'Motor', w: 2.4 }, { t: 'Hélice', w: 2.4 }, { t: 'Plazas', w: 0.6, a: 'r' }],
      [[`${ac.fabricante} ${ac.modelo}`, ac.anio || '—', ac.serie || '—', ac.motor || '—', ac.helice || '—', ac.asientos]]);
    doc.h2('Motor y hélice');
    doc.table([{ t: 'Componente', w: 1 }, { t: 'Modelo', w: 3 }, { t: 'TSO', a: 'r' }, { t: 'TBO', a: 'r' }, { t: 'Restante', a: 'r' }, { t: 'Avance', a: 'r' }],
      [['Motor', ac.motor || '—', U.num(ac.motorTSO) + ' h', U.int(ac.motorTBO) + ' h', U.num(ac.motorTBO - ac.motorTSO) + ' h', ac.motorTBO ? U.num(ac.motorTSO / ac.motorTBO * 100, 0) + '%' : '—'],
       ['Hélice', ac.helice || '—', U.num(ac.heliceTSO) + ' h', U.int(ac.heliceTBO) + ' h', U.num(ac.heliceTBO - ac.heliceTSO) + ' h', ac.heliceTBO ? U.num(ac.heliceTSO / ac.heliceTBO * 100, 0) + '%' : '—']]);
    doc.h2('Programa de mantenimiento');
    const ord = { vencido: 0, proximo: 1, ok: 2 };
    doc.table([{ t: 'Tarea', w: 3 }, { t: 'Intervalo', w: 1.5 }, { t: 'Última', w: 1.6 }, { t: 'Próxima', w: 1.6 }, { t: 'Restante', w: 1.4, a: 'r' }, { t: 'Proyección', w: 1.1 }, { t: 'Estado', w: 0.9 }],
      items.sort((a, b) => ord[a.st.estado] - ord[b.st.estado] || (a.st.remH ?? 9999) - (b.st.remH ?? 9999)).map(({ i, st }) => [i.nombre,
        [i.intervaloHoras ? `${i.intervaloHoras} h` : '', i.intervaloMeses ? `${i.intervaloMeses} meses` : ''].filter(Boolean).join(' o '),
        [i.ultimaFecha ? U.fmtDate(i.ultimaFecha) : '', i.intervaloHoras ? `${U.num(i.ultimoTach)} h` : ''].filter(Boolean).join(' · ') || '—',
        [st.nextTach !== null ? `${U.num(st.nextTach)} h` : '', st.nextDate ? U.fmtDate(st.nextDate) : ''].filter(Boolean).join(' · ') || '—',
        [st.remH !== null ? `${U.num(st.remH)} h` : '', st.remD !== null ? `${st.remD} días` : ''].filter(Boolean).join(' / ') || '—',
        st.proyeccion ? U.fmtDate(st.proyeccion) : '—', est[st.estado]]), { empty: 'Sin tareas en el programa.' });
    doc.h2('Novedades técnicas');
    const sev = { menor: 'Menor', mayor: 'Mayor', grounding: 'Impide el vuelo' };
    doc.table([{ t: 'Fecha', w: 1 }, { t: 'Descripción', w: 4, wrap: true }, { t: 'Severidad', w: 1.2 }, { t: 'Estado', w: 0.9 }, { t: 'Cierre', w: 3.5, wrap: true }],
      sq.map(q => [U.fmtDate(q.fecha), q.descripcion, sev[q.severidad] || q.severidad, q.estado === 'abierta' ? 'Abierta' : 'Cerrada', q.cierre ? `${U.fmtDate(q.cierre.fecha)}: ${q.cierre.accion}` : '—']), { empty: 'Sin novedades registradas.' });
    doc.h2('Historial de trabajos');
    doc.table([{ t: 'Fecha', w: 1 }, { t: 'Tipo', w: 1.2 }, { t: 'Descripción', w: 4.5, wrap: true }, { t: 'Tach', w: 0.8, a: 'r' }, { t: 'CMA', w: 1.8 }, { t: 'OT', w: 0.9 }, { t: 'Días', w: 0.6, a: 'r' }, { t: 'Costo', w: 1.2, a: 'r' }],
      recs.map(r => [U.fmtDate(r.fecha), (MANT_TIPOS.find(t => t[0] === r.tipo) || [, r.tipo])[1], r.descripcion, U.num(r.tach), r.cma || '—', r.ot || '—', r.diasFuera || 0, U.money(r.costo)]),
      { total: ['Total', '', `${recs.length} trabajos`, '', '', '', dias, U.money(cost)], empty: 'Sin trabajos registrados.' });
    doc.h2('Cambios de aceite');
    doc.table([{ t: 'Fecha', w: 1 }, { t: 'Tacómetro', w: 1, a: 'r' }, { t: 'Cantidad', w: 1, a: 'r' }, { t: 'Notas', w: 6, wrap: true }],
      oil.map(l => [U.fmtDate(l.fecha), U.num(l.tach) + ' h', U.num(l.qt) + ' qt', l.notas || '']), { empty: 'Sin cambios de aceite registrados.' });
    doc.h2('Documentos y certificados');
    doc.table([{ t: 'Documento', w: 3 }, { t: 'Número', w: 1.5 }, { t: 'Vencimiento', w: 1.5 }, { t: 'Estado', w: 1 }],
      (ac.docs || []).map(d => { const ds = DB.docStatus(d); return [d.nombre, d.numero || '—', d.vence ? `${U.fmtDate(d.vence)} (${ds.dias} días)` : 'No vence', est[ds.estado]]; }), { empty: 'Sin documentos.' });
    doc.para('Los intervalos de mantenimiento son referenciales: verifíquelos con el manual del fabricante, las directivas de aeronavegabilidad, la normativa DGAC y su CMA.');
    doc.save(`mantenimiento_${ac.matricula}_${U.today()}.pdf`);
  },
  'rep-kpi'(d) {
    const { n, fl, mr, sum, pil, totH } = Views.repData();
    const per = `<p class="small muted">Período: últimos ${n} meses.</p>`;
    const acCell = a => `<td><span class="dot" style="background:${a.color}"></span> <b>${U.esc(a.matricula)}</b> <span class="muted small">${U.esc(a.modelo)}</span></td>`;
    const tot = (label, cols) => `<tr style="font-weight:700"><td>${label}</td>${cols.map(c => `<td class="num">${c}</td>`).join('')}</tr>`;
    if (d.k === 'horas') {
      App.modal('Horas voladas', per + `<h4>Por aeronave</h4>${App.table(['Aeronave', { t: 'Vuelos', c: 'num' }, { t: 'Horas', c: 'num' }, { t: '% del total', c: 'num' }, { t: 'Aterrizajes', c: 'num' }],
        [...sum.map(x => `<tr>${acCell(x.a)}<td class="num">${x.n}</td><td class="num">${U.num(x.h)}</td><td class="num">${totH ? U.num(x.h / totH * 100, 0) : 0}%</td><td class="num">${x.at}</td></tr>`),
          tot('Total', [fl.length, U.num(totH), '100%', sum.reduce((t, x) => t + x.at, 0)])])}
        <h4 class="section">Por piloto</h4>${App.table(['Piloto', { t: 'Vuelos', c: 'num' }, { t: 'Horas', c: 'num' }, { t: '% del total', c: 'num' }],
        pil.map(x => `<tr><td>${U.esc(x.u.nombre)}</td><td class="num">${x.n}</td><td class="num">${U.num(x.h)}</td><td class="num">${totH ? U.num(x.h / totH * 100, 0) : 0}%</td></tr>`), 'Sin vuelos en el período')}`);
    }
    if (d.k === 'ingresos') {
      const ing = sum.reduce((t, x) => t + x.ing, 0);
      App.modal('Ingresos por vuelos', per + `<h4>Por aeronave</h4>${App.table(['Aeronave', { t: 'Horas', c: 'num' }, { t: 'Tarifa/h', c: 'num' }, { t: 'Ingresos', c: 'num' }, { t: '% del total', c: 'num' }],
        [...sum.map(x => `<tr>${acCell(x.a)}<td class="num">${U.num(x.h)}</td><td class="num">${U.money(x.a.tarifaHora)}</td><td class="num">${U.money(x.ing)}</td><td class="num">${ing ? U.num(x.ing / ing * 100, 0) : 0}%</td></tr>`),
          tot('Total', [U.num(totH), '', U.money(ing), '100%'])])}
        <h4 class="section">Por piloto</h4>${App.table(['Piloto', { t: 'Vuelos', c: 'num' }, { t: 'Horas', c: 'num' }, { t: 'Cargos', c: 'num' }],
        pil.slice().sort((a, b) => b.ing - a.ing).map(x => `<tr><td>${U.esc(x.u.nombre)}</td><td class="num">${x.n}</td><td class="num">${U.num(x.h)}</td><td class="num">${U.money(x.ing)}</td></tr>`), 'Sin vuelos en el período')}`);
    }
    if (d.k === 'mant') {
      const mc = sum.reduce((t, x) => t + x.mc, 0);
      App.modal('Costo de mantenimiento', per + `<h4>Por aeronave</h4>${App.table(['Aeronave', { t: 'Trabajos', c: 'num' }, { t: 'Días en taller', c: 'num' }, { t: 'Costo', c: 'num' }, { t: 'Por hora volada', c: 'num' }],
        [...sum.map(x => `<tr>${acCell(x.a)}<td class="num">${mr.filter(r => r.aircraftId === x.a.id).length}</td><td class="num">${x.dias}</td><td class="num">${U.money(x.mc)}</td><td class="num">${x.h ? U.money(x.mc / x.h) : '—'}</td></tr>`),
          tot('Total', [mr.length, sum.reduce((t, x) => t + x.dias, 0), U.money(mc), totH ? U.money(mc / totH) : '—'])])}
        <h4 class="section">Trabajos realizados</h4><div class="card">${Views.maintRecordsTable(mr)}</div>`);
    }
    if (d.k === 'comb') {
      const L = sum.reduce((t, x) => t + x.L, 0);
      App.modal('Combustible consumido', per + App.table(['Aeronave', { t: 'Horas', c: 'num' }, { t: 'Litros', c: 'num' }, { t: 'L/h real', c: 'num' }, { t: 'L/h nominal', c: 'num' }, { t: 'Desvío', c: 'num' }],
        [...sum.map(x => { const r = x.h ? x.L / x.h : 0, dv = r ? (r / x.a.consumoLh - 1) * 100 : null;
          return `<tr>${acCell(x.a)}<td class="num">${U.num(x.h)}</td><td class="num">${U.int(x.L)} L</td><td class="num">${r ? U.num(r) : '—'}</td><td class="num">${U.num(x.a.consumoLh)}</td><td class="num">${dv === null ? '—' : `<span style="color:${Math.abs(dv) > 12 ? 'var(--danger)' : 'inherit'}">${dv > 0 ? '+' : ''}${U.num(dv, 0)}%</span>`}</td></tr>`; }),
          tot('Total', [U.num(totH), U.int(L) + ' L', totH ? U.num(L / totH) : '—', '', ''])])
        + '<p class="small muted">Litros consumidos según el combustible al inicio de cada vuelo menos el remanente informado. Desvíos sobre ±12% se marcan en rojo.</p>');
    }
  },
  'maint-kpi'(d) {
    const ac = d.ac ? DB.ac(d.ac) : null, s = DB.s, suf = ac ? ` · ${ac.matricula}` : '';
    const byAc = x => !ac || x.aircraftId === ac.id;
    if (d.k === 'tierra') {
      const list = s.aircraft.filter(a => !DB.aircraftStatus(a).ok);
      App.modal('Aeronaves en tierra', list.length ? App.table(['Aeronave', 'Motivos', ''], list.map(a => `<tr><td><span class="dot" style="background:${a.color}"></span> <b>${U.esc(a.matricula)}</b><div class="small muted">${U.esc(a.modelo)}</div></td>
        <td><ul style="margin:0;padding-left:18px">${DB.aircraftStatus(a).reasons.map(r => `<li>${U.esc(r)}</li>`).join('')}</ul></td>
        <td><div class="actions"><button class="btn btn-sm" data-action="maint-ac" data-ac="${a.id}">Ver ficha</button></div></td></tr>`)) : '<div class="empty">Todas las aeronaves están disponibles para vuelo ✔</div>');
    }
    if (d.k === 'tareas') App.modal('Tareas vencidas y próximas' + suf, Views.maintItemsTable(ac ? ac.id : null, true));
    if (d.k === 'novedades') App.modal('Novedades abiertas' + suf, `<div class="card">${Views.squawkTable(s.squawks.filter(q => q.estado === 'abierta' && byAc(q)))}</div>`);
    if (d.k === 'costo') {
      const y = U.today().slice(0, 4), recs = s.maintRecords.filter(r => r.fecha >= y + '-01-01' && byAc(r));
      const total = recs.reduce((t, r) => t + Number(r.costo || 0), 0);
      App.modal(`Costo de mantenimiento ${y}` + suf, `<p>Total: <b>${App.isPilot ? '—' : U.money(total)}</b> en ${recs.length} trabajo(s).</p><div class="card">${Views.maintRecordsTable(recs)}</div>`);
    }
    if (d.k === 'ultimo') {
      const r = s.maintRecords.filter(byAc).sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
      if (!r) return App.modal('Último trabajo' + suf, '<div class="empty">Sin trabajos registrados.</div>', 'sm');
      const items = (r.itemIds || []).map(id => s.maintItems.find(i => i.id === id)).filter(Boolean);
      App.modal('Último trabajo' + suf, `<dl class="dl">
        <dt>Fecha</dt><dd>${U.fmtDate(r.fecha)}</dd><dt>Tipo</dt><dd>${U.esc((MANT_TIPOS.find(t => t[0] === r.tipo) || [, r.tipo])[1])}</dd>
        <dt>Descripción</dt><dd>${U.esc(r.descripcion)}</dd>${items.length ? `<dt>Tareas del programa</dt><dd>${items.map(i => U.esc(i.nombre)).join(', ')}</dd>` : ''}
        <dt>Tacómetro</dt><dd>${U.num(r.tach)} h</dd><dt>CMA / OT</dt><dd>${U.esc(r.cma || '—')} · ${U.esc(r.ot || '—')}</dd>
        <dt>Días fuera de servicio</dt><dd>${r.diasFuera || 0}</dd><dt>Costo</dt><dd>${App.isPilot ? '—' : U.money(r.costo)}</dd>
        <dt>Registrado por</dt><dd>${U.esc(DB.userName(r.userId))}</dd></dl>`, 'sm');
    }
  },
  'maint-ac'(d) { App.closeModal(); App.ui.maintAc = d.ac; App.refresh(); window.scrollTo(0, 0); },
  'cal-ac'(d) { App.ui.calAc = d.ac; if (d.ac && App.ui.calView !== 'lista') App.ui.calView = 'semana'; App.refresh(); },
  'cal-today'() { App.ui.calDate = U.today(); App.refresh(); },
  'cal-move'(d) { App.ui.calDate = U.isoDate(U.addDays(App.ui.calDate, Number(d.n) * (App.ui.calView === 'semana' ? 7 : 1))); App.refresh(); },
  'cal-click'(d, el, e) {
    if (e.target !== el) return;
    const y = e.clientY - el.getBoundingClientRect().top;
    let h = DB.cfg.horaInicio + Math.floor(y / 24) / 2;
    const hh = Math.floor(h), mm = h % 1 ? '30' : '00';
    Actions.openReservation({ aircraftId: d.ac, fecha: d.date, horaIni: `${U.pad(hh)}:${mm}`, horaFin: `${U.pad(Math.min(hh + 2, DB.cfg.horaFin))}:${mm}` });
  },
  'week-click'(d, el, e) {
    if (e.target !== el) return;
    Actions.openReservation({ aircraftId: d.ac, fecha: d.date });
  },

  /* ---------------- Reservas ---------------- */
  'res-new'(d) { Actions.openReservation({ aircraftId: d.ac }); },

  validateReservation(d, existing) {
    const errors = [], warnings = [];
    const isAdmin = App.isAdmin;
    const pilotId = isAdmin ? d.pilotId : (existing ? existing.pilotId : App.me.id);
    const fechaFin = d.tipo === 'travesia' && d.fechaFin ? d.fechaFin : d.fecha;
    const r = { aircraftId: d.aircraftId, pilotId, inicio: `${d.fecha}T${d.horaIni}`, fin: `${fechaFin}T${d.horaFin}`, tipo: d.tipo, destino: (d.destino || DB.cfg.aerodromo).toUpperCase(), notas: d.notas || '' };
    if (!d.aircraftId || !pilotId || !d.fecha || !d.horaIni || !d.horaFin) { errors.push('Complete aeronave, piloto, fecha y horario'); return { errors, warnings, r }; }
    if (r.fin <= r.inicio) errors.push('La hora de término debe ser posterior a la de inicio');
    const durH = (U.parse(r.fin) - U.parse(r.inicio)) / 3600000;
    if (!isAdmin) {
      if (U.parse(r.inicio) < new Date(Date.now() - 30 * 60000) && !existing) errors.push('No se puede reservar en el pasado');
      if (r.tipo !== 'travesia' && durH > DB.cfg.maxHorasReserva) errors.push(`La duración máxima de una reserva local es ${DB.cfg.maxHorasReserva} h (use el tipo «Travesía» para vuelos más largos)`);
      if (U.daysUntil(r.inicio.slice(0, 10)) > DB.cfg.maxDiasAnticipacion) errors.push(`Solo se puede reservar con hasta ${DB.cfg.maxDiasAnticipacion} días de anticipación`);
    }
    const h0 = +d.horaIni.slice(0, 2), h1 = +d.horaFin.slice(0, 2) + (+d.horaFin.slice(3) > 0 ? 1 : 0);
    if (h0 < DB.cfg.horaInicio || (fechaFin === d.fecha && h1 > DB.cfg.horaFin)) warnings.push(`Fuera del horario de operación (${DB.cfg.horaInicio}:00–${DB.cfg.horaFin}:00)`);
    const ov = DB.overlaps(r, existing && existing.id);
    ov.forEach(x => errors.push(x.aircraftId === r.aircraftId
      ? `${DB.acName(x.aircraftId)} ya está reservada ${U.fmtTime(x.inicio)}–${U.fmtTime(x.fin)} del ${U.fmtDate(x.inicio)}${App.isPilot && x.pilotId !== App.me.id ? '' : ' por ' + DB.userName(x.pilotId)}`
      : `El piloto ya tiene otra reserva (${DB.acName(x.aircraftId)}) en ese horario`));
    const ac = DB.ac(r.aircraftId);
    const ast = DB.aircraftStatus(ac);
    const pst = DB.pilotStatus(DB.user(pilotId), r.aircraftId);
    const block = [...ast.reasons.map(x => `${ac.matricula}: ${x}`), ...pst.reasons];
    errors.push(...block);
    warnings.push(...pst.warnings);
    // ¿Alcanza el mantenimiento para la duración estimada?
    const estTach = durH * 0.8;
    DB.s.maintItems.filter(i => i.aircraftId === ac.id).forEach(i => {
      const st = DB.itemStatus(i);
      if (st.remH !== null && st.remH > 0 && st.remH < estTach) warnings.push(`${i.nombre}: quedan solo ${U.num(st.remH)} h; un vuelo largo podría excederlas`);
      if (st.nextDate && st.nextDate < r.fin.slice(0, 10) && st.remD >= 0) warnings.push(`${i.nombre} vence el ${U.fmtDate(st.nextDate)}, antes del término de la reserva`);
    });
    if (ac.asientos && r.tipo === 'travesia') {
      const L = ac.combUsableL / ac.consumoLh;
      warnings.push(`Autonomía con estanques llenos ≈ ${U.num(L)} h (${U.int(ac.combUsableL)} L utilizables a ${U.num(ac.consumoLh)} L/h). Planifique reserva reglamentaria.`);
    }
    return { errors, warnings, r };
  },

  openReservation(pre = {}, existing) {
    const today = U.today();
    const v = existing ? {
      aircraftId: existing.aircraftId, pilotId: existing.pilotId, fecha: existing.inicio.slice(0, 10), fechaFin: existing.fin.slice(0, 10),
      horaIni: existing.inicio.slice(11, 16), horaFin: existing.fin.slice(11, 16), tipo: existing.tipo, destino: existing.destino, notas: existing.notas
    } : Object.assign((() => {
      const nh = new Date().getHours() + 1;
      return nh + 2 <= DB.cfg.horaFin && nh >= DB.cfg.horaInicio
        ? { fecha: today, horaIni: `${U.pad(nh)}:00`, horaFin: `${U.pad(nh + 2)}:00` }
        : nh < DB.cfg.horaInicio ? { fecha: today, horaIni: `${U.pad(DB.cfg.horaInicio)}:00`, horaFin: `${U.pad(DB.cfg.horaInicio + 2)}:00` }
        : { fecha: U.isoDate(U.addDays(today, 1)), horaIni: '09:00', horaFin: '11:00' };
    })(), { tipo: 'local', destino: DB.cfg.aerodromo, pilotId: App.isPilot ? App.me.id : '' }, pre);
    if (!v.aircraftId) {
      const okAc = DB.s.aircraft.find(a => DB.aircraftStatus(a).ok && (!App.isPilot || (App.me.habilitaciones || []).includes(a.id)));
      v.aircraftId = okAc ? okAc.id : DB.s.aircraft[0].id;
    }
    const acOpts = DB.s.aircraft.map(a => { const st = DB.aircraftStatus(a); return [a.id, `${a.matricula} · ${a.modelo}${st.ok ? '' : ' (no disponible)'}`]; });
    App.formModal({
      title: existing ? 'Modificar reserva' : 'Nueva reserva',
      fields: [
        { n: 'aircraftId', l: 'Aeronave', t: 'select', o: acOpts, v: v.aircraftId, req: 1 },
        App.isAdmin ? { n: 'pilotId', l: 'Piloto', t: 'select', o: App.pilotOptions('— Seleccione —'), v: v.pilotId, req: 1 } : { t: 'html', full: false, html: `<label>Piloto<input value="${U.esc(DB.userName(v.pilotId))}" readonly></label>` },
        { n: 'tipo', l: 'Tipo de vuelo', t: 'select', o: RES_TIPOS, v: v.tipo },
        { n: 'destino', l: 'Destino (OACI)', v: v.destino, ph: 'Código OACI' },
        { n: 'fecha', l: 'Fecha', t: 'date', v: v.fecha, req: 1 },
        { n: 'fechaFin', l: 'Fecha de regreso (travesías)', t: 'date', v: v.fechaFin || v.fecha, hint: 'Solo para travesías de más de un día' },
        { n: 'horaIni', l: 'Desde', t: 'time', v: v.horaIni, req: 1, step: 900 },
        { n: 'horaFin', l: 'Hasta', t: 'time', v: v.horaFin, req: 1, step: 900 },
        { n: 'notas', l: 'Observaciones', t: 'textarea', v: v.notas, full: 1, ph: 'Ruta, pasajeros, instructor, etc.' },
        { t: 'html', html: '<div id="resCheck"></div>' }
      ],
      submit: existing ? 'Guardar cambios' : 'Reservar',
      onInput(form) {
        const d = App.read(form);
        const ff = form.querySelector('[name=fechaFin]').closest('label');
        ff.style.display = d.tipo === 'travesia' ? '' : 'none';
        if (d.tipo !== 'travesia') form.querySelector('[name=fechaFin]').value = d.fecha;
        const { errors, warnings } = Actions.validateReservation(d, existing);
        document.getElementById('resCheck').innerHTML = errors.length ? `<div class="msg danger"><b>No disponible:</b><ul>${errors.map(e => `<li>${U.esc(e)}</li>`).join('')}</ul></div>` + (warnings.length ? `<div class="msg warn"><ul>${warnings.map(e => `<li>${U.esc(e)}</li>`).join('')}</ul></div>` : '')
          : `<div class="msg ok">✔ Aeronave y piloto disponibles en ese horario.</div>${warnings.length ? `<div class="msg warn"><ul>${warnings.map(e => `<li>${U.esc(e)}</li>`).join('')}</ul></div>` : ''}`;
      },
      onSubmit(d) {
        const { errors, r } = Actions.validateReservation(d, existing);
        if (errors.length) return errors;
        if (existing) {
          Object.assign(existing, r);
          if (App.isPilot && DB.cfg.requiereAprobacion) existing.estado = 'pendiente';
          DB.log(App.me.id, `Reserva modificada: ${DB.acName(r.aircraftId)} ${U.fmtDT(r.inicio)}`);
        } else {
          r.id = U.uid(); r.creado = U.today(); r.creadoPor = App.me.id;
          r.estado = App.isPilot && DB.cfg.requiereAprobacion ? 'pendiente' : 'confirmada';
          DB.s.reservations.push(r);
          DB.log(App.me.id, `Reserva creada: ${DB.acName(r.aircraftId)} ${U.fmtDT(r.inicio)}–${U.fmtTime(r.fin)} (${DB.userName(r.pilotId)})`);
        }
        App.ui.calDate = r.inicio.slice(0, 10);
        App.toast(r.estado === 'pendiente' ? 'Reserva enviada: queda pendiente de aprobación' : 'Reserva confirmada');
        return true;
      }
    });
  },

  'res-open'(d) {
    const r = DB.s.reservations.find(x => x.id === d.id);
    if (!r) return;
    const mine = r.pilotId === App.me.id;
    const canSee = !App.isPilot || mine;
    const ac = DB.ac(r.aircraftId);
    const future = r.fin >= U.isoDT(new Date());
    const canEdit = (App.isAdmin || mine) && ['pendiente', 'confirmada'].includes(r.estado) && future;
    const canFly = (App.isAdmin || mine) && r.estado === 'confirmada' && U.parse(r.inicio) <= new Date(Date.now() + 12 * 3600000);
    const fl = r.flightId && DB.s.flights.find(f => f.id === r.flightId);
    App.modal('Reserva', `
      <div class="hero" style="margin-bottom:14px;--c:${ac.color}"><div><div class="ac-reg">${U.esc(ac.matricula)}</div><div class="muted">${U.esc(ac.fabricante)} ${U.esc(ac.modelo)}</div></div>
      <div class="hero-stats"><div class="hs"><div class="l">${U.dayName(r.inicio)} ${U.fmtDate(r.inicio)}</div><div class="v">${U.fmtTime(r.inicio)}–${U.fmtTime(r.fin)}</div></div></div></div>
      <dl class="dl"><dt>Piloto</dt><dd>${canSee ? U.esc(DB.userName(r.pilotId)) : 'Reservado por otro socio'}</dd><dt>Tipo</dt><dd>${U.esc((RES_TIPOS.find(t => t[0] === r.tipo) || [, r.tipo])[1])}</dd>
      <dt>Destino</dt><dd>${U.esc(r.destino || '—')}</dd>${r.fin.slice(0, 10) !== r.inicio.slice(0, 10) ? `<dt>Regreso</dt><dd>${U.fmtDT(r.fin)}</dd>` : ''}<dt>Estado</dt><dd>${App.badge(r.estado, RES_ESTADO[r.estado])}</dd>
      ${canSee && r.notas ? `<dt>Observaciones</dt><dd>${U.esc(r.notas)}</dd>` : ''}${fl ? `<dt>Vuelo registrado</dt><dd>${U.num(fl.hobbsFin - fl.hobbsIni)} h · ${U.money(fl.costo)}</dd>` : ''}</dl>
      <div class="form-actions">
        ${App.isAdmin && r.estado === 'pendiente' ? `<button class="btn btn-danger" data-action="res-reject" data-id="${r.id}">Rechazar</button><button class="btn btn-primary" data-action="res-approve" data-id="${r.id}">✔ Aprobar</button>` : ''}
        ${canEdit ? `<button class="btn btn-danger" data-action="res-cancel" data-id="${r.id}">Cancelar reserva</button><button class="btn" data-action="res-edit" data-id="${r.id}">Modificar</button>` : ''}
        ${canFly ? `<button class="btn btn-accent" data-action="flight-new" data-res="${r.id}">✈ Registrar vuelo</button>` : ''}
        <button class="btn" data-action="close-modal">Cerrar</button>
      </div>`, 'sm');
  },
  'res-edit'(d) { const r = DB.s.reservations.find(x => x.id === d.id); App.closeModal(); Actions.openReservation({}, r); },
  'res-approve'(d) {
    const r = DB.s.reservations.find(x => x.id === d.id);
    const ov = DB.overlaps(r, r.id);
    if (ov.length) return App.toast('No se puede aprobar: se superpone con otra reserva', true);
    r.estado = 'confirmada'; r.aprobadaPor = App.me.id;
    DB.log(App.me.id, `Reserva aprobada: ${DB.acName(r.aircraftId)} ${U.fmtDT(r.inicio)} (${DB.userName(r.pilotId)})`);
    DB.save(); App.closeModal(); App.toast('Reserva aprobada'); App.refresh();
  },
  'res-reject'(d) {
    const r = DB.s.reservations.find(x => x.id === d.id);
    r.estado = 'rechazada';
    DB.log(App.me.id, `Reserva rechazada: ${DB.acName(r.aircraftId)} ${U.fmtDT(r.inicio)} (${DB.userName(r.pilotId)})`);
    DB.save(); App.closeModal(); App.toast('Reserva rechazada'); App.refresh();
  },
  'res-cancel'(d) {
    const r = DB.s.reservations.find(x => x.id === d.id);
    App.confirm('Cancelar reserva', `¿Cancelar la reserva de ${U.esc(DB.acName(r.aircraftId))} del ${U.fmtDT(r.inicio)}?`, () => {
      r.estado = 'cancelada'; r.canceladaPor = App.me.id;
      DB.log(App.me.id, `Reserva cancelada: ${DB.acName(r.aircraftId)} ${U.fmtDT(r.inicio)}`);
      DB.save(); App.toast('Reserva cancelada'); App.refresh();
    }, 'Cancelar reserva', true);
  },

  /* ---------------- Vuelos ---------------- */
  'flight-new'(d) {
    const res = d.res && DB.s.reservations.find(x => x.id === d.res);
    let acId = res ? res.aircraftId : d.ac;
    if (!acId) {
      const mineToday = DB.s.reservations.find(r => r.pilotId === App.me.id && r.estado === 'confirmada' && r.inicio.slice(0, 10) === U.today());
      if (mineToday) return Actions['flight-new']({ res: mineToday.id });
      acId = (DB.s.aircraft.find(a => !App.isPilot || (App.me.habilitaciones || []).includes(a.id)) || DB.s.aircraft[0]).id;
    }
    App.closeModal();
    const ac0 = DB.ac(acId);
    const myRes = DB.s.reservations.filter(r => r.estado === 'confirmada' && (App.isAdmin || r.pilotId === App.me.id) && r.inicio.slice(0, 10) <= U.today() && r.inicio.slice(0, 10) >= U.isoDate(U.addDays(U.today(), -7)));
    App.formModal({
      title: 'Registrar vuelo',
      top: `<div class="msg info">Registre los valores de horómetro y tacómetro al terminar, el combustible cargado y el remanente medido. Así se actualizan las horas de la aeronave, los mantenimientos y su cuenta.</div>`,
      fields: [
        { n: 'reservaId', l: 'Reserva asociada', t: 'select', o: [['', '— Sin reserva —']].concat(myRes.map(r => [r.id, `${DB.acName(r.aircraftId)} · ${U.fmtDT(r.inicio)} · ${DB.userName(r.pilotId)}`])), v: res ? res.id : '' },
        { n: 'aircraftId', l: 'Aeronave', t: 'select', o: App.acOptions(), v: acId, req: 1 },
        App.isAdmin ? { n: 'pilotId', l: 'Piloto al mando', t: 'select', o: App.pilotOptions('— Seleccione —'), v: res ? res.pilotId : '', req: 1 } : { t: 'html', full: false, html: `<label>Piloto al mando<input value="${U.esc(App.me.nombre)}" readonly></label>` },
        { n: 'fecha', l: 'Fecha', t: 'date', v: res ? res.inicio.slice(0, 10) : U.today(), req: 1 },
        { n: 'tipo', l: 'Tipo de vuelo', t: 'select', o: RES_TIPOS, v: res ? res.tipo : 'local' },
        { n: 'origen', l: 'Origen', v: DB.cfg.aerodromo, req: 1 },
        { n: 'destino', l: 'Destino', v: res ? res.destino : DB.cfg.aerodromo, req: 1 },
        { t: 'sec', l: 'Horas' },
        { n: 'hobbsIni', l: 'Horómetro inicial', t: 'number', step: '0.1', v: ac0.hobbs, req: 1, ro: !App.isAdmin, hint: App.isAdmin ? '' : 'Último valor registrado' },
        { n: 'hobbsFin', l: 'Horómetro final', t: 'number', step: '0.1', req: 1 },
        { n: 'tachIni', l: 'Tacómetro inicial', t: 'number', step: '0.1', v: ac0.tach, req: 1, ro: !App.isAdmin },
        { n: 'tachFin', l: 'Tacómetro final', t: 'number', step: '0.1', req: 1 },
        { n: 'aterrizajes', l: 'Aterrizajes', t: 'number', min: 0, v: 1, req: 1 },
        { t: 'sec', l: 'Combustible' },
        { t: 'html', html: '<div id="fuelInfo" class="small muted"></div>' },
        { n: 'combCargadoL', l: 'Combustible cargado antes del vuelo (L)', t: 'number', min: 0, step: '1', v: 0 },
        { n: 'combOrigen', l: 'Origen del combustible', t: 'select', o: COMB_ORIGEN, v: 'club' },
        { n: 'combMontoPagado', l: 'Monto pagado por el combustible externo ($)', t: 'number', min: 0, hint: 'Solo si lo pagó usted fuera del club' },
        { n: 'combRemanenteL', l: 'Combustible remanente al terminar (L)', t: 'number', min: 0, step: '1', hint: 'Medido con varilla/indicador. Si lo deja vacío se estima con el consumo típico.' },
        { t: 'sec', l: 'Aceite y novedades' },
        { n: 'aceiteQt', l: 'Aceite agregado (qt)', t: 'number', min: 0, step: '0.5', v: 0 },
        { n: 'aceiteNivelQt', l: 'Nivel de aceite en prevuelo (qt)', t: 'number', min: 0, step: '0.5' },
        { n: 'novedades', l: 'Novedades del vuelo', t: 'textarea', full: 1, ph: 'Sin novedad / describa cualquier anomalía' },
        { n: 'reportar', l: 'Reportar como novedad técnica para mantenimiento', t: 'checkbox', full: 1 },
        { n: 'severidad', l: 'Severidad de la novedad', t: 'select', o: SEVERIDAD, v: 'menor', full: 1 },
        { t: 'html', html: '<div id="flSummary"></div>' }
      ],
      submit: 'Registrar vuelo',
      onInput(form) {
        const el = n => form.querySelector(`[name=${n}]`);
        if (form._res !== el('reservaId').value) {
          form._res = el('reservaId').value;
          const r = DB.s.reservations.find(x => x.id === form._res);
          if (r) {
            el('aircraftId').value = r.aircraftId;
            if (el('pilotId')) el('pilotId').value = r.pilotId;
            el('fecha').value = r.inicio.slice(0, 10);
            el('destino').value = r.destino || DB.cfg.aerodromo;
          }
        }
        const d = App.read(form);
        const ac = DB.ac(d.aircraftId);
        if (form._ac !== d.aircraftId) {
          form._ac = d.aircraftId;
          el('hobbsIni').value = ac.hobbs; el('tachIni').value = ac.tach;
          d.hobbsIni = ac.hobbs; d.tachIni = ac.tach;
        }
        form.querySelector('[name=severidad]').closest('label').style.display = d.reportar ? '' : 'none';
        form.querySelector('[name=combMontoPagado]').closest('label').style.display = d.combOrigen === 'externo_piloto' ? '' : 'none';
        document.getElementById('fuelInfo').innerHTML = `Capacidad ${U.int(ac.combCapL)} L. Consumo típico ${U.num(ac.consumoLh)} L/h.`;
        const h = d.hobbsFin != null && d.hobbsIni != null ? d.hobbsFin - d.hobbsIni : 0;
        const t = d.tachFin != null && d.tachIni != null ? d.tachFin - d.tachIni : 0;
        if (h > 0) {
          const base = DB.cfg.cobroBase === 'tach' ? t : h;
          const ini = Math.min(ac.combCapL, ac.combActualL + (d.combCargadoL || 0));
          const cons = d.combRemanenteL != null ? ini - d.combRemanenteL : ac.consumoLh * h;
          const c = Actions.flightCharges(ac, base, d);
          document.getElementById('flSummary').innerHTML = `<div class="msg info"><b>Resumen:</b> ${U.num(h)} h horómetro · ${U.num(t)} h tach · consumo ${U.int(cons)} L (${U.num(cons / h)} L/h${d.combRemanenteL == null ? ', estimado' : ''}) · cargo ${U.money(c.vuelo)}${c.comb ? ' + combustible ' + U.money(c.comb) : ''}${c.reembolso ? ' · reembolso ' + U.money(c.reembolso) : ''}</div>`;
        } else document.getElementById('flSummary').innerHTML = '';
      },
      onSubmit(d) { return Actions.saveFlight(d); }
    });
  },

  flightCharges(ac, base, d) {
    const vuelo = Math.round(base * ac.tarifaHora);
    const L = Number(d.combCargadoL) || 0;
    let comb = 0, reembolso = 0;
    if (ac.tarifaTipo === 'seca' && d.combOrigen === 'club') comb = Math.round(L * DB.cfg.precioAvgas);
    if (ac.tarifaTipo !== 'seca' && d.combOrigen === 'externo_piloto' && L > 0) reembolso = Math.round(d.combMontoPagado || L * DB.cfg.precioAvgas);
    return { vuelo, comb, reembolso };
  },

  saveFlight(d) {
    const errors = [];
    const ac = DB.ac(d.aircraftId);
    const pilotId = App.isAdmin ? d.pilotId : App.me.id;
    const pilot = DB.user(pilotId);
    if (!pilot) errors.push('Seleccione el piloto');
    if (d.hobbsFin == null || d.hobbsFin <= d.hobbsIni) errors.push('El horómetro final debe ser mayor que el inicial');
    if (d.tachFin == null || d.tachFin < d.tachIni) errors.push('El tacómetro final no puede ser menor que el inicial');
    if (d.hobbsFin - d.hobbsIni > 14) errors.push('Más de 14 horas en un solo registro: revise los valores');
    if (!App.isAdmin && Math.abs(d.hobbsIni - ac.hobbs) > 0.05) errors.push('El horómetro inicial no coincide con el último registrado. Avise al administrador.');
    if (d.fecha > U.today()) errors.push('La fecha del vuelo no puede ser futura');
    const cargado = Number(d.combCargadoL) || 0;
    if (d.combOrigen === 'club' && cargado > DB.s.fuelStock.litros) errors.push(`El estanque del club solo tiene ${U.int(DB.s.fuelStock.litros)} L`);
    const combIni = Math.min(ac.combCapL, ac.combActualL + cargado);
    if (d.combRemanenteL != null && d.combRemanenteL > combIni) errors.push('El remanente no puede ser mayor que el combustible al inicio');
    if (errors.length) return errors;

    const h = U.round(d.hobbsFin - d.hobbsIni, 1), t = U.round(d.tachFin - d.tachIni, 1);
    const consumido = d.combRemanenteL != null ? combIni - d.combRemanenteL : U.round(ac.consumoLh * h, 0);
    const fl = {
      id: U.uid(), reservaId: d.reservaId || null, aircraftId: ac.id, pilotId, fecha: d.fecha, tipo: d.tipo,
      origen: d.origen.toUpperCase(), destino: d.destino.toUpperCase(), hobbsIni: d.hobbsIni, hobbsFin: d.hobbsFin, tachIni: d.tachIni, tachFin: d.tachFin,
      aterrizajes: d.aterrizajes || 0, combAntesL: ac.combActualL, combCargadoL: cargado, combOrigen: cargado ? d.combOrigen : '', combInicialL: combIni,
      combRemanenteL: d.combRemanenteL, consumidoL: U.round(consumido, 1), consumoLh: d.combRemanenteL != null ? U.round(consumido / h, 1) : 0,
      aceiteQt: d.aceiteQt || 0, aceiteNivelQt: d.aceiteNivelQt, novedades: d.novedades, registradoPor: App.me.id,
      prev: { hobbs: ac.hobbs, tach: ac.tach, fus: ac.horasFuselaje, mot: ac.motorTSO, hel: ac.heliceTSO, comb: ac.combActualL, stock: DB.s.fuelStock.litros }
    };
    const base = DB.cfg.cobroBase === 'tach' ? t : h;
    const c = this.flightCharges(ac, base, d);
    fl.costo = c.vuelo + c.comb;
    // Aeronave
    ac.hobbs = d.hobbsFin; ac.tach = d.tachFin;
    ac.horasFuselaje = U.round(ac.horasFuselaje + t, 1); ac.motorTSO = U.round(ac.motorTSO + t, 1); ac.heliceTSO = U.round(ac.heliceTSO + t, 1);
    ac.combActualL = Math.max(0, U.round(combIni - consumido, 0));
    // Combustible
    if (cargado > 0) {
      DB.s.fuelLogs.push({ id: U.uid(), aircraftId: ac.id, fecha: d.fecha, litros: cargado, precioL: d.combOrigen === 'externo_piloto' && d.combMontoPagado ? Math.round(d.combMontoPagado / cargado) : DB.cfg.precioAvgas, origen: d.combOrigen, userId: pilotId, flightId: fl.id, notas: 'Carga previa al vuelo' });
      if (d.combOrigen === 'club') DB.s.fuelStock.litros = Math.max(0, DB.s.fuelStock.litros - cargado);
    }
    if (fl.aceiteQt > 0) DB.s.oilLogs.push({ id: U.uid(), aircraftId: ac.id, fecha: d.fecha, qt: fl.aceiteQt, tach: d.tachIni, tipo: 'reposicion', userId: pilotId, flightId: fl.id, notas: d.aceiteNivelQt != null ? `Nivel prevuelo ${d.aceiteNivelQt} qt` : '' });
    // Cuenta del piloto
    DB.s.transactions.push({ id: U.uid(), userId: pilotId, fecha: d.fecha, tipo: 'cargo', concepto: `Vuelo ${ac.matricula} · ${U.num(base)} h ${DB.cfg.cobroBase}`, monto: c.vuelo, ref: fl.id });
    if (c.comb) DB.s.transactions.push({ id: U.uid(), userId: pilotId, fecha: d.fecha, tipo: 'cargo', concepto: `Combustible ${cargado} L · ${ac.matricula}`, monto: c.comb, ref: fl.id });
    if (c.reembolso) DB.s.transactions.push({ id: U.uid(), userId: pilotId, fecha: d.fecha, tipo: 'abono', concepto: `Reembolso combustible externo ${cargado} L`, monto: c.reembolso, ref: fl.id });
    pilot.horasTotales = U.round((pilot.horasTotales || 0) + h, 1);
    if (d.reservaId) { const r = DB.s.reservations.find(x => x.id === d.reservaId); if (r) { r.estado = 'completada'; r.flightId = fl.id; } }
    if (d.reportar && d.novedades) DB.s.squawks.push({ id: U.uid(), aircraftId: ac.id, fecha: d.fecha, reportadoPor: pilotId, descripcion: d.novedades, severidad: d.severidad, estado: 'abierta', notas: '' });
    DB.s.flights.push(fl);
    DB.log(App.me.id, `Vuelo registrado: ${ac.matricula} ${U.num(h)} h (${pilot.nombre})`);
    const st = DB.aircraftStatus(ac);
    App.toast(`Vuelo registrado: ${U.num(h)} h · cargo ${U.money(fl.costo)}` + (st.ok ? '' : ` · ATENCIÓN: ${ac.matricula} queda no disponible`), !st.ok);
    return true;
  },

  'flight-view'(d) {
    const f = DB.s.flights.find(x => x.id === d.id);
    const ac = DB.ac(f.aircraftId);
    App.modal(`Vuelo ${ac.matricula} · ${U.fmtDate(f.fecha)}`, `<dl class="dl">
      ${App.isMec ? '' : `<dt>Piloto</dt><dd>${U.esc(DB.userName(f.pilotId))}</dd>`}<dt>Ruta</dt><dd>${U.esc(f.origen)} → ${U.esc(f.destino)} · ${U.esc((RES_TIPOS.find(t => t[0] === f.tipo) || [, f.tipo || ''])[1])}</dd>
      <dt>Horómetro</dt><dd>${U.num(f.hobbsIni)} → ${U.num(f.hobbsFin)} (${U.num(f.hobbsFin - f.hobbsIni)} h)</dd><dt>Tacómetro</dt><dd>${U.num(f.tachIni)} → ${U.num(f.tachFin)} (${U.num(f.tachFin - f.tachIni)} h)</dd>
      <dt>Aterrizajes</dt><dd>${f.aterrizajes}</dd>
      <dt>Combustible</dt><dd>Cargado ${U.int(f.combCargadoL)} L · remanente ${f.combRemanenteL != null ? U.int(f.combRemanenteL) + ' L' : 'no informado'}</dd>
      <dt>Consumo</dt><dd>${U.int(f.consumidoL)} L${f.consumoLh ? ` · ${U.num(f.consumoLh)} L/h` : ' (estimado)'}</dd>
      <dt>Aceite agregado</dt><dd>${U.num(f.aceiteQt)} qt</dd><dt>Novedades</dt><dd>${U.esc(f.novedades || 'Sin novedad')}</dd>
      ${(App.isPilot && f.pilotId !== App.me.id) || App.isMec ? '' : `<dt>Cargo</dt><dd>${U.money(f.costo)}</dd>`}</dl>
      <div class="form-actions"><button class="btn" data-action="close-modal">Cerrar</button></div>`, 'sm');
  },

  'flight-del'(d) {
    const f = DB.s.flights.find(x => x.id === d.id);
    const ac = DB.ac(f.aircraftId);
    App.confirm('Anular vuelo', `Se anulará el vuelo de ${U.esc(ac.matricula)} del ${U.fmtDate(f.fecha)} (${U.num(f.hobbsFin - f.hobbsIni)} h). Se revertirán las horas, el combustible, el aceite y los cargos asociados. ¿Continuar?`, () => {
      if (f.prev) {
        ac.hobbs = f.prev.hobbs; ac.tach = f.prev.tach; ac.horasFuselaje = f.prev.fus; ac.motorTSO = f.prev.mot; ac.heliceTSO = f.prev.hel; ac.combActualL = f.prev.comb;
      } else {
        const t = f.tachFin - f.tachIni;
        ac.hobbs = f.hobbsIni; ac.tach = f.tachIni; ac.horasFuselaje = U.round(ac.horasFuselaje - t, 1); ac.motorTSO = U.round(ac.motorTSO - t, 1); ac.heliceTSO = U.round(ac.heliceTSO - t, 1); ac.combActualL = f.combAntesL;
      }
      if (f.combOrigen === 'club') DB.s.fuelStock.litros += f.combCargadoL;
      DB.s.fuelLogs = DB.s.fuelLogs.filter(l => l.flightId !== f.id);
      DB.s.oilLogs = DB.s.oilLogs.filter(l => l.flightId !== f.id);
      DB.s.transactions = DB.s.transactions.filter(t => t.ref !== f.id);
      const p = DB.user(f.pilotId); if (p) p.horasTotales = U.round(p.horasTotales - (f.hobbsFin - f.hobbsIni), 1);
      const r = DB.s.reservations.find(x => x.flightId === f.id); if (r) { r.estado = 'confirmada'; delete r.flightId; }
      DB.s.flights = DB.s.flights.filter(x => x.id !== f.id);
      DB.log(App.me.id, `Vuelo anulado: ${ac.matricula} ${U.fmtDate(f.fecha)}`);
      DB.save(); App.toast('Vuelo anulado'); App.refresh();
    }, 'Anular vuelo', true);
  },

  /* ---------------- Aeronaves ---------------- */
  'ac-tab'(d) { App.ui.acTab = d.t; App.refresh(); },
  'ac-new'() { Actions.openAircraft(); },
  'ac-edit'(d) { Actions.openAircraft(DB.ac(d.id)); },
  openAircraft(ac) {
    const v = ac || { color: '#2f80ed', tarifaTipo: 'humeda', asientos: 4, motorTBO: 2000, heliceTBO: 2000, aceiteConsumoMaxQtH: 0.25, estado: 'operativa' };
    App.formModal({
      title: ac ? `Editar ${ac.matricula}` : 'Nueva aeronave',
      fields: [
        { t: 'sec', l: 'Identificación' },
        { n: 'matricula', l: 'Matrícula', v: v.matricula, req: 1, ph: 'CC-XXX' }, { n: 'estado', l: 'Estado', t: 'select', o: AC_ESTADOS, v: v.estado },
        { n: 'fabricante', l: 'Fabricante', v: v.fabricante, req: 1 }, { n: 'modelo', l: 'Modelo', v: v.modelo, req: 1 },
        { n: 'anio', l: 'Año', t: 'number', v: v.anio }, { n: 'serie', l: 'N° de serie', v: v.serie },
        { n: 'motor', l: 'Motor', v: v.motor }, { n: 'helice', l: 'Hélice', v: v.helice },
        { n: 'asientos', l: 'Plazas', t: 'number', v: v.asientos, min: 1 }, { n: 'color', l: 'Color en el calendario', t: 'color', v: v.color },
        { t: 'sec', l: 'Horas (registro actual)' },
        { n: 'hobbs', l: 'Horómetro', t: 'number', step: '0.1', v: v.hobbs, req: 1 }, { n: 'tach', l: 'Tacómetro', t: 'number', step: '0.1', v: v.tach, req: 1 },
        { n: 'horasFuselaje', l: 'Tiempo total fuselaje (h)', t: 'number', step: '0.1', v: v.horasFuselaje }, { n: 'motorTSO', l: 'Motor: horas desde overhaul (TSO)', t: 'number', step: '0.1', v: v.motorTSO },
        { n: 'motorTBO', l: 'Motor: TBO (h)', t: 'number', v: v.motorTBO }, { n: 'heliceTSO', l: 'Hélice: TSO (h)', t: 'number', step: '0.1', v: v.heliceTSO },
        { n: 'heliceTBO', l: 'Hélice: TBO (h)', t: 'number', v: v.heliceTBO },
        { t: 'sec', l: 'Combustible y aceite' },
        { n: 'combCapL', l: 'Capacidad total combustible (L)', t: 'number', v: v.combCapL, req: 1 }, { n: 'combUsableL', l: 'Combustible utilizable (L)', t: 'number', v: v.combUsableL, req: 1 },
        { n: 'consumoLh', l: 'Consumo típico (L/h)', t: 'number', step: '0.1', v: v.consumoLh, req: 1 }, 
        { n: 'aceiteCapQt', l: 'Capacidad de aceite (qt)', t: 'number', step: '0.5', v: v.aceiteCapQt }, { n: 'aceiteMinQt', l: 'Aceite mínimo para vuelo (qt)', t: 'number', step: '0.5', v: v.aceiteMinQt },
        { n: 'aceiteConsumoMaxQtH', l: 'Consumo de aceite máximo aceptable (qt/h)', t: 'number', step: '0.01', v: v.aceiteConsumoMaxQtH },
        { t: 'sec', l: 'Performance y tarifa' },
        { n: 'velocidadCrucero', l: 'Velocidad de crucero (kt)', t: 'number', v: v.velocidadCrucero }, { n: 'pesoVacio', l: 'Peso vacío (kg)', t: 'number', v: v.pesoVacio },
        { n: 'pesoMax', l: 'Peso máximo de despegue (kg)', t: 'number', v: v.pesoMax }, { n: 'tarifaHora', l: 'Tarifa por hora ($)', t: 'number', v: v.tarifaHora, req: 1 },
        { n: 'tarifaTipo', l: 'Tipo de tarifa', t: 'select', o: [['humeda', 'Húmeda (incluye combustible)'], ['seca', 'Seca (combustible se cobra aparte)']], v: v.tarifaTipo },
        { n: 'notas', l: 'Notas', t: 'textarea', v: v.notas, full: 1 },
        !ac ? { n: 'crearPrograma', l: 'Crear programa de mantenimiento básico (aceite 50 h, 100 h, anual, magnetos, transponder, ELT)', t: 'checkbox', v: true, full: 1 } : null
      ],
      onSubmit(d) {
        d.matricula = d.matricula.toUpperCase();
        if (DB.s.aircraft.some(a => a.matricula === d.matricula && a !== ac)) return 'Ya existe una aeronave con esa matrícula';
        if (d.combUsableL > d.combCapL) return 'El combustible utilizable no puede superar la capacidad total';
        const crear = d.crearPrograma; delete d.crearPrograma;
        ['horasFuselaje', 'motorTSO', 'heliceTSO'].forEach(k => { if (d[k] == null) d[k] = 0; });
        if (!ac) d.combActualL = 0;
        if (ac) { Object.assign(ac, d); DB.log(App.me.id, `Aeronave editada: ${ac.matricula}`); }
        else {
          const n = Object.assign({ id: U.uid(), docs: [{ id: U.uid(), nombre: 'Certificado de aeronavegabilidad', vence: '' }, { id: U.uid(), nombre: 'Seguro de responsabilidad civil', vence: '' }] }, d);
          DB.s.aircraft.push(n);
          if (crear) DB.s.maintItems.push(...Seed.makeItems(n, U.today()));
          DB.log(App.me.id, `Aeronave agregada: ${n.matricula}`);
        }
        return true;
      }
    });
  },

  'doc-new'(d) { Actions.openDoc(DB.ac(d.ac)); },
  'doc-edit'(d) { const ac = DB.ac(d.ac); Actions.openDoc(ac, ac.docs.find(x => x.id === d.id)); },
  openDoc(ac, doc) {
    App.formModal({
      title: doc ? 'Editar documento' : 'Nuevo documento', size: 'sm',
      fields: [{ n: 'nombre', l: 'Documento', v: doc && doc.nombre, req: 1, full: 1 }, { n: 'numero', l: 'Número', v: doc && doc.numero }, { n: 'vence', l: 'Vencimiento', t: 'date', v: doc && doc.vence, hint: 'Deje vacío si no vence' }],
      onSubmit(d) {
        if (doc) Object.assign(doc, d); else { ac.docs = ac.docs || []; ac.docs.push(Object.assign({ id: U.uid() }, d)); }
        DB.log(App.me.id, `Documento ${d.nombre} de ${ac.matricula} actualizado`);
        return true;
      }
    });
  },
  'doc-del'(d) {
    const ac = DB.ac(d.ac);
    App.confirm('Eliminar documento', '¿Eliminar este documento?', () => { ac.docs = ac.docs.filter(x => x.id !== d.id); DB.save(); App.refresh(); }, 'Eliminar', true);
  },

  /* ---------------- Mantenimiento ---------------- */
  'item-new'(d) { Actions.openItem(null, d.ac); },
  'item-edit'(d) { Actions.openItem(DB.s.maintItems.find(i => i.id === d.id)); },
  openItem(item, acId) {
    const v = item || { aircraftId: acId || DB.s.aircraft[0].id, tipo: 'inspeccion', ultimaFecha: U.today() };
    if (!item && v.aircraftId) v.ultimoTach = DB.ac(v.aircraftId).tach;
    App.formModal({
      title: item ? 'Editar ítem del programa' : 'Nuevo ítem del programa',
      fields: [
        { n: 'aircraftId', l: 'Aeronave', t: 'select', o: App.acOptions(), v: v.aircraftId, req: 1, ro: !!item },
        { n: 'tipo', l: 'Tipo', t: 'select', o: [['inspeccion', 'Inspección'], ['componente', 'Componente / equipo'], ['AD', 'Directiva de aeronavegabilidad (AD)'], ['otro', 'Otro']], v: v.tipo },
        { n: 'nombre', l: 'Tarea', v: v.nombre, req: 1, full: 1, ph: 'Ej. Inspección de 100 horas, AD 2011-10-09…' },
        { n: 'intervaloHoras', l: 'Cada (horas tacómetro)', t: 'number', v: v.intervaloHoras || '', hint: 'Deje vacío si no aplica' },
        { n: 'intervaloMeses', l: 'Cada (meses)', t: 'number', v: v.intervaloMeses || '', hint: 'Se cumple lo que ocurra primero' },
        { n: 'ultimoTach', l: 'Último cumplimiento (tach)', t: 'number', step: '0.1', v: v.ultimoTach },
        { n: 'ultimaFecha', l: 'Último cumplimiento (fecha)', t: 'date', v: v.ultimaFecha },
        { n: 'notas', l: 'Notas / referencia', t: 'textarea', v: v.notas, full: 1 }
      ],
      bottom: item ? `<div class="form-actions" style="justify-content:flex-start;border:0;margin:0"><button type="button" class="btn btn-danger btn-sm" id="itemDel">Eliminar ítem</button></div>` : '',
      onOpen() {
        const b = document.getElementById('itemDel');
        if (b) b.onclick = () => App.confirm('Eliminar ítem', `¿Eliminar «${U.esc(item.nombre)}» del programa de ${U.esc(DB.acName(item.aircraftId))}?`, () => { DB.s.maintItems = DB.s.maintItems.filter(i => i !== item); DB.save(); App.refresh(); }, 'Eliminar', true);
      },
      onSubmit(d) {
        if (!d.intervaloHoras && !d.intervaloMeses) return 'Indique un intervalo en horas, en meses o ambos';
        d.intervaloHoras = d.intervaloHoras || 0; d.intervaloMeses = d.intervaloMeses || 0; d.ultimoTach = d.ultimoTach || 0;
        if (item) Object.assign(item, d); else DB.s.maintItems.push(Object.assign({ id: U.uid() }, d));
        DB.log(App.me.id, `Programa de mantenimiento: ${d.nombre} (${DB.acName(d.aircraftId)})`);
        return true;
      }
    });
  },

  'maint-new'(d) {
    const acId = d.ac || DB.s.aircraft[0].id;
    const build = id => {
      const ac = DB.ac(id);
      const items = DB.s.maintItems.filter(i => i.aircraftId === id).map(i => { const st = DB.itemStatus(i); return [i.id, `${i.nombre}${st.estado !== 'ok' ? ' (' + (st.estado === 'vencido' ? 'vencido' : 'próximo') + ')' : ''}`]; });
      const sq = DB.s.squawks.filter(q => q.aircraftId === id && q.estado === 'abierta').map(q => [q.id, q.descripcion]);
      return { ac, items, sq };
    };
    const open = (id, keep) => {
      const { ac, items, sq } = build(id);
      App.formModal({
        title: 'Registrar trabajo de mantenimiento',
        fields: [
          { n: 'aircraftId', l: 'Aeronave', t: 'select', o: App.acOptions(), v: id, req: 1 },
          { n: 'tipo', l: 'Tipo de trabajo', t: 'select', o: MANT_TIPOS, v: keep.tipo || 'programado' },
          { n: 'fecha', l: 'Fecha de término', t: 'date', v: keep.fecha || U.today(), req: 1 },
          { n: 'tach', l: 'Tacómetro al momento del trabajo', t: 'number', step: '0.1', v: ac.tach, req: 1 },
          { n: 'descripcion', l: 'Descripción del trabajo', t: 'textarea', v: keep.descripcion, req: 1, full: 1 },
          { n: 'itemIds', l: 'Tareas del programa cumplidas (se reinician sus contadores)', t: 'checks', o: items, full: 1 },
          sq.length ? { n: 'squawkIds', l: 'Novedades que quedan resueltas', t: 'checks', o: sq, full: 1 } : null,
          { n: 'cma', l: 'CMA / taller', v: keep.cma || '' }, { n: 'ot', l: 'N° orden de trabajo / certificado', v: keep.ot || '' },
          { n: 'costo', l: 'Costo total ($)', t: 'number', min: 0, v: keep.costo }, { n: 'diasFuera', l: 'Días fuera de servicio', t: 'number', min: 0, v: keep.diasFuera || 0 },
          { n: 'aceiteQt', l: 'Aceite cargado en cambio (qt)', t: 'number', step: '0.5', v: ac.aceiteCapQt, hint: 'Se registra si marca la tarea de cambio de aceite' },
          { n: 'operativa', l: `Dejar ${ac.matricula} como operativa al finalizar`, t: 'checkbox', v: ac.estado !== 'operativa', full: 1 }
        ],
        onOpen(form) { form.aircraftId.addEventListener('change', () => open(form.aircraftId.value, App.read(form))); },
        onSubmit(x) {
          const ac = DB.ac(x.aircraftId);
          if (x.tach > ac.tach + 0.05) return `El tacómetro (${x.tach}) es mayor que el último registrado (${ac.tach}). Registre primero los vuelos pendientes.`;
          const rec = { id: U.uid(), aircraftId: ac.id, fecha: x.fecha, tipo: x.tipo, descripcion: x.descripcion, itemIds: x.itemIds, tach: x.tach, cma: x.cma, ot: x.ot, costo: x.costo || 0, diasFuera: x.diasFuera || 0, userId: App.me.id };
          DB.s.maintRecords.push(rec);
          x.itemIds.forEach(id => {
            const it = DB.s.maintItems.find(i => i.id === id);
            it.ultimoTach = x.tach; it.ultimaFecha = x.fecha;
            if (it.clave === 'aceite' && x.aceiteQt) DB.s.oilLogs.push({ id: U.uid(), aircraftId: ac.id, fecha: x.fecha, qt: x.aceiteQt, tach: x.tach, tipo: 'cambio', userId: App.me.id, notas: rec.ot || 'Cambio de aceite' });
          });
          (x.squawkIds || []).forEach(id => { const q = DB.s.squawks.find(s => s.id === id); q.estado = 'cerrada'; q.cierre = { fecha: x.fecha, por: App.me.id, accion: x.descripcion + (x.ot ? ` (${x.ot})` : '') }; });
          if (x.operativa) ac.estado = 'operativa';
          DB.log(App.me.id, `Mantenimiento registrado en ${ac.matricula}: ${x.descripcion}`);
          App.toast('Trabajo registrado');
          return true;
        }
      });
    };
    open(acId, {});
  },
  'maint-del'(d) {
    App.confirm('Eliminar registro', 'Se eliminará el registro del historial. Los contadores del programa no se modifican. ¿Continuar?', () => {
      DB.s.maintRecords = DB.s.maintRecords.filter(r => r.id !== d.id); DB.log(App.me.id, 'Registro de mantenimiento eliminado'); DB.save(); App.refresh();
    }, 'Eliminar', true);
  },

  'squawk-new'(d) {
    App.formModal({
      title: 'Reportar novedad técnica', size: 'sm',
      top: '<div class="msg info">Use este formulario para informar cualquier falla o anomalía. Si la novedad impide el vuelo, la aeronave quedará bloqueada para reservas hasta que mantenimiento la cierre.</div>',
      fields: [
        { n: 'aircraftId', l: 'Aeronave', t: 'select', o: App.acOptions(), v: d.ac || DB.s.aircraft[0].id, req: 1, full: 1 },
        { n: 'descripcion', l: 'Descripción', t: 'textarea', req: 1, full: 1 },
        { n: 'severidad', l: 'Severidad', t: 'select', o: SEVERIDAD, v: 'menor', full: 1 }
      ],
      onSubmit(x) {
        DB.s.squawks.push({ id: U.uid(), aircraftId: x.aircraftId, fecha: U.today(), reportadoPor: App.me.id, descripcion: x.descripcion, severidad: x.severidad, estado: 'abierta', notas: '' });
        DB.log(App.me.id, `Novedad reportada en ${DB.acName(x.aircraftId)}: ${x.descripcion}`);
        App.toast(x.severidad === 'grounding' ? `${DB.acName(x.aircraftId)} queda en tierra hasta resolver la novedad` : 'Novedad reportada', x.severidad === 'grounding');
        return true;
      }
    });
  },
  'squawk-close'(d) {
    const q = DB.s.squawks.find(s => s.id === d.id);
    App.formModal({
      title: 'Cerrar novedad', size: 'sm', top: `<div class="msg warn">${U.esc(DB.acName(q.aircraftId))}: ${U.esc(q.descripcion)}</div>`,
      fields: [{ n: 'accion', l: 'Acción correctiva', t: 'textarea', req: 1, full: 1 }, { n: 'fecha', l: 'Fecha', t: 'date', v: U.today(), req: 1 }],
      onSubmit(x) {
        q.estado = 'cerrada'; q.cierre = { fecha: x.fecha, por: App.me.id, accion: x.accion };
        DB.log(App.me.id, `Novedad cerrada en ${DB.acName(q.aircraftId)}: ${x.accion}`);
        return true;
      }
    });
  },

  /* ---------------- Combustible ---------------- */
  'fuel-new'(d) {
    if (App.isMec) return; // el perfil de mantenimiento no registra cargas
    App.formModal({
      title: 'Registrar carga de combustible', size: 'sm',
      fields: [
        { n: 'aircraftId', l: 'Aeronave', t: 'select', o: App.acOptions(), v: d.ac || DB.s.aircraft[0].id, req: 1, full: 1 },
        { t: 'html', html: '<div id="fInfo" class="small muted"></div>' },
        { n: 'fecha', l: 'Fecha', t: 'date', v: U.today(), req: 1 },
        { n: 'litros', l: 'Litros cargados', t: 'number', min: 1, req: 1 },
        { n: 'origen', l: 'Origen', t: 'select', o: COMB_ORIGEN, v: 'club', full: 1 },
        { n: 'monto', l: 'Monto pagado ($)', t: 'number', min: 0, hint: 'Solo para combustible externo' },
        { n: 'notas', l: 'Notas', v: '', ph: 'Lugar, boleta, etc.' }
      ],
      onInput(form) {
        const x = App.read(form), ac = DB.ac(x.aircraftId);
        document.getElementById('fInfo').innerHTML = `Estanque del club: ${U.int(DB.s.fuelStock.litros)} L.`;
        form.querySelector('[name=monto]').closest('label').style.display = x.origen === 'club' ? 'none' : '';
      },
      onSubmit(x) {
        const ac = DB.ac(x.aircraftId);
        if (x.origen === 'club' && x.litros > DB.s.fuelStock.litros) return `El estanque del club solo tiene ${U.int(DB.s.fuelStock.litros)} L`;
        ac.combActualL = Math.min(ac.combCapL, ac.combActualL + x.litros);
        if (x.origen === 'club') DB.s.fuelStock.litros -= x.litros;
        const precioL = x.origen !== 'club' && x.monto ? Math.round(x.monto / x.litros) : DB.cfg.precioAvgas;
        DB.s.fuelLogs.push({ id: U.uid(), aircraftId: ac.id, fecha: x.fecha, litros: x.litros, precioL, origen: x.origen, userId: App.me.id, notas: x.notas });
        if (App.me.rol !== 'mecanico') {
          if (ac.tarifaTipo === 'seca' && x.origen === 'club') DB.s.transactions.push({ id: U.uid(), userId: App.me.id, fecha: x.fecha, tipo: 'cargo', concepto: `Combustible ${x.litros} L · ${ac.matricula}`, monto: Math.round(x.litros * DB.cfg.precioAvgas), ref: 'comb' });
          if (ac.tarifaTipo !== 'seca' && x.origen === 'externo_piloto') DB.s.transactions.push({ id: U.uid(), userId: App.me.id, fecha: x.fecha, tipo: 'abono', concepto: `Reembolso combustible externo ${x.litros} L · ${ac.matricula}`, monto: Math.round(x.monto || x.litros * DB.cfg.precioAvgas), ref: 'comb' });
        }
        DB.log(App.me.id, `Carga de combustible: ${ac.matricula} ${x.litros} L (${x.origen})`);
        App.toast('Carga registrada');
        return true;
      }
    });
  },
  'fuel-adjust'(d) {
    const ac = DB.ac(d.ac);
    App.formModal({
      title: `Medición de combustible · ${ac.matricula}`, size: 'sm',
      top: `<div class="msg info">Registre el combustible real medido con varilla. El sistema registra la diferencia como ajuste. Valor actual: <b>${U.int(ac.combActualL)} L</b>.</div>`,
      fields: [{ n: 'litros', l: 'Litros medidos a bordo', t: 'number', min: 0, max: ac.combCapL, v: ac.combActualL, req: 1 }, { n: 'notas', l: 'Observación', v: 'Medición con varilla' }],
      onSubmit(x) {
        if (x.litros > ac.combCapL) return 'Supera la capacidad de la aeronave';
        const diff = x.litros - ac.combActualL;
        DB.s.fuelLogs.push({ id: U.uid(), aircraftId: ac.id, fecha: U.today(), litros: U.round(diff, 0), precioL: 0, origen: 'ajuste', userId: App.me.id, notas: `${x.notas} (${U.int(ac.combActualL)} → ${U.int(x.litros)} L)` });
        ac.combActualL = x.litros;
        DB.log(App.me.id, `Medición de combustible ${ac.matricula}: ${x.litros} L`);
        return true;
      }
    });
  },
  'fuel-buy'() {
    App.formModal({
      title: 'Compra de AVGAS para el estanque', size: 'sm',
      fields: [
        { n: 'fecha', l: 'Fecha', t: 'date', v: U.today(), req: 1 }, { n: 'litros', l: 'Litros', t: 'number', min: 1, req: 1 },
        { n: 'precioL', l: 'Precio por litro ($)', t: 'number', v: DB.cfg.precioAvgas, req: 1 }, { n: 'proveedor', l: 'Proveedor', req: 1 },
        { n: 'documento', l: 'Factura / guía', full: 1 }, { n: 'actualizarPrecio', l: 'Usar este precio como referencia para los cobros', t: 'checkbox', full: 1 }
      ],
      onSubmit(x) {
        const fs = DB.s.fuelStock;
        if (fs.litros + x.litros > fs.capacidad) return `Supera la capacidad del estanque (${U.int(fs.capacidad - fs.litros)} L disponibles)`;
        fs.litros += x.litros;
        DB.s.fuelPurchases.push({ id: U.uid(), fecha: x.fecha, litros: x.litros, precioL: x.precioL, proveedor: x.proveedor, documento: x.documento });
        if (x.actualizarPrecio) DB.cfg.precioAvgas = x.precioL;
        DB.log(App.me.id, `Compra AVGAS: ${x.litros} L a ${U.money(x.precioL)}/L`);
        return true;
      }
    });
  },

  /* ---------------- Aceite ---------------- */
  'oil-new'(d) {
    if (App.isMec) return; // el perfil de mantenimiento no registra aceite
    App.formModal({
      title: 'Registrar aceite', size: 'sm',
      fields: [
        { n: 'aircraftId', l: 'Aeronave', t: 'select', o: App.acOptions(), v: d.ac || DB.s.aircraft[0].id, req: 1, full: 1 },
        { n: 'tipo', l: 'Tipo', t: 'select', o: App.isPilot ? [['reposicion', 'Reposición (agregar aceite)']] : [['reposicion', 'Reposición (agregar aceite)'], ['cambio', 'Cambio completo de aceite']], v: 'reposicion', full: 1 },
        { n: 'qt', l: 'Cantidad (qt)', t: 'number', step: '0.5', min: 0.5, v: 1, req: 1 },
        { n: 'fecha', l: 'Fecha', t: 'date', v: U.today(), req: 1 },
        { n: 'notas', l: 'Notas', full: 1, ph: 'Marca/tipo de aceite, nivel previo, etc.' },
        App.isPilot ? null : { n: 'resetItem', l: 'Reiniciar la tarea «Cambio de aceite y filtro» del programa', t: 'checkbox', v: true, full: 1 }
      ],
      onInput(form) { const r = form.querySelector('[name=resetItem]'); if (r) r.closest('label').style.display = form.tipo.value === 'cambio' ? '' : 'none'; },
      onSubmit(x) {
        const ac = DB.ac(x.aircraftId);
        if (x.qt > ac.aceiteCapQt) return `La cantidad supera la capacidad del motor (${ac.aceiteCapQt} qt)`;
        DB.s.oilLogs.push({ id: U.uid(), aircraftId: ac.id, fecha: x.fecha, qt: x.qt, tach: ac.tach, tipo: x.tipo, userId: App.me.id, notas: x.notas });
        if (x.tipo === 'cambio' && x.resetItem) {
          const it = DB.s.maintItems.find(i => i.aircraftId === ac.id && i.clave === 'aceite');
          if (it) { it.ultimoTach = ac.tach; it.ultimaFecha = x.fecha; }
        }
        DB.log(App.me.id, `Aceite ${x.tipo}: ${ac.matricula} ${x.qt} qt`);
        const rate = DB.oilRate(ac.id).rate;
        App.toast(rate > ac.aceiteConsumoMaxQtH ? `Registrado. Atención: consumo de ${U.num(rate, 2)} qt/h supera el máximo` : 'Aceite registrado', rate > ac.aceiteConsumoMaxQtH);
        return true;
      }
    });
  },

  /* ---------------- Usuarios ---------------- */
  'user-new'() { Actions.openUser(); },
  'user-edit'(d) { Actions.openUser(DB.user(d.id)); },
  openUser(u) {
    const v = u || { rol: 'piloto', activo: true, habilitaciones: [], horasTotales: 0, medClase: 'Clase 2', licTipo: 'Piloto privado de avión' };
    App.formModal({
      title: u ? `Editar · ${u.nombre}` : 'Nuevo usuario',
      fields: [
        { t: 'sec', l: 'Cuenta' },
        { n: 'nombre', l: 'Nombre completo', v: v.nombre, req: 1 }, { n: 'usuario', l: 'Usuario (para ingresar)', v: v.usuario, req: 1 },
        { n: 'rol', l: 'Perfil', t: 'select', o: [['piloto', 'Piloto socio'], ['admin', 'Administrador'], ['mecanico', 'Mantenimiento']], v: v.rol, ro: u && u.id === App.me.id },
        { n: 'pass', l: u ? 'Nueva contraseña (opcional)' : 'Contraseña', t: 'password', req: !u, hint: u ? 'Deje vacío para mantener la actual' : 'Mínimo 6 caracteres' },
        { n: 'activo', l: 'Usuario activo', t: 'checkbox', v: v.activo }, { n: 'vuela', l: 'Administrador que también vuela', t: 'checkbox', v: v.vuela },
        { t: 'sec', l: 'Contacto' },
        { n: 'rut', l: 'RUT', v: v.rut }, { n: 'email', l: 'Correo', t: 'email', v: v.email }, { n: 'telefono', l: 'Teléfono', v: v.telefono }, { n: 'socioDesde', l: 'Socio desde', t: 'date', v: v.socioDesde },
        { t: 'sec', l: 'Licencia y certificado médico' },
        { n: 'licTipo', l: 'Tipo de licencia', t: 'select', o: ['Alumno piloto', 'Piloto deportivo', 'Piloto privado de avión', 'Piloto comercial de avión', 'Piloto de transporte de línea aérea', 'Instructor de vuelo', '—'].map(x => [x, x]), v: v.licTipo },
        { n: 'licNumero', l: 'N° de licencia', v: v.licNumero }, { n: 'licVence', l: 'Vencimiento licencia', t: 'date', v: v.licVence },
        { n: 'medClase', l: 'Clase de certificado médico', t: 'select', o: [['Clase 1', 'Clase 1'], ['Clase 2', 'Clase 2'], ['Clase 3', 'Clase 3']], v: v.medClase },
        { n: 'medVence', l: 'Vencimiento certificado médico', t: 'date', v: v.medVence }, { n: 'horasTotales', l: 'Horas de vuelo totales', t: 'number', step: '0.1', v: v.horasTotales },
        { n: 'habilitaciones', l: 'Habilitado (chequeado) para volar', t: 'checks', o: DB.s.aircraft.map(a => [a.id, a.matricula + ' · ' + a.modelo]), v: v.habilitaciones, full: 1 },
        { n: 'notas', l: 'Notas', t: 'textarea', v: v.notas, full: 1 }
      ],
      bottom: u && u.id !== App.me.id ? '<div style="margin-top:12px"><button type="button" class="btn btn-danger btn-sm" id="userDel">Eliminar usuario</button></div>' : '',
      onOpen() {
        const b = document.getElementById('userDel');
        if (b) b.onclick = () => {
          const used = DB.s.flights.some(f => f.pilotId === u.id) || DB.s.transactions.some(t => t.userId === u.id);
          if (used) return App.toast('Tiene vuelos o movimientos registrados: desactívelo en lugar de eliminarlo', true);
          App.confirm('Eliminar usuario', `¿Eliminar a ${U.esc(u.nombre)}?`, () => { DB.s.users = DB.s.users.filter(x => x !== u); DB.s.reservations = DB.s.reservations.filter(r => r.pilotId !== u.id); DB.save(); App.refresh(); }, 'Eliminar', true);
        };
      },
      onSubmit(x) {
        x.usuario = x.usuario.toLowerCase();
        if (!/^[a-z0-9._-]{3,}$/.test(x.usuario)) return 'El usuario debe tener al menos 3 caracteres (letras, números, punto o guion)';
        if (DB.s.users.some(o => o.usuario === x.usuario && o !== u)) return 'Ese nombre de usuario ya existe';
        if (x.pass && x.pass.length < 6) return 'La contraseña debe tener al menos 6 caracteres';
        if (u && u.rol === 'admin' && x.rol !== 'admin' && DB.s.users.filter(o => o.rol === 'admin' && o.activo).length < 2) return 'Debe existir al menos un administrador activo';
        const pass = x.pass; delete x.pass;
        if (u) { Object.assign(u, x); if (pass) u.pass = U.sha256(pass); DB.log(App.me.id, `Usuario editado: ${u.nombre}`); }
        else { DB.s.users.push(Object.assign({ id: U.uid(), pass: U.sha256(pass) }, x)); DB.log(App.me.id, `Usuario creado: ${x.nombre}`); }
        return true;
      }
    });
  },
  'me-edit'() {
    const u = App.me;
    App.formModal({
      title: 'Editar mis datos', size: 'sm',
      fields: [{ n: 'email', l: 'Correo', t: 'email', v: u.email, full: 1 }, { n: 'telefono', l: 'Teléfono', v: u.telefono }, { n: 'rut', l: 'RUT', v: u.rut }],
      onSubmit(x) { Object.assign(u, x); DB.log(u.id, 'Actualizó sus datos de contacto'); return true; }
    });
  },
  'me-pass'() {
    const u = App.me;
    App.formModal({
      title: 'Cambiar contraseña', size: 'sm',
      fields: [{ n: 'actual', l: 'Contraseña actual', t: 'password', req: 1, full: 1 }, { n: 'nueva', l: 'Nueva contraseña', t: 'password', req: 1, full: 1 }, { n: 'repite', l: 'Repita la nueva contraseña', t: 'password', req: 1, full: 1 }],
      onSubmit(x) {
        if (U.sha256(x.actual) !== u.pass) return 'La contraseña actual no es correcta';
        if (x.nueva.length < 6) return 'La nueva contraseña debe tener al menos 6 caracteres';
        if (x.nueva !== x.repite) return 'Las contraseñas no coinciden';
        u.pass = U.sha256(x.nueva); DB.log(u.id, 'Cambió su contraseña'); App.toast('Contraseña actualizada');
        return true;
      }
    });
  },

  /* ---------------- Cuentas ---------------- */
  'tx-new'(d) {
    const u = DB.user(d.id);
    App.formModal({
      title: `${d.tipo === 'abono' ? 'Registrar pago' : 'Cargo manual'} · ${u.nombre}`, size: 'sm',
      top: `<div class="msg info">Saldo actual: <b>${U.money(DB.balance(u.id))}</b></div>`,
      fields: [
        { n: 'fecha', l: 'Fecha', t: 'date', v: U.today(), req: 1 }, { n: 'monto', l: 'Monto ($)', t: 'number', min: 1, req: 1, v: d.tipo === 'abono' ? Math.max(0, -DB.balance(u.id)) || '' : '' },
        { n: 'concepto', l: 'Concepto', v: d.tipo === 'abono' ? 'Pago transferencia' : '', req: 1, full: 1 }
      ],
      onSubmit(x) {
        DB.s.transactions.push({ id: U.uid(), userId: u.id, fecha: x.fecha, tipo: d.tipo, concepto: x.concepto, monto: x.monto, ref: 'manual', por: App.me.id });
        DB.log(App.me.id, `${d.tipo === 'abono' ? 'Pago' : 'Cargo'} ${U.money(x.monto)} · ${u.nombre}`);
        return true;
      }
    });
  },
  'tx-del'(d) {
    const t = DB.s.transactions.find(x => x.id === d.id);
    if (!t) return;
    App.confirm('Eliminar movimiento', `¿Eliminar «${U.esc(t.concepto)}» por ${U.money(t.monto)}?`, () => {
      DB.s.transactions = DB.s.transactions.filter(x => x !== t); DB.log(App.me.id, `Movimiento eliminado: ${t.concepto} ${U.money(t.monto)}`); DB.save(); App.refresh();
    }, 'Eliminar', true);
  },
  'fees-gen'() {
    const ym = U.today().slice(0, 7), ref = 'cuota-' + ym;
    const users = DB.s.users.filter(u => u.activo && (u.rol === 'piloto' || u.vuela));
    const pend = users.filter(u => !DB.s.transactions.some(t => t.userId === u.id && t.ref === ref));
    if (!pend.length) return App.toast('Las cuotas de este mes ya fueron generadas');
    App.confirm('Generar cuotas', `Se cargará la cuota social de ${U.money(DB.cfg.cuotaSocial)} a ${pend.length} socio(s) activo(s) por ${U.monthName(+ym.slice(5) - 1)} ${ym.slice(0, 4)}.`, () => {
      pend.forEach(u => DB.s.transactions.push({ id: U.uid(), userId: u.id, fecha: U.today(), tipo: 'cargo', concepto: `Cuota social ${U.monthName(+ym.slice(5) - 1)} ${ym.slice(0, 4)}`, monto: DB.cfg.cuotaSocial, ref }));
      DB.log(App.me.id, `Cuotas generadas (${pend.length})`); DB.save(); App.toast('Cuotas generadas'); App.refresh();
    });
  },

  /* ---------------- Avisos ---------------- */
  'notice-new'() {
    App.formModal({
      title: 'Publicar aviso', size: 'sm',
      fields: [{ n: 'titulo', l: 'Título', req: 1, full: 1 }, { n: 'texto', l: 'Texto', t: 'textarea', req: 1, full: 1 }, { n: 'importante', l: 'Destacar como importante', t: 'checkbox', full: 1 }],
      onSubmit(x) { DB.s.notices.push(Object.assign({ id: U.uid(), fecha: U.today(), autor: App.me.id }, x)); DB.log(App.me.id, 'Aviso publicado: ' + x.titulo); return true; }
    });
  },
  'notice-del'(d) { App.confirm('Eliminar aviso', '¿Eliminar este aviso?', () => { DB.s.notices = DB.s.notices.filter(n => n.id !== d.id); DB.save(); App.refresh(); }, 'Eliminar', true); },

  /* ---------------- Exportaciones ---------------- */
  'export-flights'() { Actions.exportFlights(App.isPilot ? DB.s.flights.filter(f => f.pilotId === App.me.id) : DB.s.flights); },
  'export-flights-all'() { Actions.exportFlights(DB.s.flights); },
  exportFlights(list) {
    const rows = [['Fecha', 'Aeronave', 'Piloto', 'Tipo', 'Origen', 'Destino', 'Horómetro inicial', 'Horómetro final', 'Horas de horómetro', 'Tach inicial', 'Tach final', 'Horas tach', 'Aterrizajes', 'Comb. cargado L', 'Origen comb.', 'Remanente L', 'Consumido L', 'L/h', 'Aceite qt', 'Cargo $', 'Novedades'],
      ...list.slice().sort((a, b) => a.fecha.localeCompare(b.fecha)).map(f => [f.fecha, DB.acName(f.aircraftId), DB.userName(f.pilotId), f.tipo, f.origen, f.destino, f.hobbsIni, f.hobbsFin, U.round(f.hobbsFin - f.hobbsIni, 1), f.tachIni, f.tachFin, U.round(f.tachFin - f.tachIni, 1), f.aterrizajes, f.combCargadoL, f.combOrigen, f.combRemanenteL ?? '', f.consumidoL, f.consumoLh, f.aceiteQt, f.costo, f.novedades || ''])];
    // El perfil de mantenimiento no ve los cargos ni los pilotos
    if (App.isMec) rows.forEach(r => { r.splice(r.length - 2, 1); r.splice(2, 1); });
    U.csv(rows, `vuelos_${U.today()}.csv`);
  },
  'export-maint'() {
    U.csv([['Fecha', 'Aeronave', 'Tipo', 'Descripción', 'Tach', 'CMA', 'OT', 'Días fuera', 'Costo $'],
      ...DB.s.maintRecords.slice().sort((a, b) => a.fecha.localeCompare(b.fecha)).map(r => [r.fecha, DB.acName(r.aircraftId), r.tipo, r.descripcion, r.tach, r.cma, r.ot, r.diasFuera, r.costo])], `mantenimiento_${U.today()}.csv`);
  },
  'export-fuel'() {
    U.csv([['Fecha', 'Aeronave', 'Litros', 'Origen', 'Precio/L', 'Registrado por', 'Notas'],
      ...DB.s.fuelLogs.slice().sort((a, b) => a.fecha.localeCompare(b.fecha)).map(l => [l.fecha, DB.acName(l.aircraftId), l.litros, l.origen, l.precioL, DB.userName(l.userId), l.notas || ''])], `combustible_${U.today()}.csv`);
  },
  'export-res'() {
    U.csv([['Inicio', 'Fin', 'Aeronave', 'Piloto', 'Tipo', 'Destino', 'Estado', 'Notas'],
      ...DB.s.reservations.slice().sort((a, b) => a.inicio.localeCompare(b.inicio)).map(r => [r.inicio.replace('T', ' '), r.fin.replace('T', ' '), DB.acName(r.aircraftId), DB.userName(r.pilotId), r.tipo, r.destino, r.estado, r.notas || ''])], `reservas_${U.today()}.csv`);
  },
  'export-statement'(d) {
    const tx = DB.s.transactions.filter(t => t.userId === d.id).sort((a, b) => a.fecha.localeCompare(b.fecha));
    let run = 0;
    U.csv([['Fecha', 'Concepto', 'Cargo', 'Abono', 'Saldo'], ...tx.map(t => { run += (t.tipo === 'abono' ? 1 : -1) * t.monto; return [t.fecha, t.concepto, t.tipo === 'cargo' ? t.monto : '', t.tipo === 'abono' ? t.monto : '', run]; })], `estado_cuenta_${DB.user(d.id).usuario}_${U.today()}.csv`);
  },

  /* ---------------- Respaldo ---------------- */
  backup() {
    U.download(JSON.stringify(DB.s, null, 1), `respaldo_flota_${U.today()}.json`, 'application/json');
    DB.log(App.me.id, 'Respaldo descargado'); DB.save();
  },
  restore(file) {
    if (!file) return;
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const data = JSON.parse(rd.result);
        if (!data.version || !Array.isArray(data.aircraft) || !Array.isArray(data.users)) throw new Error('El archivo no es un respaldo válido');
        App.confirm('Restaurar respaldo', `Se reemplazarán todos los datos actuales por el respaldo (${data.aircraft.length} aeronaves, ${data.users.length} usuarios, ${(data.flights || []).length} vuelos). ¿Continuar?`, () => {
          DB.s = data; DB.migrate(); DB.log(App.me.id, 'Respaldo restaurado'); DB.save();
          App.toast('Respaldo restaurado'); App.applyBranding();
          const me = DB.user(App.me.id); if (!me) return App.logout(); App.me = me; App.refresh();
        }, 'Restaurar', true);
      } catch (e) { App.toast('No se pudo leer el archivo: ' + e.message, true); }
    };
    rd.readAsText(file);
  },
  'reset-demo'() {
    App.confirm('Reiniciar datos', 'Se borrarán TODOS los datos y se cargarán los datos de demostración. Descargue un respaldo antes si lo necesita.', () => { DB.reset(); App.logout(); }, 'Reiniciar', true);
  },
  'reset-empty'() {
    App.confirm('Comenzar desde cero', 'Se borrarán vuelos, reservas, mantenimientos, combustible, aceite, cuentas y avisos. Se conservan usuarios, aeronaves (con sus horas y combustible actuales) y el programa de mantenimiento. ¿Continuar?', () => {
      const s = DB.s;
      ['maintRecords', 'squawks', 'reservations', 'flights', 'fuelLogs', 'fuelPurchases', 'oilLogs', 'transactions', 'notices'].forEach(k => s[k] = []);
      s.audit = []; DB.log(App.me.id, 'Datos operativos reiniciados'); DB.save(); App.toast('Listo: el club parte sin movimientos'); App.refresh();
    }, 'Borrar movimientos', true);
  }
};
