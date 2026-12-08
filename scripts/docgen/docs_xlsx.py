"""04_Trazabilidad/Trazabilidad.xlsx"""
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

from . import analisis as A
from . import comun as C


def _hoja(wb, nombre, enc, filas, anchos=None):
    ws = wb.create_sheet(nombre)
    ws.append(enc)
    for f in filas:
        ws.append([C.txt(v) if isinstance(v, (list, tuple)) else ("" if v is None else C.limpiar_marcas(v) if isinstance(v, str) else v) for v in f])
    for c in ws[1]:
        c.font = Font(bold=True)
        c.fill = PatternFill("solid", fgColor="D9E2F3")
    for row in ws.iter_rows(min_row=2):
        for c in row:
            c.alignment = Alignment(wrap_text=True, vertical="top")
    for i, _ in enumerate(enc, 1):
        ws.column_dimensions[get_column_letter(i)].width = (anchos[i - 1] if anchos else 30)
    ws.freeze_panes = "B2"
    ws.auto_filter.ref = ws.dimensions
    return ws


def generar(roles):
    wb = Workbook()
    wb.remove(wb.active)
    traz = []
    for r in roles:
        for c in r["CASOS"]:
            t = list(c.get("traz", [])) + [""] * 5
            traz.append([c["id"], r["meta"]["clave"], c.get("nombre", ""), t[0], t[1], t[2], t[3], t[4], ", ".join(c.get("rn", []))])
    _hoja(wb, "Trazabilidad", ["Caso", "Rol", "Nombre", "Módulo", "Funcionalidad", "Pantalla", "Código", "Datos", "Reglas"], traz,
          [12, 14, 40, 18, 34, 22, 30, 18, 16])
    chk = [[f"QA-{c['id']}", r["meta"]["clave"], c.get("nombre", ""), C.txt(c.get("flujo", [])), C.txt(c.get("resultado", "")), "", "NOT TESTED"]
           for r in roles for c in r["CASOS"]]
    _hoja(wb, "Checklist", ["Id", "Rol", "Caso", "Pasos", "Resultado esperado", "Resultado obtenido", "Estado"], chk,
          [16, 14, 36, 60, 40, 30, 12])
    _hoja(wb, "Permisos", ["Funcionalidad"] + [r["meta"]["clave"] for r in roles], A.matriz_permisos(roles), [40] + [30] * len(roles))
    _hoja(wb, "Reglas", ["Id", "Nombre", "Descripción", "Dónde vive"], C.todas_reglas(roles), [8, 30, 80, 36])
    _hoja(wb, "Hallazgos", ["Id", "Severidad", "Descripción", "Evidencia", "Estado y evidencia", "Origen"],
          [[h["id"], h["severidad"], h["texto_doc"], h["evidencia"], h["estado"], ", ".join(h["origen"])] for h in C.hallazgos(roles)],
          [8, 16, 70, 40, 14, 20])
    _hoja(wb, "Cobertura", ["Rol", "Funcionalidad", "Casos que la trazan", "Casos con flujo coherente", "Sólo casos de error", "Cubierta"],
          A.cobertura(roles), [14, 40, 26, 26, 14, 10])
    ruta = C.RAIZ_DOC / "04_Trazabilidad" / "Trazabilidad.xlsx"
    ruta.parent.mkdir(parents=True, exist_ok=True)
    wb.save(ruta)
    return ruta
