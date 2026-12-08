"""01_Manuales/Manual_Rol_<Clave>.docx"""
from docx.shared import Cm, Pt

from . import comun as C

CAMPOS_FUNC = [("objetivo", "Objetivo"), ("quien", "Quién"), ("precondiciones", "Precondiciones"), ("pasos", "Pasos"),
               ("resultado", "Resultado"), ("validaciones", "Validaciones"), ("errores", "Errores"),
               ("consideraciones", "Consideraciones"), ("restricciones", "Restricciones"), ("alternativos", "Flujos alternativos")]

MARCADOR_FALTA = "[CAPTURA FALTANTE: {}]"


def captura(d, nombre, pie):
    ruta = C.IMAGENES / nombre
    if ruta.exists():
        d.add_picture(str(ruta), width=Cm(15.5))
        p = d.add_paragraph()
        r = p.add_run(f"Figura: {pie} ({nombre})")
        r.italic = True
        r.font.size = Pt(9)
        return True
    p = d.add_paragraph()
    r = p.add_run(MARCADOR_FALTA.format(nombre))
    r.bold = True
    return False


def _bloque(d, etiqueta, valor):
    if not valor:
        return
    if isinstance(valor, (list, tuple)):
        d.add_paragraph().add_run(etiqueta).bold = True
        if etiqueta == "Pasos":
            C.lista_numerada(d, valor)
        else:
            C.vinetas(d, valor)
    else:
        C.parrafo(d, valor, etiqueta + ": ")


def generar(r):
    R, k = r["ROL"], r["meta"]["clave"]
    nombre = R.get("nombre", k)
    d = C.nuevo_doc(f"Manual de usuario · Rol {nombre}")
    funcs = R.get("funcionalidades", [])

    C.titulo(d, "1. Introducción")
    C.parrafo(d, R.get("resumen", ""))
    if R.get("objetivo"):
        C.parrafo(d, R["objetivo"], "Objetivo del manual: ")
    C.titulo(d, "2. Alcance")
    C.parrafo(d, C.txt(R.get("alcance", "")))
    if R.get("fuera_alcance"):
        d.add_paragraph().add_run("Fuera de alcance").bold = True
        C.vinetas(d, R["fuera_alcance"] if isinstance(R["fuera_alcance"], list) else [R["fuera_alcance"]])
    C.titulo(d, "3. Acceso")
    C.parrafo(d, C.txt(R.get("acceso", "")))
    if R.get("requisitos"):
        d.add_paragraph().add_run("Requisitos").bold = True
        C.vinetas(d, R["requisitos"] if isinstance(R["requisitos"], list) else [R["requisitos"]])

    C.titulo(d, "4. Inicio de sesión")
    if funcs:
        f0 = funcs[0]
        C.lista_numerada(d, f0.get("pasos", []))
        if f0.get("errores"):
            d.add_paragraph().add_run("Mensajes posibles").bold = True
            C.vinetas(d, f0["errores"])
        for png in C.lista_capturas(r, f0["nombre"]):
            captura(d, png, f0["nombre"])
    C.parrafo(d, "Para cerrar sesión use el botón «Cerrar sesión» de la barra lateral (index.html:55); la sesión se borra del navegador "
                 "(sessionStorage «cac_user», js/app.js:87). Cerrar la pestaña también termina la sesión.", "Cerrar sesión: ")

    C.titulo(d, "5. Interfaz")
    C.parrafo(d, C.txt(R.get("interfaz", "")))

    C.titulo(d, "6. Funcionalidades")
    campos = r["CAMPOS"]
    for i, f in enumerate(funcs, 1):
        C.titulo(d, f"6.{i} {f['nombre']}", 2)
        for clave, etq in CAMPOS_FUNC:
            _bloque(d, etq, f.get(clave))
        if f["nombre"] in campos:
            d.add_paragraph().add_run("Campos del formulario").bold = True
            C.tabla(d, ["Campo", "Obligatorio", "Regla", "Notas"], campos[f["nombre"]], anchos=[4, 2.2, 5.4, 5])
        for png in C.lista_capturas(r, f["nombre"]):
            captura(d, png, f["nombre"])

    C.titulo(d, "7. Errores frecuentes")
    ef = R.get("errores_frecuentes", [])
    if ef and isinstance(ef[0], (list, tuple)):
        C.tabla(d, ["Mensaje", "Causa", "Qué hacer"][: len(ef[0])], ef)
    else:
        C.vinetas(d, ef)
    C.titulo(d, "8. Buenas prácticas")
    C.vinetas(d, R.get("buenas_practicas", []))
    C.titulo(d, "9. Preguntas frecuentes")
    for q in R.get("faq", []):
        if isinstance(q, (list, tuple)):
            d.add_paragraph().add_run(C.limpiar_marcas(q[0])).bold = True
            C.parrafo(d, q[1] if len(q) > 1 else "")
        else:
            C.parrafo(d, q)
    return C.guardar(d, C.RAIZ_DOC / "01_Manuales" / f"Manual_Rol_{k}.docx")
