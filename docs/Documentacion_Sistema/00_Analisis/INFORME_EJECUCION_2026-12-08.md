# Informe de ejecución · Documentación del sistema v1 · 8 de diciembre de 2026

Paquete: `docs/Documentacion_Sistema/`, generado desde Python (`scripts/generar_documentacion.py`, `scripts/exportar_pdf.py`,
`scripts/docgen/`). Es la versión 1: no hay versión anterior con la cual comparar.

## 1. Cifras (calculadas por script, no a mano)
Calculadas con `scripts/docgen` (módulos de rol cargados, `C.hallazgos`, PyMuPDF sobre `_pdf/`) el 2026-12-08:

| Rol | Funcionalidades | Casos de uso | Fichas QA | Reglas propias |
|---|---|---|---|---|
| Administrador | 33 | 46 | 46 | RN-20, RN-21, RN-22, RN-23, RN-24, RN-25, RN-26, RN-27 |
| Mantenimiento | 16 | 18 | 18 | RN-30, RN-31, RN-32 |
| Piloto | 11 | 14 | 14 | RN-40, RN-41, RN-42, RN-43, RN-44 |
| **Total** | **60** | **78** | **78** | 31 reglas en total (15 comunes) |

- Roles: 3. Pruebas negativas (NEG): 76. Pruebas de almacenamiento: 8.
- Hallazgos: 31 (Crítica: 3, Alta: 4, Media: 12, Baja: 12); por estado: observado 17, verificado en el código 6, leído por un agente 8. Descartados: 2.
- Capturas en `_imagenes/`: 49 (no existe 28-adm-panel-oscuro.png: la app no tiene tema oscuro).
- Páginas por PDF: Analisis_Sistema 17; Casos_de_Uso_Administrador 36; Casos_de_Uso_Mantenimiento 15; Casos_de_Uso_Piloto 12; Checklist_QA 37; Manual_Rol_Administrador 53; Manual_Rol_Mantenimiento 22; Manual_Rol_Piloto 18 (total 210).
- Cobertura calculada: 60 de 60 funcionalidades (100 %) con al menos un caso cuyo flujo nombra su pantalla o rótulo.
- Sondas: 54 en `salida.txt` + 5 en `resultados_extra.json` (admin 17, taller 15, mrojas 22 en `salida.txt`).

## 2. Decisiones de rol y de funcionalidades
- Roles con las etiquetas de la app (ROLE_LABEL): Administrador (`admin`), Mantenimiento (`mecanico`), Piloto (`piloto`). No se encontró otro rol en el código. En el formulario de usuarios el piloto aparece como «Piloto socio» (js/actions.js:885).
- Se agregó la funcionalidad del Administrador **«Comenzar con el club vacío»** (botón real «Comenzar con el club vacío (conserva usuarios y aeronaves)», js/views.js:785; acción `reset-empty`, js/actions.js:1040-1046) con su caso CU-ADM-46. Antes figuraba sólo como alternativa de «Reiniciar con datos de demostración».
- Discutidas por los agentes y resueltas como **hallazgo «permiso sin pantalla»**, no como funcionalidad: aceite del Piloto (oil-new lo admite, sin botón), acciones de Mantenimiento sobre reservas, vuelos y compra de AVGAS, y `fuel-adjust`, `export-res`, `export-flights-all` (sin botón para nadie).
- Nombres que no calzan con el rótulo de la app (anotados en el análisis, sección 2.1, sin renombrar): «Registrar una compra de combustible» = «🚚 Compra de AVGAS» (js/views.js:506); Mantenimiento «Consultar los reportes» = resumen técnico por aeronave (js/views.js:649, 678) y «Descargar los reportes en PDF» = «📄 Descargar PDF» de la ficha (js/views.js:685); Piloto «Registrar una carga de combustible» sólo desde «⛽ Carga de combustible» del Panel (js/views.js:32); menú del piloto «Mi cuenta» (js/app.js:17).
- Reglas: RN-33 y RN-34 de Mantenimiento eran las mismas que RN-23 y RN-24 (js/actions.js:682 y 719, abiertas); se fusionaron en el id más bajo y se reapuntaron 6 citas.
- Hallazgos: 23 textos crudos de la base y los roles se fusionaron en un registro único (`HALLAZGOS_REGISTRO` en `scripts/docgen/comun.py`) con severidad, estado y nota de alcance local; la validación falla si un texto crudo no calza con exactamente un registro.

## 3. Sondas × rol (resultado observado en Chrome headless)
Fuente: `scratchpad/doc/sondas/salida.txt` y `resultados_extra.json` (archivos de la sesión, fuera del repositorio).

| Grupo | Administrador (admin) | Mantenimiento (taller) | Piloto (mrojas) |
|---|---|---|---|
| S1 usuarios y perfil | Se desactiva siendo único admin: aceptado, luego «Usuario inactivo…» (1, 5). Cambiar su rol por el hidden: rechazado con un admin (2), aceptado con dos (3) | Sin pantalla de usuarios (6). Por consola se vuelve admin (8, 9) y desactiva al único admin (10) | Igual que Mantenimiento: se vuelve admin (13, 14) y desactiva al admin (15) |
| S2 duplicados | Choques de reservas rechazados (16); cuotas no se duplican (19) pero sí como cargo manual (20); «CC CVA»/«CCCVA» aceptadas (21); usuario repetido rechazado (22) | Crea usuario admin por consola (23); matrícula repetida rechazada, aeronave nueva aceptada (26) | Choques rechazados sin revelar al otro socio (17, 18); crea usuario admin (24) |
| S3 fechas y contadores | Fin ≤ inicio rechazado (27); configuración rechazada persiste capacidad 99999 (29); contadores del vuelo validados (30); horómetro de aeronave a 0 aceptado (32) | Tacómetro del trabajo mayor al registrado: rechazado (33 y extra) | Fin ≤ inicio y contadores del vuelo rechazados (28, 31) |
| S4 RUT | DV malo y «abc» aceptados (34) | Aceptados (35) | Aceptados (36) |
| S5 rutas y datos ajenos | — | Rutas no permitidas → Panel (44); cancela reserva ajena, crea reserva y pago por consola (45); compra AVGAS -100 L y abre formulario de vuelo (extra) | Rutas → Panel salvo #/statement «undefined» (37); no ve el dueño de reservas ajenas (38); cancela, modifica, anula y autoaprueba (39-42); pago a sí mismo -92.000 → 908.000 y reset-demo (43); reset-empty 178 → 0 vuelos (extra) |
| S6 listas y montos | Perfil «superusuario», severidad y tarifa fuera de lista aceptados (46); montos negativos y 0 aceptados (48) | Severidad fuera de lista aceptada; sin botón de compra (50) | Duración 9 h rechazada; severidad fuera de lista aceptada (47); carga y aceite negativos aceptados (49) |
| S7 privacidad | — | Lee 224 movimientos y saldos de socios (52); la bitácora en pantalla no muestra pilotos ni montos (54) | Lee datos y saldos de 6 usuarios y hash SHA-256 sin sal del admin (51); la bitácora en pantalla no muestra pilotos ajenos (53) |

Mutación del arnés de sondas (extra): un caso que debe rechazarse (usuario repetido) se leyó como «rechazado» con el mismo método.

## 4. Qué se verificó y cómo
- `python scripts/generar_documentacion.py`: 0 errores, 0 avisos. `python -m docgen.validar` (desde `scripts/`): «validación ok».
- La validación se vio fallar dos veces: (a) clave de CAPTURAS cambiada a «Consultar los aviso» en piloto.py → «CAPTURAS tiene «Consultar los aviso», que no es funcionalidad del módulo», salida 1; (b) P-019 renombrado a P-099 en PLAN_MEJORA.md → «PLAN_MEJORA cita P-099…» y «P-019 está abierto… sin plan», salida 1. Ambos restaurados y en verde.
- `python scripts/exportar_pdf.py`: Word 2007 por COM actualizó índices y guardó los DOCX; no exportó PDF («la característica no está instalada»); LibreOffice convirtió. README «verificado».
- En los 8 PDF (PyMuPDF): 0 «CAPTURA FALTANTE», 0 «Actualizar campo», 0 palabras con dos tildes (el detector se probó con «pérdída» y la marcó).
- Páginas rasterizadas y miradas: matriz de permisos (Analisis p. 3), tabla de hallazgos (p. 11), sección de hallazgos de capturas y descartados (p. 14), ficha CU-ADM-46 (Casos Administrador p. 36), fichas QA-CU-PIL-02 a 04 (Checklist p. 29), manual con captura 03b (Manual Administrador p. 15), índice con números de página (Manual Administrador p. 1).
- Capturas abiertas y contrastadas con su pie: 03-adm-bitacora (bitácora; «Anu…» cortado: H-31), 12-adm-perfil («Mi perfil», licencia vence 12-01-2028), 13-adm-configuracion (botones de respaldo, reinicio y «Comenzar con el club vacío»).
- Hallazgo del perfil del Administrador sin aviso de licencia: **es dato, no lógica**. La captura dice «Vence 12-01-2028» (no 2026); la semilla da licVence = hoy + 400 días (js/store.js:284); `pilotStatus` avisa sólo si faltan ≤ avisoDias o ya venció (js/store.js:156-163); la vista lo muestra a todo perfil que vuela (js/views.js:729, 734, 736). Descartado.

## 5. Defectos de la app (detalle en `05_Problema_PlanMejora/PROBLEMAS.md`)
(*) Gravedad que depende de que no haya servidor: hoy el daño queda en la copia local de quien lo hace; se vuelve real al conectar una base compartida.

**Observados (sonda ejecutada):**
1. Crítica* · Escalada a Administrador de Piloto y Mantenimiento (openUser y me-edit sin control, js/actions.js:878-925; js/app.js:202).
2. Crítica* · Acciones sin control de perfil ni dueño: cancelar, modificar, anular, autoaprobar (js/actions.js:386-408, 567-587).
3. Crítica* · El Piloto borra la base con reset-demo / reset-empty (js/actions.js:1037-1046).
4. Alta* · Pagos a cualquier cuenta desde Piloto o Mantenimiento (js/actions.js:944-958).
5. Alta · Club sin administrador activo (js/actions.js:912).
6. Alta · Montos y cantidades negativos o cero (js/app.js:233 `novalidate`).
7. Alta* · Datos personales, saldos y hashes sin sal legibles por cualquier perfil (js/store.js:5, 18-20).
8. Media · Valores fuera de lista; contadores de aeronave a 0; configuración rechazada que persiste; RUT sin validar; Mantenimiento con reservas y compras por consola.
9. Baja · Duplicados laxos; «Reserva confirmada» al quedar pendiente; #/statement «undefined»; aceite del piloto por consola; bitácora cortada a 1366 px.

**Verificados en el código (líneas abiertas, sin ejecutar):** aprobar sin revalidar RN-02/RN-03 (Media); flight-del sin comprobar el último vuelo (Media); restaurar respaldo sin administradores (Media); export-statement con id ajeno (Media*); sesión desactivada sigue operando (Baja); acciones sin botón fuel-adjust, export-res, export-flights-all (Baja).

**Leídos por un agente (sin ejecutar ni revisar):** registrar vuelo sin revalidar habilitación (Media); carga del admin cobrada al admin (Media); credenciales demo visibles (Media); eliminaciones sin auditoría, CSV sin filtros, alertas a rutas no permitidas, costos visibles a Mantenimiento, filtro de pendientes para el piloto (Baja).

Funciona bien (observado): choques de reservas; fin ≤ inicio; usuario repetido con mayúsculas; cuotas sin duplicar; tacómetro del trabajo; redirección de rutas del menú; privacidad de la bitácora en pantalla.

## 6. Lo que no se comprobó
- Ninguna ficha de QA se ejecutó: todas quedan NOT TESTED. Los casos de uso dicen «no lo comprobé ejecutando» salvo lo que cubren las sondas.
- Los 8 hallazgos «leídos por un agente» no los ejecuté ni abrí sus líneas.
- El XLSX `04_Trazabilidad/Trazabilidad.xlsx` se generó, pero no lo abrí para mirarlo.
- Sólo miré 7 páginas de 210 y 3 de 49 capturas; el resto no lo comprobé visualmente.
- La causa CSS del corte de la bitácora (P-019): no la busqué en `css/`.
- Las rutas de Mantenimiento a avisos y perfil no tienen captura propia (se dice en el manual).
- Los esfuerzos del plan son estimaciones; el arnés de pruebas propuesto (`pruebas/correr.mjs`) no existe.

## 7. Defectos del propio trabajo y del generador
- Word 2007 no exporta PDF (falta el complemento); se depende de LibreOffice para convertir, después de que Word actualiza índices. Sin Word, el índice quedaría con el marcador.
- La matriz de permisos (Analisis, sección 3) es genérica: para lo que un rol no ve dice «No en la interfaz; sin control de rol en el código salvo lo indicado en Endpoints [POR VALIDAR por acción]» en vez de calcularse acción por acción.
- La ficha de caso repite «Objetivo» y «Descripción» cuando el módulo no da descripción propia (visto en CU-ADM-46).
- La gravedad de los hallazgos la asignó el integrador con el criterio del análisis; no la validó un responsable del club.
- Las capturas de Mantenimiento reutilizan formularios capturados con sesión de Administrador (05b-05e); el formulario es el mismo código, pero la imagen no es del perfil Mantenimiento.
- Mientras se editaba, dos scripts dejaron caracteres de retroceso (`\b` interpretado) en `validar.py`; se detectó porque la validación del plan falló en todo y se corrigió.

## 8. Archivos creados o modificados
- Modificados: `scripts/docgen/comun.py` (registro consolidado de hallazgos, descartados, expresión que admite corchetes), `scripts/docgen/analisis.py` (hallazgos con gravedad y estado, sección de capturas, descartados, tabla de nombres), `scripts/docgen/validar.py` (hallazgos crudos ↔ registro; PROBLEMAS ↔ PLAN), `scripts/docgen/docs_readme.py` (fichas QA, capturas, «verificado»), `scripts/docgen/docs_xlsx.py`, `scripts/exportar_pdf.py`, `scripts/docgen/roles/administrador.py`, `mantenimiento.py`, `piloto.py`.
- Generados: `README.md`, `00_Analisis/Analisis_Sistema.docx`, `01_Manuales/*.docx`, `02_Casos_de_Uso/*.docx`, `03_QA/Checklist_QA.docx`, `04_Trazabilidad/Trazabilidad.xlsx`, `_pdf/*.pdf`.
- Escritos a mano: este informe, `05_Problema_PlanMejora/PROBLEMAS.md`, `05_Problema_PlanMejora/PLAN_MEJORA.md`.
- No se tocó código de la app (`index.html`, `js/`, `css/`), ni `docs/preguntas_usuario.xlsx`, `documentacion/` o `LEEME.txt`. No se rehicieron capturas. Sin commit ni push.
