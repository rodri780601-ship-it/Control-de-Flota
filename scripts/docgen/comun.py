"""Base común: constantes, reglas de negocio, carga tolerante de los módulos de rol, hallazgos y utilidades DOCX."""
import importlib.util
import os
import re
import sys
import unicodedata
from pathlib import Path

from docx import Document
from docx.enum.section import WD_ORIENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

REPO = Path(__file__).resolve().parents[2]
RAIZ_DOC = REPO / "docs" / "Documentacion_Sistema"
IMAGENES = RAIZ_DOC / "_imagenes"
PDF_DIR = RAIZ_DOC / "_pdf"
VERSION = "1"
FECHA = "8 de diciembre de 2026"
FECHA_ISO = "2026-12-08"
SISTEMA = "Club Aéreo · Gestión de Flota"

# Orden fijo de los roles (DECISIONES). clave = etiqueta de la app (ROLE_LABEL, js/app.js:24).
ROLES_ORDEN = [
    {"clave": "Administrador", "interno": "admin", "prefijo": "adm", "modulo": "administrador", "cu": "CU-ADM"},
    {"clave": "Mantenimiento", "interno": "mecanico", "prefijo": "man", "modulo": "mantenimiento", "cu": "CU-MAN"},
    {"clave": "Piloto", "interno": "piloto", "prefijo": "pil", "modulo": "piloto", "cu": "CU-PIL"},
]

# [id, nombre, descripción, dónde vive] — líneas verificadas contra el código el 2026-12-08.
REGLAS_COMUNES = [
    ["RN-01", "Choques de horario en reservas", "Una reserva no puede superponerse con otra de la misma aeronave o del mismo piloto; no cuentan las canceladas ni las rechazadas.", "js/store.js:171-174"],
    ["RN-02", "Disponibilidad de la aeronave", "La aeronave no está disponible si está en mantenimiento o fuera de servicio, tiene una tarea del programa vencida, un documento vencido o una novedad abierta que impide el vuelo.", "js/store.js:124-145"],
    ["RN-03", "Habilitación del piloto", "El piloto debe estar activo, con licencia y certificado médico vigentes, habilitado en la aeronave y, si el bloqueo por saldo está activo, sin deuda mayor al límite configurado.", "js/store.js:152-168"],
    ["RN-04", "Aprobación de reservas de pilotos", "Si la configuración exige aprobación (requiereAprobacion), la reserva creada o modificada por un piloto queda «pendiente»; las demás quedan «confirmada».", "js/actions.js:348-352"],
    ["RN-05", "Límites de reserva para no administradores", "No se reserva en el pasado (30 min de tolerancia), la duración máxima es maxHorasReserva (4 h por defecto) salvo travesía, y la anticipación máxima es maxDiasAnticipacion (60 días por defecto).", "js/actions.js:271-275; valores por defecto js/store.js:213-215"],
    ["RN-06", "Validación de contadores del vuelo", "Horómetro final mayor que el inicial; tacómetro final no menor que el inicial; máximo 14 h por registro; fecha no futura; para no administradores el horómetro inicial debe coincidir con el último registrado.", "js/actions.js:504-509"],
    ["RN-07", "Cálculo del cobro del vuelo", "Cobro = tarifa por hora × horas. En tarifa seca se suma el combustible cargado del estanque del club; en tarifa húmeda se reembolsa el combustible externo pagado por el piloto.", "js/actions.js:490-497"],
    ["RN-08", "Estado de las tareas de mantenimiento", "Una tarea está vencida si no le quedan horas o su fecha pasó; está próxima si le quedan avisoHoras (10 h por defecto) o avisoDias (30 días por defecto); se aplica lo que ocurra primero.", "js/store.js:67-89; valores js/store.js:218-219"],
    ["RN-09", "Avisos de vencimiento", "Documentos, licencia y certificado médico se marcan próximos a vencer dentro de avisoDias (30 días por defecto) y vencidos después de su fecha.", "js/store.js:99-103, 156-163"],
    ["RN-10", "Límites de combustible", "Una carga desde el estanque del club no puede superar el stock; una compra no puede superar la capacidad del estanque.", "js/actions.js:794, 835"],
    ["RN-11", "Límites de aceite", "La cantidad no puede superar la capacidad del motor; el piloto sólo registra reposición; un cambio puede reiniciar la tarea «Cambio de aceite y filtro»; el perfil Mantenimiento no registra aceite.", "js/actions.js:846-874"],
    ["RN-12", "Cuota social única por socio y mes", "Las cuotas del mes se cargan una sola vez por socio activo (piloto o administrador que vuela).", "js/actions.js:967-978"],
    ["RN-13", "Usuarios", "Nombre de usuario único que cumple ^[a-z0-9._-]{3,}$; contraseña de al menos 6 caracteres; debe quedar al menos un administrador activo; no se puede eliminar un usuario con vuelos o movimientos.", "js/actions.js:878-919"],
    ["RN-14", "Anulación del último vuelo", "Sólo se ofrece anular el último vuelo de cada aeronave (interfaz); al anular se revierten contadores, combustible, aceite, cargos, horas del piloto y la reserva vuelve a «confirmada».", "js/views.js:233, 239; js/actions.js:567-588"],
    ["RN-15", "Visibilidad por perfil sólo en la interfaz", "El menú y las rutas se filtran por perfil (NAV.roles); las funciones de Actions no verifican el rol, salvo excepciones puntuales.", "js/app.js:4-23, 114, 134"],
]
# RN-16..19 reservadas al agente base: no se necesitaron en v1.

# Hallazgos detectados por la base (mismo formato que los roles).
HALLAZGOS_BASE = [
    "[HALLAZGO: Las acciones (Actions.*) no verifican el perfil: desde la consola del navegador cualquier sesión puede invocar acciones de administrador | js/app.js:114, 134; js/actions.js:387-399 (res-approve/res-reject sin comprobación de rol) | leído]",
    "[HALLAZGO: «Anular» sólo se limita al último vuelo en la vista; la acción flight-del no comprueba que el vuelo sea el último de la aeronave | js/views.js:233, 239; js/actions.js:567-588 | leído]",
]
# ---------------- Registro consolidado de hallazgos (integrador, 2026-12-08) ----------------
# Un defecto = un id. Los textos crudos de la base y de los roles se fusionan aquí por subcadena («absorbe»);
# un hallazgo crudo que no calce con ningún registro hace fallar la validación.
# estado: «observado» = lo ejecutó una sonda en Chrome headless (scratchpad/doc/sondas, n.º de sonda entre paréntesis);
#         «verificado en el código» = el integrador abrió las líneas citadas (no ejecutado);
#         «leído por un agente» = deducido por un agente de rol leyendo el código (no ejecutado).
# local=True: la gravedad depende de que no haya servidor (se agrega NOTA_LOCAL).
NOTA_LOCAL = ("Alcance: la app guarda los datos en el navegador de cada equipo; mientras no haya servidor, el daño queda en la "
              "copia local de quien lo hace. El riesgo se vuelve real al conectar una base compartida (propuesta del LEEME).")
OBS = "observado"
VER = "verificado en el código"
LEI = "leído por un agente"
SEVERIDADES = ["Crítica", "Alta", "Media", "Baja"]

HALLAZGOS_REGISTRO = [
    {"sev": "Crítica", "local": True, "estado": OBS + " (sondas 8, 9, 13, 14, 23, 24)",
     "texto": "Escalada de privilegios: un Piloto o un usuario de Mantenimiento se convierte en Administrador desde la consola, "
              "abriendo su propia ficha con Actions.openUser y cambiando el input oculto del perfil, o agregando un campo «rol» "
              "al formulario «Editar mis datos» (me-edit copia cualquier campo con Object.assign). También puede crear un usuario "
              "nuevo con perfil Administrador.",
     "evidencia": "js/actions.js:878-919 (openUser sin chequeo de perfil), 914 y 925 (Object.assign); js/app.js:202 (select deshabilitado + input hidden)",
     "absorbe": []},
    {"sev": "Crítica", "local": True, "estado": OBS + " (sondas 39, 40, 41, 42, 45)",
     "texto": "Las acciones no verifican el perfil ni el dueño del registro: desde la consola un Piloto cancela o modifica reservas "
              "ajenas, anula vuelos ajenos y autoaprueba su reserva pendiente; Mantenimiento cancela reservas ajenas. El control "
              "de perfil existe sólo en la interfaz (RN-15).",
     "evidencia": "js/actions.js:386-408 (res-edit, res-approve, res-reject, res-cancel), 567-587 (flight-del); js/app.js:114, 133-134",
     "absorbe": ["Las acciones (Actions.*) no verifican el perfil", "Ninguna acción verifica el rol",
                 "res-cancel y res-edit no verifican que la reserva sea del piloto"]},
    {"sev": "Crítica", "local": True, "estado": OBS + " (sondas 43 y extra «reset-demo», «reset-empty»)",
     "texto": "Un Piloto ejecuta desde la consola «Reiniciar con datos de demostración» (reset-demo) o «Comenzar con el club vacío» "
              "(reset-empty) y borra toda la base o todos los movimientos (178 vuelos → 0 en la sonda).",
     "evidencia": "js/actions.js:1037-1046 (sin chequeo de perfil)", "absorbe": []},
    {"sev": "Alta", "local": True, "estado": OBS + " (sondas 43, 45)",
     "texto": "Un Piloto o un usuario de Mantenimiento registra pagos (abonos) en cualquier cuenta desde la consola: en la sonda "
              "el saldo del piloto pasó de -92.000 a 908.000.",
     "evidencia": "js/actions.js:944-958 (tx-new sin chequeo de perfil)", "absorbe": []},
    {"sev": "Alta", "local": False, "estado": OBS + " (sondas 1, 5, 10, 15)",
     "texto": "El club puede quedar sin administrador activo: basta desmarcar «Usuario activo» del último administrador (incluso el "
              "propio); la regla «Debe existir al menos un administrador activo» sólo se evalúa al cambiar el perfil. Después el "
              "ingreso responde «Usuario inactivo. Contacte al administrador.».",
     "evidencia": "js/actions.js:912 (sólo controla el cambio de rol); js/app.js:80",
     "absorbe": ["Un administrador puede desmarcar «Usuario activo»"]},
    {"sev": "Alta", "local": False, "estado": OBS + " (sondas 48, 49, extra compra de Mantenimiento)",
     "texto": "Se aceptan montos y cantidades negativos o cero: pagos, tarifa por hora, compra de AVGAS, carga de combustible y "
              "aceite. Una carga negativa hace subir el estanque del club (1205 → 1255 L) y una compra negativa lo baja.",
     "evidencia": "js/app.js:233 (formulario con novalidate: se ignoran min y required del HTML); js/actions.js:950 (min: 1 no se aplica)",
     "absorbe": []},
    {"sev": "Alta", "local": True, "estado": OBS + " (sondas 51, 52)",
     "texto": "Cualquier perfil lee desde la consola los datos personales y financieros de todos los socios (correo, teléfono, "
              "licencia, saldos, 188 movimientos ajenos) y los hashes SHA-256 sin sal de las contraseñas, que además viajan "
              "completos en el respaldo JSON.",
     "evidencia": "js/store.js:5, 18-20 (todo DB.s en localStorage «cac_flota_v2»); js/actions.js:915 (U.sha256 sin sal), 1017 (respaldo)",
     "absorbe": ["Las contraseñas se guardan como SHA-256 sin sal"]},
    {"sev": "Media", "local": False, "estado": OBS + " (sondas 46, 47, 50)",
     "texto": "Se aceptan valores fuera de las listas: perfil «superusuario» (entra con menú vacío y etiqueta «undefined»), "
              "severidad «catastrofica» (no deja la aeronave en tierra), tipo de tarifa «gratis» y tipos de reserva inventados.",
     "evidencia": "js/app.js:233 (novalidate) y lectura del formulario sin lista blanca; js/store.js:124-145 (RN-02 sólo reconoce las severidades conocidas)",
     "absorbe": []},
    {"sev": "Media", "local": False, "estado": OBS + " (sonda 32)",
     "texto": "Al editar una aeronave el horómetro y el tacómetro pueden retrocederse a 0 (4207,9 → 0) sin advertencia, lo que "
              "altera los vencimientos del programa de mantenimiento.",
     "evidencia": "js/actions.js:621-628 (onSubmit de la aeronave sin control de contadores)", "absorbe": []},
    {"sev": "Media", "local": False, "estado": OBS + " (sonda 29)",
     "texto": "En «Configuración», si se rechaza el guardado por la hora de término, la capacidad del estanque ya quedó cambiada "
              "en memoria y se persiste con la siguiente acción que guarde (5000 → 99999 tras publicar un aviso).",
     "evidencia": "js/views.js:793-794", "absorbe": ["En Configuración la capacidad del estanque"]},
    {"sev": "Media", "local": False, "estado": OBS + " (sondas 34, 35, 36)",
     "texto": "El RUT no se valida: se aceptan dígito verificador erróneo y texto cualquiera («abc»).",
     "evidencia": "js/actions.js:889 (campo RUT del usuario), 924 (Editar mis datos)", "absorbe": []},
    {"sev": "Media", "local": True, "estado": OBS + " (sondas 45, extra «compra AVGAS» y «registrar vuelo»)",
     "texto": "Permiso sin pantalla: con sesión de Mantenimiento, desde la consola se crean y cancelan reservas, se abre el "
              "formulario de vuelo y se compra AVGAS; sólo fuel-new y oil-new verifican ese perfil.",
     "evidencia": "js/actions.js:260, 401, 411, 775, 847",
     "absorbe": ["permiso sin pantalla: con sesión de Mantenimiento"]},
    {"sev": "Media", "local": False, "estado": VER,
     "texto": "Aprobar una reserva sólo revisa superposición; no revalida la disponibilidad de la aeronave (RN-02) ni la "
              "habilitación del piloto (RN-03) al momento de aprobar.",
     "evidencia": "js/actions.js:387-394", "absorbe": ["Aprobar una reserva solo revisa superposición"]},
    {"sev": "Media", "local": False, "estado": VER,
     "texto": "«Anular» sólo se ofrece en el último vuelo de cada aeronave, pero la acción flight-del no lo comprueba: invocada sobre "
              "un vuelo anterior revierte los contadores a valores antiguos.",
     "evidencia": "js/views.js:233, 239; js/actions.js:567-587",
     "absorbe": ["«Anular» sólo se limita al último vuelo", "«Anular» solo se muestra en el último vuelo"]},
    {"sev": "Media", "local": False, "estado": VER,
     "texto": "Restaurar un respaldo que no trae administradores activos no se impide: sólo se valida version, aircraft y users.",
     "evidencia": "js/actions.js:1026", "absorbe": ["Restaurar un respaldo sin administradores"]},
    {"sev": "Media", "local": False, "estado": LEI,
     "texto": "Al registrar un vuelo se puede elegir cualquier aeronave y saveFlight no comprueba la habilitación del piloto ni la "
              "disponibilidad de la aeronave (RN-02 y RN-03 sólo se aplican a reservas).",
     "evidencia": "js/actions.js:427, 498-512", "absorbe": ["al registrar un vuelo el piloto puede elegir cualquier aeronave"]},
    {"sev": "Media", "local": False, "estado": LEI,
     "texto": "Si el Administrador registra una carga del estanque del club a una aeronave de tarifa seca, el cargo de combustible "
              "se asienta en la cuenta del propio administrador (App.me) y no en la del piloto.",
     "evidencia": "js/actions.js:799-802", "absorbe": ["Si el Administrador registra una carga del estanque"]},
    {"sev": "Media", "local": False, "estado": LEI,
     "texto": "La pantalla de ingreso muestra siempre las credenciales de demostración (admin / admin123 y otras).",
     "evidencia": "index.html:33-35", "absorbe": ["La pantalla de ingreso muestra siempre las credenciales"]},
    {"sev": "Media", "local": True, "estado": VER,
     "texto": "export-statement usa el id recibido sin verificar: desde la consola un Piloto descarga el estado de cuenta de otro socio.",
     "evidencia": "js/actions.js:1010-1013", "absorbe": ["export-statement usa el id recibido"]},
    {"sev": "Baja", "local": False, "estado": VER,
     "texto": "La sesión de un usuario desactivado sigue operando hasta recargar o cerrar sesión: App.render vuelve a leer el "
              "usuario pero no revisa «activo».",
     "evidencia": "js/app.js:126-134 (render) frente a js/app.js:55 y 80 (ingreso)", "absorbe": ["La sesión de un usuario desactivado"]},
    {"sev": "Baja", "local": False, "estado": OBS + " (sondas 20, 21)",
     "texto": "Duplicados laxos: se acepta la matrícula «CC CVA» o «CCCVA» junto a «CC-CVA», y la cuota del mes puede cobrarse otra "
              "vez como «Cargo manual».",
     "evidencia": "js/actions.js:622-623 (comparación exacta tras toUpperCase); js/actions.js:944-958", "absorbe": []},
    {"sev": "Baja", "local": False, "estado": OBS + " (sonda 40) y " + VER,
     "texto": "Al modificar una reserva que queda «pendiente», el aviso dice «Reserva confirmada».",
     "evidencia": "js/actions.js:267 (el borrador r no trae estado), 347-348 (la edición cambia existing.estado) y 357 (el aviso lee r.estado)",
     "absorbe": []},
    {"sev": "Baja", "local": False, "estado": OBS + " (sonda 37)",
     "texto": "La ruta #/statement/<id> no está en el menú (NAV) y muestra «undefined».",
     "evidencia": "js/app.js:133-135 (sólo redirige rutas que están en NAV)", "absorbe": []},
    {"sev": "Baja", "local": False, "estado": OBS + " (sonda 49) y " + VER,
     "texto": "Permiso sin pantalla: el Piloto no tiene botón «+ Registrar aceite» (Aceite no está en su menú), pero oil-new admite "
              "al piloto (sólo «Reposición») y desde la consola guarda el registro, incluso con cantidad negativa.",
     "evidencia": "js/app.js:13; js/actions.js:846-856", "absorbe": ["el piloto no tiene botón «+ Registrar aceite»"]},
    {"sev": "Baja", "local": False, "estado": VER,
     "texto": "Permiso sin pantalla: fuel-adjust (medición de combustible), export-res (CSV de reservas) y export-flights-all no "
              "tienen botón en ninguna vista; sólo se invocan desde la consola.",
     "evidencia": "búsqueda de data-action en js/views.js e index.html; js/actions.js:809, 990, 1006",
     "absorbe": ["permiso sin pantalla: las acciones fuel-adjust"]},
    {"sev": "Baja", "local": False, "estado": LEI,
     "texto": "Eliminar usuario, documento, aviso o ítem del programa no deja entrada en el registro de actividad.",
     "evidencia": "js/actions.js:653-657, 674, 904, 986", "absorbe": ["Eliminar usuario, documento, aviso o ítem"]},
    {"sev": "Baja", "local": False, "estado": LEI,
     "texto": "El «⬇ CSV» de la bitácora exporta todos los vuelos visibles para el perfil, ignorando los filtros de mes, aeronave y piloto.",
     "evidencia": "js/actions.js:989", "absorbe": ["El CSV «⬇ CSV» de la bitácora"]},
    {"sev": "Baja", "local": False, "estado": LEI,
     "texto": "El Panel de Mantenimiento muestra alertas de pilotos que enlazan a #/pilotos, ruta que ese perfil no puede abrir (vuelve al Panel).",
     "evidencia": "js/store.js:179-189; js/app.js:134", "absorbe": ["el Panel de Mantenimiento muestra alertas"]},
    {"sev": "Baja", "local": False, "estado": LEI,
     "texto": "Mantenimiento ve la columna «Tarifa/h» en Aeronaves y el CSV de mantenimiento incluye «Costo $», aunque se le ocultan los cargos de los vuelos.",
     "evidencia": "js/views.js:279-281; js/actions.js:999", "absorbe": ["en Aeronaves, Mantenimiento ve la columna"]},
    {"sev": "Baja", "local": False, "estado": LEI,
     "texto": "El Piloto ve en Alertas los motivos de no disponibilidad de las aeronaves con enlace a #/reservas, y la opción "
              "«Pendientes de aprobación» del filtro de la lista, que para él no aplica.",
     "evidencia": "js/store.js:182; js/views.js:120", "absorbe": ["el Piloto ve la lista de motivos"]},
    # --- Encontrados al capturar las pantallas (sección propia) ---
    {"sev": "Baja", "local": False, "seccion": "capturas", "estado": OBS + " (captura 03-adm-bitacora.png, 1366 px)",
     "texto": "A 1366 px de ancho la tabla de la bitácora corta la columna de acciones: el botón «Anular» se ve como «Anu…» y hay "
              "que desplazar la tabla horizontalmente.",
     "evidencia": "_imagenes/03-adm-bitacora.png", "absorbe": []},
]

# Descartados al integrar (no son defectos): se informan en el análisis para que no se vuelvan a levantar.
HALLAZGOS_DESCARTADOS = [
    ["Perfil del Administrador sin aviso de licencia vencida «12-01-2026»",
     "Es dato, no lógica: la captura 12-adm-perfil.png muestra «Vence 12-01-2028» (no 2026). La semilla da al administrador "
     "licVence = hoy + 400 días (js/store.js:284) y DB.pilotStatus avisa sólo si faltan ≤ avisoDias o ya venció (js/store.js:156-163); "
     "la vista Mi perfil muestra esos avisos para todo perfil que vuela (js/views.js:729, 734, 736). Sin aviso es lo correcto."],
    ["Vista Día de Reservas muestra la hora actual (02-adm-reservas.png)",
     "No se trata como defecto de la app: la vista Día marca la hora del momento de la captura, por lo que la imagen no se "
     "reproduce igual en otra corrida. No lo comprobé en el código."],
]

AVISOS = []


def avisar(msg):
    AVISOS.append(msg)
    print("AVISO:", msg, file=sys.stderr)


def sin_tildes(s):
    return "".join(c for c in unicodedata.normalize("NFD", str(s)) if unicodedata.category(c) != "Mn").lower()


# ---------------- Carga tolerante de los módulos de rol ----------------
def dir_roles():
    return Path(os.environ.get("DOCGEN_ROLES_DIR") or Path(__file__).parent / "roles")


def cargar_roles():
    """Devuelve lista de dicts {meta, ROL, CASOS, CAMPOS, ENDPOINTS, REGLAS_NUEVAS, HALLAZGOS, CAPTURAS} en ROLES_ORDEN."""
    out = []
    for meta in ROLES_ORDEN:
        f = dir_roles() / f"{meta['modulo']}.py"
        if not f.exists():
            avisar(f"falta el módulo de rol {f}; se salta {meta['clave']}")
            continue
        try:
            spec = importlib.util.spec_from_file_location(f"docgen_rol_{meta['modulo']}", f)
            m = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(m)
        except Exception as e:  # tolerante: un rol roto no tumba al resto
            avisar(f"no se pudo importar {f}: {e!r}; se salta {meta['clave']}")
            continue
        if not hasattr(m, "ROL"):
            avisar(f"{f} no define ROL; se salta")
            continue
        out.append({
            "meta": meta, "archivo_py": str(f), "ROL": m.ROL, "CASOS": getattr(m, "CASOS", []),
            "CAMPOS": getattr(m, "CAMPOS", {}), "ENDPOINTS": getattr(m, "ENDPOINTS", []),
            "REGLAS_NUEVAS": getattr(m, "REGLAS_NUEVAS", []), "HALLAZGOS": getattr(m, "HALLAZGOS", []),
            "CAPTURAS": getattr(m, "CAPTURAS", {}),
        })
    return out


def todas_reglas(roles):
    reglas = [list(r) for r in REGLAS_COMUNES]
    for r in roles:
        reglas += [list(x) for x in r["REGLAS_NUEVAS"]]
    return reglas


_RX_HALL = re.compile(r"\[HALLAZGO:\s*((?:[^\[\]]|\[[^\[\]]*\])+)\]")


def _recorrer_textos(obj):
    if isinstance(obj, str):
        yield obj
    elif isinstance(obj, dict):
        for v in obj.values():
            yield from _recorrer_textos(v)
    elif isinstance(obj, (list, tuple)):
        for v in obj:
            yield from _recorrer_textos(v)


def hallazgos_crudos(roles):
    """[(origen, texto, evidencia)] de cada «[HALLAZGO: texto | evidencia | ...]» de la base y de los roles."""
    fuentes = [("Base", t) for t in HALLAZGOS_BASE]
    for r in roles:
        for t in list(r["HALLAZGOS"]) + list(_recorrer_textos([r["ROL"], r["CASOS"]])):
            fuentes.append((r["meta"]["clave"], t))
    out = []
    for origen, t in fuentes:
        for m in _RX_HALL.finditer(t):
            partes = [p.strip() for p in m.group(1).split("|")]
            out.append((origen, partes[0], partes[1] if len(partes) > 1 else ""))
    return out


def _registro_de(texto):
    return [h for h in HALLAZGOS_REGISTRO if any(a in texto for a in h["absorbe"])]


def hallazgos(roles):
    """Registro consolidado ordenado por gravedad; numera H-01.. Los crudos sin registro van al final con gravedad por validar."""
    out = [dict(h, origen=[], seccion=h.get("seccion", "app")) for h in HALLAZGOS_REGISTRO]
    por_texto = {h["texto"]: o for h, o in zip(HALLAZGOS_REGISTRO, out)}
    for origen, texto, evid in hallazgos_crudos(roles):
        regs = _registro_de(texto)
        if regs:
            for g in regs:
                o = por_texto[g["texto"]]
                if origen not in o["origen"]:
                    o["origen"].append(origen)
        else:
            out.append({"sev": "[POR VALIDAR: severidad]", "local": False, "estado": "leído por un agente", "texto": texto,
                        "evidencia": evid or "[POR VALIDAR: evidencia]", "origen": [origen], "seccion": "app", "absorbe": []})
    for o in out:
        if not o["origen"]:
            o["origen"] = ["Sondas e integración"]
        o["severidad"] = o["sev"] + ("*" if o["local"] else "")
        o["texto_doc"] = o["texto"] + (" " + NOTA_LOCAL if o["local"] else "")
    rango = {s: i for i, s in enumerate(SEVERIDADES)}
    out.sort(key=lambda h: (h["seccion"] != "app", rango.get(h["sev"], 9)))
    for i, h in enumerate(out, 1):
        h["id"] = f"H-{i:02d}"
    return out


def limpiar_marcas(s):
    """Quita la marca [HALLAZGO: ...] del texto de prosa dejando el contenido legible."""
    return _RX_HALL.sub(lambda m: "(hallazgo: " + m.group(1).split("|")[0].strip() + ")", str(s))


# ---------------- Utilidades DOCX ----------------
AZUL = RGBColor(0x1F, 0x3A, 0x5F)


def nuevo_doc(titulo, subtitulo=""):
    d = Document()
    st = d.styles["Normal"]
    st.font.name = "Calibri"
    st.font.size = Pt(10.5)
    for s in d.sections:
        s.left_margin = s.right_margin = Cm(2.2)
        s.top_margin = s.bottom_margin = Cm(2)
    p = d.add_paragraph()
    r = p.add_run(titulo)
    r.bold = True
    r.font.size = Pt(22)
    r.font.color.rgb = AZUL
    p2 = d.add_paragraph(f"{SISTEMA} · Versión {VERSION} · {FECHA}" + (f"\n{subtitulo}" if subtitulo else ""))
    p2.runs[0].font.size = Pt(11)
    d.add_paragraph().add_run("Índice").bold = True
    campo_toc(d)
    d.add_page_break()
    _pie_pagina(d)
    d._num_abstract = None
    return d


def _campo(par, instr, texto):
    def fc(t):
        e = OxmlElement("w:fldChar")
        e.set(qn("w:fldCharType"), t)
        if t == "begin":
            e.set(qn("w:dirty"), "true")
        r = OxmlElement("w:r")
        r.append(e)
        par._p.append(r)
    fc("begin")
    r = OxmlElement("w:r")
    it = OxmlElement("w:instrText")
    it.set(qn("xml:space"), "preserve")
    it.text = instr
    r.append(it)
    par._p.append(r)
    fc("separate")
    par.add_run(texto)
    fc("end")


TOC_MARCADOR = "Actualizar campo para ver el índice"


def campo_toc(d):
    _campo(d.add_paragraph(), r'TOC \o "1-2" \h \z \u', TOC_MARCADOR)


def _pie_pagina(d):
    p = d.sections[0].footer.paragraphs[0]
    p.add_run(f"{SISTEMA} · v{VERSION} · página ")
    _campo(p, "PAGE", "1")


def titulo(d, texto, nivel=1):
    return d.add_heading(texto, level=nivel)


def parrafo(d, texto, negrita_ini=None):
    p = d.add_paragraph()
    if negrita_ini:
        p.add_run(negrita_ini).bold = True
    p.add_run(limpiar_marcas(texto))
    return p


def _abstract_num(d):
    """Crea (una vez) una definición de lista numerada decimal y devuelve su abstractNumId."""
    if getattr(d, "_num_abstract", None) is not None:
        return d._num_abstract
    numbering = d.part.numbering_part.element
    ids = [int(a.get(qn("w:abstractNumId"))) for a in numbering.findall(qn("w:abstractNum"))]
    aid = max(ids + [0]) + 100
    a = OxmlElement("w:abstractNum")
    a.set(qn("w:abstractNumId"), str(aid))
    lvl = OxmlElement("w:lvl")
    lvl.set(qn("w:ilvl"), "0")
    for tag, val in (("w:start", "1"), ("w:numFmt", "decimal"), ("w:lvlText", "%1."), ("w:lvlJc", "left")):
        e = OxmlElement(tag)
        e.set(qn("w:val"), val)
        lvl.append(e)
    ppr = OxmlElement("w:pPr")
    ind = OxmlElement("w:ind")
    ind.set(qn("w:left"), "567")
    ind.set(qn("w:hanging"), "340")
    ppr.append(ind)
    lvl.append(ppr)
    a.append(lvl)
    first_num = numbering.find(qn("w:num"))
    if first_num is not None:
        first_num.addprevious(a)
    else:
        numbering.append(a)
    d._num_abstract = aid
    return aid


def lista_numerada(d, items):
    """Lista numerada que reinicia en 1: instancia w:num nueva con startOverride=1."""
    items = [i for i in (items or []) if str(i).strip()]
    if not items:
        return
    aid = _abstract_num(d)
    numbering = d.part.numbering_part.element
    nid = max([int(n.get(qn("w:numId"))) for n in numbering.findall(qn("w:num"))] + [0]) + 1
    num = OxmlElement("w:num")
    num.set(qn("w:numId"), str(nid))
    an = OxmlElement("w:abstractNumId")
    an.set(qn("w:val"), str(aid))
    num.append(an)
    lo = OxmlElement("w:lvlOverride")
    lo.set(qn("w:ilvl"), "0")
    so = OxmlElement("w:startOverride")
    so.set(qn("w:val"), "1")
    lo.append(so)
    num.append(lo)
    numbering.append(num)
    for it in items:
        p = d.add_paragraph(limpiar_marcas(it))
        ppr = p._p.get_or_add_pPr()
        npr = OxmlElement("w:numPr")
        il = OxmlElement("w:ilvl")
        il.set(qn("w:val"), "0")
        ni = OxmlElement("w:numId")
        ni.set(qn("w:val"), str(nid))
        npr.append(il)
        npr.append(ni)
        ppr.append(npr)


def vinetas(d, items):
    for it in items or []:
        if str(it).strip():
            d.add_paragraph(limpiar_marcas(it), style="List Bullet")


def _sombrear(celda, color="D9E2F3"):
    tcpr = celda._tc.get_or_add_tcPr()
    sh = OxmlElement("w:shd")
    sh.set(qn("w:val"), "clear")
    sh.set(qn("w:color"), "auto")
    sh.set(qn("w:fill"), color)
    tcpr.append(sh)


def tabla(d, encabezado, filas, anchos=None, tam=9):
    """Tabla con fila de encabezado repetida en cada página y filas que no se parten."""
    t = d.add_table(rows=1, cols=len(encabezado))
    t.style = "Table Grid"
    for i, h in enumerate(encabezado):
        c = t.rows[0].cells[i]
        c.text = ""
        r = c.paragraphs[0].add_run(str(h))
        r.bold = True
        r.font.size = Pt(tam)
        _sombrear(c)
    for f in filas:
        cells = t.add_row().cells
        for i, v in enumerate(f):
            v = "\n".join(map(str, v)) if isinstance(v, (list, tuple)) else ("" if v is None else str(v))
            cells[i].text = ""
            cells[i].paragraphs[0].add_run(limpiar_marcas(v)).font.size = Pt(tam)
    for k, row in enumerate(t.rows):
        trpr = row._tr.get_or_add_trPr()
        cs = OxmlElement("w:cantSplit")
        trpr.append(cs)
        if k == 0:
            trpr.append(OxmlElement("w:tblHeader"))
    if anchos:
        for row in t.rows:
            for i, w in enumerate(anchos):
                row.cells[i].width = Cm(w)
    d.add_paragraph()
    return t


def ficha(d, pares, tam=9.5):
    """Tabla de dos columnas (clave, valor) para una ficha."""
    return tabla(d, ["Campo", "Contenido"], pares, anchos=[4, 12.6], tam=tam)


def horizontal(d):
    """Abre una sección apaisada (para tablas anchas)."""
    from docx.enum.section import WD_SECTION
    s = d.add_section(WD_SECTION.NEW_PAGE)
    s.orientation = WD_ORIENT.LANDSCAPE
    s.page_width, s.page_height = s.page_height, s.page_width
    return s


def vertical(d):
    from docx.enum.section import WD_SECTION
    s = d.add_section(WD_SECTION.NEW_PAGE)
    s.orientation = WD_ORIENT.PORTRAIT
    if s.page_width > s.page_height:
        s.page_width, s.page_height = s.page_height, s.page_width
    return s


def guardar(d, ruta):
    ruta = Path(ruta)
    ruta.parent.mkdir(parents=True, exist_ok=True)
    d.save(ruta)
    return ruta


def txt(v):
    if isinstance(v, (list, tuple)):
        return "\n".join(limpiar_marcas(x) for x in v)
    return limpiar_marcas("" if v is None else v)


def lista_capturas(r, funcionalidad):
    """CAPTURAS admite un nombre o una lista de nombres por funcionalidad."""
    v = r["CAPTURAS"].get(funcionalidad)
    if not v:
        return []
    return [v] if isinstance(v, str) else list(v)
