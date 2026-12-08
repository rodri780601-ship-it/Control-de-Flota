# Plan de mejora de «Club Aéreo · Gestión de Flota» (v1, 8 de diciembre de 2026)

Este plan **propone**; no modifica código. Los problemas y su gravedad están en `PROBLEMAS.md`. Orden: por gravedad y, dentro
de ella, por dependencia. Los esfuerzos son **estimaciones** del integrador, no mediciones.

## Antes de todo: un arnés de pruebas (no existe hoy)
La app no tiene suite de pruebas. Se propone `pruebas/` con un arnés CDP en Node que abra `index.html` en Chrome headless,
inicie sesión con los usuarios de demostración (admin, taller, mrojas), ejecute acciones por la interfaz o por `Actions.*`
y lea `localStorage` para comparar. Es la misma técnica de las sondas que produjeron los hallazgos «observado» de esta
versión (scratchpad de la sesión: `sondas/cdp.mjs`, `helpers.js`, `sondas.mjs`); habría que copiarla al repositorio.
Comando propuesto: `node pruebas/correr.mjs [P-xxx]` (sale 1 si alguna prueba falla). Regla: cada prueba se escribe y
**se ve en rojo contra el código actual** antes de tocar la app; después del arreglo se ve en verde.

Pregunta abierta (quién decide: responsable del proyecto): ¿se agrega un `package.json` sólo para las pruebas, o el arnés
queda sin dependencias (CDP por WebSocket a mano, como las sondas)?

---

## P-001 · Escalada de privilegios a Administrador desde la consola (Crítica*)
- **Causa raíz (líneas leídas):** `openUser` (js/actions.js:878-919) no comprueba que quien la invoca sea Administrador;
  su `onSubmit` hace `Object.assign(u, x)` (914) con todo lo que venga del formulario, incluido el `input type="hidden"` que
  reemplaza al select de perfil deshabilitado (js/app.js:202). `me-edit` hace `Object.assign(u, x)` (925) con cualquier campo.
- **Solución propuesta:** (1) guarda al inicio de `openUser`, `user-new`, `user-edit`: `if (!App.isAdmin) return`;
  (2) en `onSubmit`, copiar sólo campos de una lista blanca y, para el propio usuario, ignorar `rol`;
  (3) en `me-edit`, copiar sólo `email`, `telefono`, `rut`.
- **Alternativas descartadas:** quitar el input hidden (no basta: la acción sigue abierta desde la consola); ofuscar
  `Actions` (no es control).
- **Pasos:** escribir prueba → verla roja → agregar guardas y listas blancas → verla verde → repetir sondas 8, 9, 13, 14, 23, 24.
- **Prueba que debe verse en rojo:** con sesión «mrojas», `Actions.openUser(App.me)`, poner `rol=admin` en el hidden y
  enviar; luego `me-edit` con campo extra `rol`. Hoy guarda `rol: "admin"`. Comando: `node pruebas/correr.mjs P-001`.
- **Criterio de aceptación:** en ambos caminos `rol` queda `piloto`; con sesión «taller» igual; el Administrador sigue
  pudiendo cambiar el perfil de otros.
- **Riesgos:** ninguna guarda en el navegador es control real mientras no haya servidor (ver P-003); romper la edición de
  usuarios del Administrador si la lista blanca omite un campo.
- **Dependencias:** P-002 (mismo patrón de guarda; conviene hacerlos juntos).
- **Quién decide (pregunta abierta):** ¿la guarda va acción por acción o en un único despachador de `data-action` con una
  tabla acción → perfiles?
- **Esfuerzo (estimación):** 0,5 día con la prueba.

## P-002 · Las acciones no verifican perfil ni dueño del registro (Crítica*)
- **Causa raíz (líneas leídas):** el despachador de `data-action` llama a `Actions[nombre]` sin revisar el perfil; el control
  está sólo en el menú (`NAV.roles`, js/app.js:114, 133-134). Ejemplos: `res-approve`/`res-reject` (js/actions.js:387-399),
  `res-cancel` (401-408), `res-edit` (386), `flight-del` (567-587), `tx-new` (944-958), `export-statement` (1010-1013),
  `reset-demo`/`reset-empty` (1037-1046). Sólo `fuel-new` y `oil-new` miran `App.isMec` (775, 847).
- **Solución propuesta:** tabla única `PERMISOS = { 'res-approve': ['admin'], ... }` consultada por el despachador antes de
  invocar; además, en las acciones sobre un registro propio (`res-edit`, `res-cancel`, `export-statement`) comprobar
  `r.pilotId === App.me.id || App.isAdmin`.
- **Alternativas descartadas:** guardas sueltas en cada acción sin tabla (se olvidan en las nuevas); confiar en ocultar
  botones (es lo que hay hoy).
- **Pasos:** prueba por acción y perfil (matriz) → verla roja → tabla de permisos + chequeo de dueño → verde → regenerar la
  matriz de permisos de este paquete desde esa tabla.
- **Prueba que debe verse en rojo:** con «mrojas»: `res-cancel` de una reserva ajena, `flight-del` de un vuelo ajeno,
  `res-approve` de la propia, `tx-new` abono, `reset-empty`; con «taller»: `res-new`, `fuel-buy`. Hoy todas se aceptan
  (sondas 39-45 y extra). Comando: `node pruebas/correr.mjs P-002`.
- **Criterio de aceptación:** cada acción fuera de la tabla no cambia `localStorage` y no abre formulario; las del perfil
  correcto siguen funcionando (repetir las sondas que hoy funcionan bien: choques de reservas, cuotas sin duplicar).
- **Riesgos:** dejar fuera una acción legítima de un perfil (p. ej. Mantenimiento cerrando novedades).
- **Dependencias:** ninguna; habilita P-001 y P-011.
- **Quién decide (pregunta abierta):** ¿Mantenimiento puede crear reservas (p. ej. para bloquear una aeronave por taller)?
  Hoy no tiene pantalla, pero la acción lo permite.
- **Esfuerzo (estimación):** 1-2 días con la matriz de pruebas.

## P-003 · Datos de todos los socios legibles en el navegador (Alta*)
- **Causa raíz (líneas leídas):** todo `DB.s` (usuarios con contacto, licencias, saldos, hashes) se guarda en
  `localStorage` con la clave `cac_flota_v2` (js/store.js:5, 18-20); las contraseñas son SHA-256 sin sal (js/actions.js:915)
  y el respaldo descarga todo (1017).
- **Solución propuesta:** no tiene arreglo completo en una app sin servidor. Corto plazo: no sembrar datos reales en equipos
  compartidos y advertirlo en el LEEME; hash con sal por usuario y PBKDF2 (Web Crypto) para que el hash no sea reutilizable.
  Mediano plazo: servidor con autenticación y autorización, que entregue a cada perfil sólo sus datos.
- **Alternativas descartadas:** cifrar `localStorage` con una clave en el propio código (la clave queda a la vista).
- **Pasos:** decidir arquitectura → si sigue local: sal + PBKDF2 con migración al ingresar → documentar.
- **Prueba que debe verse en rojo:** con «mrojas», leer `JSON.parse(localStorage.cac_flota_v2).users` y comprobar que
  contiene correos y hashes ajenos; comprobar que el hash del admin es `sha256("admin123")`. Hoy se cumple (sonda 51).
  Comando: `node pruebas/correr.mjs P-003`.
- **Criterio de aceptación (versión local):** el hash ya no coincide con SHA-256 simple. (Versión servidor): el piloto no
  recibe datos de otros socios.
- **Riesgos:** migrar los hashes sin dejar a nadie fuera.
- **Dependencias:** decisión de arquitectura (servidor sí/no).
- **Quién decide (pregunta abierta):** responsable del club: ¿se conecta una base compartida (propuesta del LEEME)? Si sí,
  P-001, P-002 y este se resuelven en el servidor y no en el navegador.
- **Esfuerzo (estimación):** 1 día (versión local); la versión servidor no la estimo.

## P-004 · El club puede quedar sin administrador activo (Alta)
- **Causa raíz (líneas leídas):** la regla «Debe existir al menos un administrador activo» sólo se evalúa si cambia el
  perfil (js/actions.js:912), no al desmarcar «Usuario activo»; `restore` sólo valida `version`, `aircraft` y `users`
  (js/actions.js:1026).
- **Solución propuesta:** en `onSubmit`, calcular cuántos administradores activos quedarían tras el cambio (perfil o
  activo) y rechazar si es 0; en `restore`, rechazar respaldos sin administradores activos.
- **Alternativas descartadas:** impedir que un administrador se desactive a sí mismo pero no a otros (sigue quedando en 0).
- **Pasos:** prueba → roja → ajuste de la condición de 912 y de 1026 → verde.
- **Prueba que debe verse en rojo:** con «admin» único, desmarcar «Usuario activo» en su ficha y guardar; hoy se acepta y
  luego el ingreso responde «Usuario inactivo. Contacte al administrador.» (sonda 1). Comando: `node pruebas/correr.mjs P-004`.
- **Criterio de aceptación:** se rechaza con «Debe existir al menos un administrador activo»; con dos administradores se
  puede desactivar uno.
- **Riesgos:** bajo.
- **Dependencias:** ninguna.
- **Quién decide (pregunta abierta):** ¿cómo se recupera hoy un club que ya quedó sin administrador? (sólo restaurando un
  respaldo o borrando los datos del sitio).
- **Esfuerzo (estimación):** 2 horas.

## P-005 · Montos y cantidades negativos o cero aceptados (Alta)
- **Causa raíz (líneas leídas):** el formulario modal se crea con `novalidate` (js/app.js:233), así que `min` y `required`
  del HTML no actúan; p. ej. el monto del pago declara `min: 1` (js/actions.js:950) y no se valida en `onSubmit` (953-956).
- **Solución propuesta:** que `App.formModal` valide en JS `min`, `max` y `req` de cada campo antes de llamar a `onSubmit`
  (un solo lugar), y declarar `min` donde falte (litros, tarifa, aceite).
- **Alternativas descartadas:** quitar `novalidate` (los mensajes del navegador no siguen el estilo de la app y no cubren
  `Actions.*` desde la consola); validar acción por acción (se repite en 6 lugares).
- **Pasos:** prueba → roja → validación genérica en `formModal` → revisar `min` de cada campo numérico → verde.
- **Prueba que debe verse en rojo:** pago -5000, compra AVGAS -100 L, carga -50 L, aceite -1 qt; hoy todos «aceptado» y el
  estanque cambia (sonda 48). Comando: `node pruebas/correr.mjs P-005`.
- **Criterio de aceptación:** los cuatro rechazados con mensaje y `localStorage` sin cambios; los valores positivos siguen.
- **Riesgos:** algún campo hoy opcional con 0 legítimo (p. ej. combustible remanente) quedaría bloqueado si se pone `min: 1`.
- **Dependencias:** ninguna; P-006 usa el mismo lugar.
- **Quién decide (pregunta abierta):** ¿se permiten ajustes negativos (correcciones contables) por otra vía, p. ej. «Cargo»?
- **Esfuerzo (estimación):** 0,5 día.

## P-006 · Valores fuera de las listas aceptados (Media)
- **Causa raíz (líneas leídas):** `formModal` (js/app.js:233) no compara el valor recibido de un `select` con sus opciones.
- **Solución propuesta:** en la misma validación de P-005, rechazar valores de `select` que no estén en `f.o`.
- **Alternativas descartadas:** validar cada enumeración en su acción.
- **Pasos / prueba en rojo:** con «admin», guardar un usuario con `rol=superusuario` y una novedad con severidad
  `catastrofica`; hoy se guardan (sonda 46). Comando: `node pruebas/correr.mjs P-006`.
- **Criterio de aceptación:** ambos rechazados; los valores de la lista siguen.
- **Riesgos:** selects cuyas opciones se calculan al abrir (aeronaves) deben validarse contra la lista de ese momento.
- **Dependencias:** P-005.
- **Quién decide (pregunta abierta):** ninguna.
- **Esfuerzo (estimación):** 2 horas.

## P-007 · Horómetro y tacómetro retrocedibles al editar una aeronave (Media)
- **Causa raíz (líneas leídas):** `onSubmit` de la aeronave (js/actions.js:621-628) hace `Object.assign(ac, d)` sin comparar
  los contadores con los vigentes.
- **Solución propuesta:** si `hobbs` o `tach` bajan, exigir confirmación explícita con motivo y registrarlo en la actividad.
- **Alternativas descartadas:** bloquear del todo la baja (impide corregir un error de tipeo).
- **Prueba que debe verse en rojo:** editar CC-CVA con horómetro 0; hoy queda 0 sin aviso (sonda 32). Comando:
  `node pruebas/correr.mjs P-007`.
- **Criterio de aceptación:** sin confirmación no se guarda; con confirmación queda entrada en el registro de actividad.
- **Riesgos / dependencias:** ninguna.
- **Quién decide (pregunta abierta):** encargado de mantenimiento: ¿quién puede corregir contadores?
- **Esfuerzo (estimación):** 2 horas.

## P-008 · Configuración rechazada deja cambiada la capacidad del estanque (Media)
- **Causa raíz (línea leída):** js/views.js:793 asigna `DB.s.fuelStock.capacidad` antes de la validación de 794.
- **Solución propuesta:** mover la asignación después de la validación.
- **Alternativas descartadas:** recargar la configuración al fallar (más código, mismo efecto).
- **Prueba que debe verse en rojo:** término < inicio con capacidad 99999, luego publicar un aviso; hoy `localStorage`
  queda con 99999 (sonda 29). Comando: `node pruebas/correr.mjs P-008`.
- **Criterio de aceptación:** la capacidad sigue en 5000.
- **Riesgos / dependencias / quién decide:** ninguno.
- **Esfuerzo (estimación):** 30 minutos.

## P-009 · RUT sin validación (Media)
- **Causa raíz (líneas leídas):** el campo RUT es texto libre en `openUser` (js/actions.js:889) y `me-edit` (924).
- **Solución propuesta:** función `U.rutValido` (módulo 11) aplicada en ambos `onSubmit`, guardando el RUT normalizado.
- **Alternativas descartadas:** sólo máscara visual.
- **Prueba que debe verse en rojo:** RUT `12345678-0` y `abc`; hoy se aceptan (sondas 34-36). Comando: `node pruebas/correr.mjs P-009`.
- **Criterio de aceptación:** rechazados; `12.345.678-5` aceptado.
- **Riesgos:** RUT ya guardados con formato distinto.
- **Quién decide (pregunta abierta):** ¿el RUT es obligatorio?
- **Esfuerzo (estimación):** 2 horas.

## P-010 · Aprobar y registrar vuelo no revalidan RN-02 ni RN-03 (Media)
- **Causa raíz (líneas leídas):** `res-approve` sólo llama a `DB.overlaps` (js/actions.js:389-390); `saveFlight` ofrece
  `App.acOptions()` (427) y valida sólo contadores (498-512, según el agente de rol; no lo verifiqué).
- **Solución propuesta:** en `res-approve`, llamar a `DB.aircraftStatus` (js/store.js:124) y `DB.pilotStatus` (js/store.js:152) y avisar o impedir; en `saveFlight`,
  advertir si la aeronave no está disponible o el piloto no está habilitado.
- **Alternativas descartadas:** bloquear el registro del vuelo (el vuelo ya ocurrió; registrarlo es necesario).
- **Prueba que debe verse en rojo:** reserva pendiente de un piloto con médico vencido; el admin la aprueba y hoy queda
  «confirmada». Comando: `node pruebas/correr.mjs P-010`.
- **Criterio de aceptación:** la aprobación muestra el motivo y no confirma (o pide confirmación, según se decida).
- **Riesgos:** frenar operaciones legítimas.
- **Quién decide (pregunta abierta):** jefe de operaciones: ¿impedir o sólo advertir?
- **Esfuerzo (estimación):** 0,5 día.

## P-011 · flight-del no comprueba que sea el último vuelo (Media)
- **Causa raíz (líneas leídas):** la vista sólo muestra «Anular» si `last` (js/views.js:233, 239); `flight-del`
  (js/actions.js:567-587) no repite la comprobación y revierte contadores a `f.prev`.
- **Solución propuesta:** en `flight-del`, rechazar si existe un vuelo posterior de la misma aeronave.
- **Prueba que debe verse en rojo:** `Actions['flight-del']({id: <penúltimo vuelo de CC-CVA>})`; hoy anula y deja el horómetro
  en un valor antiguo. Comando: `node pruebas/correr.mjs P-011`.
- **Criterio de aceptación:** rechazado sin cambios; el último sigue anulable.
- **Dependencias:** P-002 (perfil). **Quién decide:** ninguna. **Esfuerzo (estimación):** 1 hora.

## P-012 · Carga del Administrador se cobra al propio administrador (Media)
- **Causa raíz (líneas, leídas por un agente; no las verifiqué):** js/actions.js:799-802 asienta el cargo en `App.me`.
- **Solución propuesta:** pedir el piloto en el formulario de carga cuando lo registra el Administrador.
- **Prueba que debe verse en rojo:** con «admin», carga del estanque a una aeronave de tarifa seca; hoy aparece un cargo en la
  cuenta de Andrés Valenzuela. Comando: `node pruebas/correr.mjs P-012`.
- **Criterio de aceptación:** el cargo queda en el piloto elegido.
- **Quién decide (pregunta abierta):** tesorería: ¿a quién se cobra una carga sin vuelo asociado?
- **Esfuerzo (estimación):** 2 horas.

## P-013 · Credenciales de demostración visibles (Media)
- **Causa raíz (líneas leídas por un agente):** index.html:33-35, filas `data-demo-user` con las claves.
- **Solución propuesta:** mostrar la tabla sólo mientras los datos sean los de demostración, u ocultarla con una opción
  de configuración; obligar a cambiar las claves de demostración al «Comenzar con el club vacío».
- **Prueba que debe verse en rojo:** tras «Comenzar con el club vacío», la pantalla de ingreso sigue mostrando «admin /
  admin123». Comando: `node pruebas/correr.mjs P-013`.
- **Criterio de aceptación:** no se muestran fuera del modo demostración.
- **Restricción:** requiere tocar `index.html`. **Quién decide:** responsable del proyecto. **Esfuerzo (estimación):** 1 hora.

## P-014 · Sesión de un usuario desactivado sigue operando (Baja)
- **Causa raíz (líneas leídas):** `App.render` relee el usuario (js/app.js:128) pero no revisa `activo`; sólo el ingreso lo
  hace (js/app.js:80).
- **Solución propuesta:** en `render`, si `!this.me.activo`, cerrar la sesión.
- **Prueba que debe verse en rojo:** en dos pestañas, el admin desactiva a «mrojas»; la pestaña de «mrojas» sigue navegando.
  Comando: `node pruebas/correr.mjs P-014`.
- **Criterio de aceptación:** al navegar vuelve al ingreso. **Esfuerzo (estimación):** 30 minutos.

## P-015 · Mensajes y rutas inconsistentes (Baja)
- **Causa raíz (líneas leídas):** el aviso lee `r.estado` (js/actions.js:357) y en la edición el borrador `r` no trae estado
  (267) porque el cambio va a `existing.estado` (347-348); `#/statement/<id>` no está en NAV y no se redirige (js/app.js:133-135).
- **Solución propuesta:** usar `(existing || r).estado` en el aviso; agregar `statement` a la redirección por perfil.
- **Prueba que debe verse en rojo:** el piloto modifica una reserva con aprobación exigida; hoy el aviso dice «Reserva
  confirmada» (sonda 40). Comando: `node pruebas/correr.mjs P-015`.
- **Criterio de aceptación:** dice «Reserva enviada: queda pendiente de aprobación»; `#/statement/<id>` lleva al Panel para el piloto.
- **Esfuerzo (estimación):** 1 hora.

## P-016 · Duplicados laxos (Baja)
- **Causa raíz (líneas leídas):** la matrícula se compara tras `toUpperCase()` exacto (js/actions.js:622-623).
- **Solución propuesta:** comparar sin espacios ni guiones; advertir al registrar un «Cargo» con el concepto de la cuota del mes.
- **Prueba que debe verse en rojo:** crear «CC CVA»; hoy se acepta (sonda 21). Comando: `node pruebas/correr.mjs P-016`.
- **Criterio de aceptación:** rechazada con «Ya existe una aeronave con esa matrícula». **Esfuerzo (estimación):** 1 hora.

## P-017 · Eliminaciones sin registro de actividad (Baja)
- **Causa raíz (líneas leídas por un agente):** js/actions.js:653-657, 674, 904, 986 no llaman a `DB.log`.
- **Solución propuesta:** agregar `DB.log` en cada eliminación.
- **Prueba que debe verse en rojo:** eliminar un aviso y comprobar que `audit` no crece. Comando: `node pruebas/correr.mjs P-017`.
- **Criterio de aceptación:** una entrada por eliminación. **Esfuerzo (estimación):** 1 hora.

## P-018 · Detalles de interfaz por perfil (Baja)
- **Causa raíz (líneas leídas por agentes):** CSV de bitácora sin filtros (js/actions.js:989); alertas de pilotos para
  Mantenimiento (js/store.js:179-189); costos visibles a Mantenimiento (js/views.js:279-281; js/actions.js:999); filtro
  «Pendientes de aprobación» para el piloto (js/views.js:120). Incluye acciones sin botón (fuel-adjust, export-res,
  export-flights-all; js/actions.js:809, 990, 1006).
- **Solución propuesta:** filtrar alertas y columnas por perfil; exportar con los filtros activos; decidir si las tres
  acciones huérfanas se publican con botón o se eliminan.
- **Prueba que debe verse en rojo:** con «taller», el Panel muestra alertas con enlace a `#/pilotos`. Comando:
  `node pruebas/correr.mjs P-018`.
- **Criterio de aceptación:** ninguna alerta enlaza a una ruta que el perfil no puede abrir.
- **Quién decide (pregunta abierta):** ¿Mantenimiento debe ver tarifas y costos? **Esfuerzo (estimación):** 0,5 día.

## P-019 · La bitácora corta la columna de acciones a 1366 px (Baja)
- **Causa raíz:** el ancho de la tabla supera el contenedor (observado en `_imagenes/03-adm-bitacora.png`); no busqué la
  regla CSS exacta: no lo comprobé en `css/`.
- **Solución propuesta:** fijar la columna de acciones a la derecha o reducir columnas en anchos menores.
- **Prueba que debe verse en rojo:** captura a 1366×900 y medir con CDP que el botón «Anular» no cabe en el contenedor visible.
  Comando: `node pruebas/correr.mjs P-019`.
- **Criterio de aceptación:** botón entero visible sin desplazar. **Esfuerzo (estimación):** 1 hora.

---

## Hoja de ruta
- **Inmediato:** arnés de pruebas; P-002 y P-001 (juntos); P-004; P-008.
- **Corto plazo:** P-005, P-006, P-007, P-009, P-011, P-014, P-015.
- **Mediano plazo:** P-003 (depende de la decisión de servidor), P-010, P-012, P-013, P-016, P-017, P-018, P-019.

## Resumen

| Id | Gravedad | Depende de | Plazo | Esfuerzo (estimación) |
|---|---|---|---|---|
| P-001 | Crítica* | P-002 | Inmediato | 0,5 día |
| P-002 | Crítica* | — | Inmediato | 1-2 días |
| P-003 | Alta* | decisión de servidor | Mediano | 1 día (local) |
| P-004 | Alta | — | Inmediato | 2 h |
| P-005 | Alta | — | Corto | 0,5 día |
| P-006 | Media | P-005 | Corto | 2 h |
| P-007 | Media | — | Corto | 2 h |
| P-008 | Media | — | Inmediato | 30 min |
| P-009 | Media | — | Corto | 2 h |
| P-010 | Media | — | Mediano | 0,5 día |
| P-011 | Media | P-002 | Corto | 1 h |
| P-012 | Media | — | Mediano | 2 h |
| P-013 | Media | — | Mediano | 1 h |
| P-014 | Baja | — | Corto | 30 min |
| P-015 | Baja | — | Corto | 1 h |
| P-016 | Baja | — | Mediano | 1 h |
| P-017 | Baja | — | Mediano | 1 h |
| P-018 | Baja | — | Mediano | 0,5 día |
| P-019 | Baja | — | Mediano | 1 h |
