"""02_Casos_de_Uso/Casos_de_Uso_<Clave>.docx y 03_QA/Checklist_QA.docx"""
from . import comun as C

CLAVES_CASO = [("objetivo", "Objetivo"), ("descripcion", "Descripción"), ("permisos", "Actor y permisos"),
               ("secundarios", "Actores secundarios"), ("precondiciones", "Precondiciones"), ("entradas", "Entradas"),
               ("flujo", "Flujo principal"), ("resultado", "Resultado esperado"), ("fa", "Flujos alternativos"),
               ("fe", "Flujos de excepción"), ("rn", "Reglas de negocio"), ("validaciones", "Validaciones"),
               ("datos", "Datos de prueba"), ("traz", "Trazabilidad (módulo · funcionalidad · pantalla · código · datos)"),
               ("verifica", "Cómo se verifica")]


def _txt_traz(v):
    return " · ".join(map(str, v)) if isinstance(v, (list, tuple)) else str(v)


def generar_casos(r):
    k = r["meta"]["clave"]
    d = C.nuevo_doc(f"Casos de uso · Rol {r['ROL'].get('nombre', k)}")
    for c in r["CASOS"]:
        C.titulo(d, f"{c['id']} {c.get('nombre', '')}")
        for clave, etq in CLAVES_CASO:
            if clave not in c and clave == "secundarios":
                continue
            v = c.get(clave, "")
            if clave == "flujo":
                d.add_paragraph().add_run(etq).bold = True
                C.lista_numerada(d, v)
                continue
            if clave == "traz":
                v = _txt_traz(v)
            C.parrafo(d, C.txt(v) if v else "—", etq + ": ")
    return C.guardar(d, C.RAIZ_DOC / "02_Casos_de_Uso" / f"Casos_de_Uso_{k}.docx")


PRUEBAS_ALMACENAMIENTO = [
    ["ALM-01", "Los datos viven en cada navegador", "Abra la aplicación en otro navegador o en una ventana privada.", "Aparecen los datos de demostración, no los registrados en el primer navegador (localStorage es por navegador y perfil)."],
    ["ALM-02", "Persistencia tras recargar", "Registre una reserva y recargue la página.", "La reserva sigue registrada (clave «cac_flota_v2»)."],
    ["ALM-03", "Sesión por pestaña", "Ingrese, cierre la pestaña y abra la aplicación de nuevo.", "Se pide ingresar otra vez (sessionStorage «cac_user»)."],
    ["ALM-04", "Descargar respaldo", "Configuración → «⬇ Descargar respaldo».", "Se descarga un archivo JSON con todos los datos."],
    ["ALM-05", "Restaurar respaldo", "Modifique un dato, luego restaure el respaldo descargado en ALM-04.", "Vuelven los datos del respaldo."],
    ["ALM-06", "Restaurar archivo inválido", "Restaure un archivo que no sea un respaldo de la aplicación.", "Aparece «No se pudo leer el archivo: El archivo no es un respaldo válido» (o el error de lectura JSON) y los datos no cambian (js/actions.js:1026, 1033)."],
    ["ALM-07", "Reiniciar con datos de demostración", "Configuración → «Reiniciar con datos de demostración» y confirme.", "Se borran los datos y se cargan los de demostración."],
    ["ALM-08", "Almacenamiento borrado", "Borre los datos del sitio desde el navegador y recargue.", "Se siembran de nuevo los datos de demostración."],
]


def generar_qa(roles):
    d = C.nuevo_doc("Checklist de QA")
    C.titulo(d, "Cómo usar este checklist")
    C.parrafo(d, "Cada ficha corresponde a un caso de uso. Ejecute los pasos, anote el resultado obtenido y cambie el estado "
                 "(NOT TESTED → PASS / FAIL / BLOCKED). Todas las fichas parten en NOT TESTED: nada de esta lista se ejecutó al generarla.")
    for r in roles:
        C.titulo(d, f"Rol {r['meta']['clave']}")
        for c in r["CASOS"]:
            C.titulo(d, f"QA-{c['id']} {c.get('nombre', '')}", 2)
            C.parrafo(d, C.txt(c.get("precondiciones", "")) or "—", "Precondiciones: ")
            C.parrafo(d, C.txt(c.get("datos", "")) or "—", "Datos de prueba: ")
            d.add_paragraph().add_run("Pasos").bold = True
            C.lista_numerada(d, c.get("flujo", []))
            C.ficha(d, [["Resultado esperado", C.txt(c.get("resultado", ""))], ["Resultado obtenido", ""],
                        ["Estado", "NOT TESTED"], ["Reglas", ", ".join(c.get("rn", []))]])
    C.horizontal(d)
    C.titulo(d, "Pruebas negativas")
    C.parrafo(d, "Una fila por flujo de excepción declarado en los casos de uso.")
    filas, n = [], 0
    for r in roles:
        for c in r["CASOS"]:
            for e in c.get("fe", []) or []:
                n += 1
                filas.append([f"NEG-{n:02d}", c["id"], C.txt(e), "", "NOT TESTED"])
    C.tabla(d, ["Id", "Caso", "Excepción a provocar / mensaje esperado", "Resultado obtenido", "Estado"], filas,
            anchos=[1.8, 2.6, 13, 5, 2.4])
    C.titulo(d, "Pruebas de almacenamiento")
    C.parrafo(d, "La aplicación no tiene servidor ni proveedor de identidad: no aplican pruebas de concurrencia entre usuarios "
                 "ni de inicio de sesión federado (IdP). En su lugar se prueban los datos por navegador y el respaldo/restauración.")
    C.tabla(d, ["Id", "Prueba", "Pasos", "Resultado esperado", "Resultado obtenido", "Estado"],
            [p + ["", "NOT TESTED"] for p in PRUEBAS_ALMACENAMIENTO], anchos=[1.6, 3.6, 6, 7, 4, 2.2])
    return C.guardar(d, C.RAIZ_DOC / "03_QA" / "Checklist_QA.docx")
