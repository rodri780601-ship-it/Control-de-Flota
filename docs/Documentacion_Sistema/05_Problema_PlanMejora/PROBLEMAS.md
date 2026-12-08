# Problemas de «Club Aéreo · Gestión de Flota» (v1, 8 de diciembre de 2026)

Fuente: hallazgos H-01 a H-31 de `00_Analisis/Analisis_Sistema.docx` (sección 7), agrupados por causa raíz: un problema puede
reunir varios hallazgos. El plan de cada problema abierto está en `PLAN_MEJORA.md`.

## Criterio de gravedad
- **Crítica**: un usuario sin permiso toma el control de la aplicación o destruye datos de otros.
- **Alta**: pérdida o corrupción de datos o de dinero, o exposición de datos personales.
- **Media**: un dato queda incorrecto o una regla de negocio no se cumple.
- **Baja**: inconsistencia visible sin daño a los datos.

(*) Gravedad que depende de que no haya servidor: la app guarda los datos en el navegador de cada equipo; mientras no haya
servidor, el daño queda en la copia local de quien lo hace. El riesgo se vuelve real al conectar una base compartida
(propuesta del LEEME). Se mantiene la gravedad porque es la que tendrá en cuanto los datos se compartan.

## Certeza
- **observado**: una sonda lo ejecutó en Chrome headless y se vio el resultado (sondas de la sesión del 2026-12-08).
- **verificado en el código**: se abrieron las líneas citadas; no se ejecutó.
- **leído**: lo dedujo un agente leyendo el código; no se ejecutó ni lo revisó el integrador.

## Abiertos

| Id | Título | Gravedad | Rol / módulo | Evidencia | Certeza | Estado |
|---|---|---|---|---|---|---|
| P-001 | Escalada de privilegios a Administrador desde la consola | Crítica* | Piloto, Mantenimiento / Usuarios, Mi perfil | H-01; js/actions.js:878-919, 914, 925; js/app.js:202 | observado | Abierto |
| P-002 | Las acciones no verifican perfil ni dueño del registro | Crítica* | Todos / js/actions.js | H-02, H-03, H-04, H-12, H-19, H-24, H-25; js/actions.js:386-408, 567-587, 944-958, 1010-1013, 1037-1046; js/app.js:133-134 | observado | Abierto |
| P-003 | Datos personales, saldos y hashes de todos los socios legibles en el navegador | Alta* | Todos / almacenamiento | H-07; js/store.js:5, 18-20; js/actions.js:915, 1017 | observado | Abierto |
| P-004 | El club puede quedar sin administrador activo | Alta | Administrador / Usuarios, Respaldo | H-05, H-15; js/actions.js:912, 1026 | observado (H-05); verificado en el código (H-15) | Abierto |
| P-005 | Montos y cantidades negativos o cero aceptados | Alta | Administrador, Piloto, Mantenimiento / Cuentas, Combustible, Aceite, Aeronaves | H-06; js/app.js:233; js/actions.js:950 | observado | Abierto |
| P-006 | Valores fuera de las listas aceptados (perfil, severidad, tarifa, tipo de reserva) | Media | Todos / formularios | H-08; js/app.js:233 | observado | Abierto |
| P-007 | Horómetro y tacómetro de una aeronave retrocedibles al editarla | Media | Administrador / Aeronaves | H-09; js/actions.js:621-628 | observado | Abierto |
| P-008 | Configuración rechazada deja cambiada la capacidad del estanque | Media | Administrador / Configuración | H-10; js/views.js:793-794 | observado | Abierto |
| P-009 | RUT sin validación de formato ni dígito verificador | Media | Todos / Usuarios, Mi perfil | H-11; js/actions.js:889, 924 | observado | Abierto |
| P-010 | Aprobar una reserva y registrar un vuelo no revalidan RN-02 ni RN-03 | Media | Administrador, Piloto / Reservas, Bitácora | H-13, H-16; js/actions.js:387-394, 427, 498-512 | verificado en el código (H-13); leído (H-16) | Abierto |
| P-011 | flight-del no comprueba que sea el último vuelo de la aeronave | Media | Administrador / Bitácora | H-14; js/views.js:233, 239; js/actions.js:567-587 | verificado en el código | Abierto |
| P-012 | Carga del estanque hecha por el Administrador se cobra al propio administrador | Media | Administrador / Combustible | H-17; js/actions.js:799-802 | leído | Abierto |
| P-013 | Credenciales de demostración visibles en la pantalla de ingreso | Media | Todos / Ingreso | H-18; index.html:33-35 | leído | Abierto |
| P-014 | La sesión de un usuario desactivado sigue operando hasta recargar | Baja | Todos / Sesión | H-20; js/app.js:126-134 | verificado en el código | Abierto |
| P-015 | Mensajes y rutas inconsistentes («Reserva confirmada» al quedar pendiente; #/statement muestra «undefined») | Baja | Piloto / Reservas, Cuentas | H-22, H-23; js/actions.js:267, 347-348, 357; js/app.js:133-135 | observado | Abierto |
| P-016 | Duplicados laxos (matrícula con espacio o sin guion; cuota del mes como cargo manual) | Baja | Administrador / Aeronaves, Cuentas | H-21; js/actions.js:622-623 | observado | Abierto |
| P-017 | Eliminaciones sin registro de actividad | Baja | Administrador / Configuración | H-26; js/actions.js:653-657, 674, 904, 986 | leído | Abierto |
| P-018 | Detalles de interfaz por perfil (CSV ignora filtros, alertas a rutas no permitidas, costos visibles a Mantenimiento) | Baja | Mantenimiento, Piloto / Panel, Bitácora, Aeronaves | H-27, H-28, H-29, H-30; js/actions.js:989, 999; js/store.js:179-189; js/views.js:120, 279-281 | leído | Abierto |
| P-019 | La bitácora corta la columna de acciones a 1366 px | Baja | Administrador / Bitácora | H-31; _imagenes/03-adm-bitacora.png | observado | Abierto |

## Cerrados

| Id | Título | Cerrado el | Cómo se verificó |
|---|---|---|---|
