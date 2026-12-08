"""00_Analisis/Analisis_Sistema.docx y cálculos compartidos (permisos, cobertura)."""
import re

from . import comun as C

COLECCIONES = [  # js/store.js:243-246 (Seed.build) y uso en js/actions.js
    ["config", "Parámetros del club (tarifas, límites de reserva, avisos, bloqueo por saldo)", "Configuración"],
    ["users", "Usuarios: nombre, usuario, perfil (rol), contraseña (SHA-256), licencia, médico, habilitaciones", "Pilotos y usuarios"],
    ["aircraft", "Aeronaves: matrícula, modelo, contadores, tarifa, combustible, aceite, documentos (docs)", "Aeronaves"],
    ["maintItems", "Programa de mantenimiento por aeronave (intervalo en horas y/o meses)", "Mantenimiento"],
    ["maintRecords", "Trabajos de mantenimiento registrados", "Mantenimiento"],
    ["squawks", "Novedades (abierta/cerrada, severidad)", "Mantenimiento"],
    ["reservations", "Reservas de aeronaves", "Reservas"],
    ["flights", "Vuelos registrados (bitácora)", "Bitácora de vuelos"],
    ["fuelLogs", "Cargas de combustible", "Combustible"],
    ["fuelPurchases", "Compras de combustible para el estanque del club", "Combustible"],
    ["fuelStock", "Stock y capacidad del estanque del club", "Combustible"],
    ["oilLogs", "Registros de aceite (reposición/cambio)", "Aceite"],
    ["transactions", "Movimientos de cuenta de socios (cargos y abonos)", "Cuentas de socios / Mi cuenta"],
    ["notices", "Avisos publicados", "Avisos"],
    ["audit", "Registro de actividad", "Configuración"],
]

ESTADOS = [
    ["Reserva", "pendiente", "Piloto al crear o modificar si requiereAprobacion", "js/actions.js:348, 352"],
    ["Reserva", "confirmada", "Administrador/Mantenimiento al crear; Administrador al aprobar («✔ Aprobar»); al anular el vuelo asociado", "js/actions.js:352, 391, 582"],
    ["Reserva", "completada", "Al registrar un vuelo asociado a la reserva", "js/actions.js:544"],
    ["Reserva", "cancelada", "Quien ve la reserva y usa «Cancelar»", "js/actions.js:404"],
    ["Reserva", "rechazada", "Administrador («Rechazar»)", "js/actions.js:397"],
    ["Aeronave", "operativa / mantenimiento / fuera_servicio", "Administrador al editar la aeronave; vuelve a «operativa» al registrar un trabajo con esa opción", "js/app.js:27; js/actions.js:728"],
    ["Novedad", "abierta", "Quien reporta («⚠ Reportar novedad») o el piloto al registrar un vuelo con novedad", "js/actions.js:545, 753"],
    ["Novedad", "cerrada", "«Cerrar» la novedad o al registrar un trabajo que la incluye", "js/actions.js:727, 766"],
    ["Tarea de mantenimiento", "ok / proximo / vencido (calculado)", "No se mueve a mano: se recalcula por horas y fecha (RN-08); se reinicia al registrar un trabajo o un cambio de aceite", "js/store.js:67-89; js/actions.js:723-724, 863-866"],
]


DISCREPANCIAS = [
    ["Administrador", "Registrar una compra de combustible", "Botón «🚚 Compra de AVGAS» en Combustible", "js/views.js:506"],
    ["Mantenimiento", "Consultar los reportes", "Resumen técnico por aeronave (repMant), distinto de los reportes de gestión", "js/views.js:649, 678"],
    ["Mantenimiento", "Descargar los reportes en PDF", "«📄 Descargar PDF» de la ficha técnica de la aeronave (pdf-ac-maint)", "js/views.js:685"],
    ["Piloto", "Registrar una carga de combustible", "Sólo desde «⛽ Carga de combustible» del Panel (Combustible no está en su menú)", "js/views.js:32"],
    ["Piloto", "Consultar mi cuenta", "Menú «Mi cuenta»", "js/app.js:17"],
    ["Administrador", "Comenzar con el club vacío", "«Comenzar con el club vacío (conserva usuarios y aeronaves)»; el aviso se titula «Comenzar desde cero»", "js/views.js:785; js/actions.js:1041"],
]


def es_caso_error(c):
    if str(c.get("tipo", "")).lower() == "error":
        return True
    n = C.sin_tildes(c.get("nombre", ""))
    return bool(re.search(r"\b(error|invalid|falla|fallid|bloquead|intento|no permitid|sin permiso)", n))


def rotulos_funcionalidad(f):
    out = set()
    for t in f.get("pasos", []) or []:
        out.update(m.strip() for m in re.findall(r"«([^»]+)»", str(t)))
    return {C.sin_tildes(x) for x in out if len(x) > 2}


def cobertura(roles):
    """Filas [rol, funcionalidad, casos que la trazan, casos cuyo flujo nombra pantalla/rótulo, sólo error?, cubierta]."""
    filas = []
    for r in roles:
        for f in r["ROL"].get("funcionalidades", []):
            nom = f.get("nombre", "")
            trazan = [c for c in r["CASOS"] if len(c.get("traz", [])) > 1 and c["traz"][1] == nom]
            rot = rotulos_funcionalidad(f)
            ok = []
            for c in trazan:
                flujo = C.sin_tildes(" ".join(map(str, c.get("flujo", []))))
                pant = C.sin_tildes(c["traz"][2]) if len(c["traz"]) > 2 else ""
                if (pant and pant in flujo) or any(x in flujo for x in rot):
                    ok.append(c)
            solo_error = bool(ok) and all(es_caso_error(c) for c in ok)
            filas.append([r["meta"]["clave"], nom, ", ".join(c["id"] for c in trazan) or "—",
                          ", ".join(c["id"] for c in ok) or "—", "Sí" if solo_error else "No",
                          "Sí" if ok else "No"])
    return filas


def resumen_cobertura(roles):
    filas = cobertura(roles)
    n = len(filas)
    cub = sum(1 for f in filas if f[5] == "Sí")
    return n, cub, (round(100 * cub / n) if n else 0)


def matriz_permisos(roles):
    """Filas [funcionalidad, celda por rol]: «En la interfaz» o «Sin pantalla (sin control de rol en el código)»."""
    nombres = []
    for r in roles:
        for f in r["ROL"].get("funcionalidades", []):
            if f["nombre"] not in nombres:
                nombres.append(f["nombre"])
    filas = []
    for n in nombres:
        fila = [n]
        for r in roles:
            tiene = any(f["nombre"] == n for f in r["ROL"].get("funcionalidades", []))
            fila.append("En la interfaz" if tiene else "No en la interfaz; sin control de rol en el código salvo lo indicado en Endpoints [POR VALIDAR por acción]")
        filas.append(fila)
    return filas


def generar(roles):
    d = C.nuevo_doc("Análisis del sistema")
    hall = C.hallazgos(roles)
    reglas = C.todas_reglas(roles)

    C.titulo(d, "1. El sistema")
    C.parrafo(d, f"{C.SISTEMA} es una aplicación web estática (index.html, js/*.js, css/) sin servidor. Los datos se guardan "
                 "en el navegador (localStorage, clave «cac_flota_v2») y la sesión en sessionStorage («cac_user»). "
                 "Al abrirla por primera vez se cargan datos de demostración (js/store.js, Seed). Las «acciones» de js/actions.js "
                 "y el almacén js/store.js cumplen el papel de servidor.")
    C.parrafo(d, "Fuente de este documento: lectura del código del repositorio y los módulos de rol de scripts/docgen/roles. "
                 "Lo que no se pudo determinar leyendo el código figura como [POR VALIDAR].")

    C.titulo(d, "2. Roles")
    C.tabla(d, ["Rol (etiqueta)", "Valor interno", "Resumen", "Funcionalidades", "Casos de uso"],
            [[r["meta"]["clave"], r["meta"]["interno"], C.txt(r["ROL"].get("resumen", "")),
              len(r["ROL"].get("funcionalidades", [])), len(r["CASOS"])] for r in roles],
            anchos=[3, 2.5, 7, 2, 2])
    C.parrafo(d, "Los nombres de los roles son las etiquetas de la aplicación (ROLE_LABEL, js/app.js:24). En el formulario de usuarios "
                 "el perfil del piloto se muestra como «Piloto socio» (js/actions.js:885).")

    C.titulo(d, "2.1 Nombres de funcionalidades frente a los rótulos de la app", 2)
    C.parrafo(d, "Los nombres de las funcionalidades describen la tarea; cuando el rótulo de la app es distinto, se anota aquí "
                 "(no se renombró la lista).")
    C.tabla(d, ["Rol", "Funcionalidad", "Rótulo o lugar en la app", "Dónde"], DISCREPANCIAS, anchos=[2.6, 5, 6.5, 2.5])
    C.horizontal(d)
    C.titulo(d, "3. Matriz de permisos por acción")
    C.parrafo(d, "«En la interfaz» = el rol tiene la pantalla o el botón. Como las acciones no verifican el perfil (RN-15), "
                 "lo que no se ofrece en la interfaz igual puede invocarse desde la consola del navegador salvo excepciones "
                 "(p. ej. aceite para Mantenimiento, js/actions.js:847).")
    C.tabla(d, ["Funcionalidad"] + [r["meta"]["clave"] for r in roles], matriz_permisos(roles),
            anchos=[7] + [6] * len(roles))
    eps = [[r["meta"]["clave"]] + list(e) for r in roles for e in r["ENDPOINTS"]]
    if eps:
        C.titulo(d, "3.1 Acciones (endpoints) declaradas por rol", 2)
        C.tabla(d, ["Rol", "Acción", "Ruta / vista", "Para qué", "Quién puede (interfaz / sin control)"], eps,
                anchos=[2.6, 4, 4, 6, 7])
    C.vertical(d)

    C.titulo(d, "4. Estados")
    C.tabla(d, ["Entidad", "Estado", "Quién lo mueve", "Dónde"], ESTADOS, anchos=[2.8, 3.5, 7, 3.4])

    C.titulo(d, "5. Reglas de negocio")
    C.tabla(d, ["Id", "Nombre", "Descripción", "Dónde vive"], reglas, anchos=[1.4, 3.4, 8.2, 3.6])

    C.titulo(d, "6. Modelo de datos")
    C.parrafo(d, "Colecciones del objeto DB.s (js/store.js:243-246), guardado completo en localStorage.")
    C.tabla(d, ["Colección", "Contenido", "Pantalla principal"], COLECCIONES, anchos=[3, 9.5, 4])

    C.horizontal(d)
    C.titulo(d, "7. Hallazgos")
    C.parrafo(d, "Un defecto, un id: los hallazgos repetidos por la base y los agentes de rol se fusionaron (queda la severidad más alta). "
                 "Gravedad: Crítica = un usuario sin permiso toma el control o destruye datos de otros; Alta = pérdida o corrupción "
                 "de datos o de dinero, o exposición de datos personales; Media = dato incorrecto o regla de negocio que no se cumple; "
                 "Baja = inconsistencia visible sin daño a los datos.")
    C.parrafo(d, "Estado: «observado» = una sonda lo ejecutó en Chrome headless y se vio el resultado (n.º de sonda entre paréntesis); "
                 "«verificado en el código» = el integrador abrió las líneas citadas, sin ejecutar; «leído por un agente» = deducido "
                 "por un agente de rol leyendo el código, sin ejecutar.")
    C.parrafo(d, "(*) " + C.NOTA_LOCAL)
    C.tabla(d, ["Id", "Severidad", "Descripción", "Evidencia", "Estado", "Origen"],
            [[h["id"], h["severidad"], h["texto_doc"], h["evidencia"], h["estado"], ", ".join(h["origen"])] for h in hall if h["seccion"] == "app"],
            anchos=[1.3, 2, 9.4, 6, 3, 2.3])
    C.titulo(d, "7.1 Hallazgos encontrados al capturar las pantallas", 2)
    C.tabla(d, ["Id", "Severidad", "Descripción", "Evidencia", "Estado"],
            [[h["id"], h["severidad"], h["texto"], h["evidencia"], h["estado"]] for h in hall if h["seccion"] == "capturas"],
            anchos=[1.3, 2, 11, 6, 3.7])
    C.titulo(d, "7.2 Observaciones descartadas al integrar", 2)
    C.tabla(d, ["Observación", "Por qué se descartó"], C.HALLAZGOS_DESCARTADOS, anchos=[7, 17])

    C.titulo(d, "8. Cobertura")
    n, cub, pct = resumen_cobertura(roles)
    C.parrafo(d, f"Cobertura calculada: {cub} de {n} funcionalidades ({pct} %) tienen al menos un caso de uso que las traza "
                 "y cuyo flujo nombra la pantalla o un rótulo «…» de la funcionalidad (comparación sin tildes).")
    filas = cobertura(roles)
    C.tabla(d, ["Rol", "Funcionalidad", "Casos que la trazan", "Casos con flujo coherente", "Sólo casos de error", "Cubierta"],
            filas, anchos=[2.6, 7, 4, 4, 2.4, 2])
    err = [f"{f[0]}: {f[1]}" for f in filas if f[4] == "Sí"]
    C.titulo(d, "8.1 Funcionalidades cuyo único caso es de error", 2)
    C.vinetas(d, err or ["Ninguna."])
    C.vertical(d)

    C.titulo(d, "Control de cambios")
    C.tabla(d, ["Versión", "Fecha", "Descripción"], [[C.VERSION, C.FECHA_ISO, "Versión inicial generada desde código (scripts/generar_documentacion.py)."]],
            anchos=[2, 3, 11.6])
    return C.guardar(d, C.RAIZ_DOC / "00_Analisis" / "Analisis_Sistema.docx")
