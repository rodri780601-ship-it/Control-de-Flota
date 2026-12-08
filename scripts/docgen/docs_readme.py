"""README.md con cifras calculadas y su verificación (falla si un patrón no calza)."""
import re
import sys

from . import analisis as A
from . import comun as C


def cifras(roles, paginas=None):
    n, cub, pct = A.resumen_cobertura(roles)
    return {
        "modulos": len(roles),
        "funcionalidades": sum(len(r["ROL"].get("funcionalidades", [])) for r in roles),
        "casos": sum(len(r["CASOS"]) for r in roles),
        "reglas": len(C.todas_reglas(roles)),
        "hallazgos": len(C.hallazgos(roles)),
        "fichas_qa": sum(len(r["CASOS"]) for r in roles),
        "capturas": len(list(C.IMAGENES.glob("*.png"))) if C.IMAGENES.exists() else 0,
        "cubiertas": cub, "pct": pct,
        "paginas": paginas or {},
    }


def texto(roles, paginas=None):
    k = cifras(roles, paginas)
    pag = "\n".join(f"- `{n}`: {p} páginas" for n, p in sorted(k["paginas"].items())) or "- (se completa al correr scripts/exportar_pdf.py)"
    roles_txt = ", ".join(r["meta"]["clave"] for r in roles)
    return f"""# Documentación del sistema · {C.SISTEMA}

Versión {C.VERSION} · {C.FECHA}. Generada desde código: no edite los DOCX/XLSX a mano, se sobrescriben.

## Qué hay
- `00_Analisis/Analisis_Sistema.docx`: sistema, roles, matriz de permisos, estados, reglas de negocio, modelo de datos, hallazgos y cobertura.
- `01_Manuales/Manual_Rol_<Rol>.docx`: un manual por rol ({roles_txt}).
- `02_Casos_de_Uso/Casos_de_Uso_<Rol>.docx`: una ficha por caso de uso.
- `03_QA/Checklist_QA.docx`: una ficha por caso (estado NOT TESTED), pruebas negativas y de almacenamiento.
- `04_Trazabilidad/Trazabilidad.xlsx`: hojas Trazabilidad, Checklist, Permisos, Reglas, Hallazgos y Cobertura.
- `_imagenes/`: capturas de pantalla; `_pdf/`: los DOCX exportados a PDF.

## Qué leer primero
1. `00_Analisis/Analisis_Sistema.docx` (secciones 1 a 3 y 7, Hallazgos).
2. El manual del rol que le interesa.
3. `04_Trazabilidad/Trazabilidad.xlsx` para revisar cobertura y estado de QA.

## Cifras (calculadas por scripts/docgen/docs_readme.py)
- Módulos de rol documentados: {k['modulos']}
- Funcionalidades: {k['funcionalidades']}
- Casos de uso: {k['casos']}
- Reglas de negocio: {k['reglas']}
- Hallazgos: {k['hallazgos']}
- Fichas de QA: {k['fichas_qa']}
- Capturas: {k['capturas']}
- Cobertura: {k['cubiertas']} de {k['funcionalidades']} funcionalidades ({k['pct']} %)

Páginas de cada PDF:
{pag}

## Cómo se regenera
```
python scripts/generar_documentacion.py   # DOCX, XLSX y README; corre la validación
python scripts/exportar_pdf.py            # PDF en _pdf/ (Word por COM o LibreOffice) y reescribe/verifica este README
```
Los contenidos por rol están en `scripts/docgen/roles/<rol>.py`; la base común en `scripts/docgen/comun.py`.
"""


PATRONES = [
    (r"Módulos de rol documentados: (\d+)", "modulos"),
    (r"Funcionalidades: (\d+)", "funcionalidades"),
    (r"Casos de uso: (\d+)", "casos"),
    (r"Reglas de negocio: (\d+)", "reglas"),
    (r"Hallazgos: (\d+)", "hallazgos"),
    (r"Fichas de QA: (\d+)", "fichas_qa"),
    (r"Capturas: (\d+)", "capturas"),
    (r"Cobertura: (\d+) de \d+ funcionalidades \((\d+) %\)", ("cubiertas", "pct")),
]


def escribir(roles, paginas=None, verificado=False):
    ruta = C.RAIZ_DOC / "README.md"
    ruta.parent.mkdir(parents=True, exist_ok=True)
    t = texto(roles, paginas)
    if verificado:
        t += (f"\nEstado de las cifras: verificado el {C.FECHA} por scripts/exportar_pdf.py (recalculadas desde los módulos "
              "y los PDF y comparadas con este archivo).\n")
    ruta.write_text(t, encoding="utf-8")
    return ruta


def verificar(roles, paginas=None):
    """Recalcula las cifras y compara con el README en disco. Devuelve lista de errores (vacía = ok)."""
    md = (C.RAIZ_DOC / "README.md").read_text(encoding="utf-8")
    k = cifras(roles, paginas)
    errs = []
    for rx, clave in PATRONES:
        m = re.search(rx, md)
        if not m:
            errs.append(f"README: el patrón no calza: {rx}")
            continue
        claves = clave if isinstance(clave, tuple) else (clave,)
        for i, c in enumerate(claves, 1):
            if int(m.group(i)) != k[c]:
                errs.append(f"README: {c} dice {m.group(i)}, calculado {k[c]}")
    for nombre, p in (paginas or {}).items():
        m = re.search(rf"`{re.escape(nombre)}`: (\d+) páginas", md)
        if not m or int(m.group(1)) != p:
            errs.append(f"README: páginas de {nombre} no calzan (calculado {p})")
    return errs


if __name__ == "__main__":
    e = verificar(C.cargar_roles())
    print("\n".join(e) or "README ok")
    sys.exit(1 if e else 0)
