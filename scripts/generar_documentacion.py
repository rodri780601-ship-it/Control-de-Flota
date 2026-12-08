"""Genera docs/Documentacion_Sistema (DOCX, XLSX, README) desde scripts/docgen.

Uso:  python scripts/generar_documentacion.py [--sin-validar]
Variable opcional DOCGEN_ROLES_DIR: carpeta alternativa con administrador.py, mantenimiento.py, piloto.py.
Sale con código 1 si la validación encuentra errores (los documentos se generan igual).
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from docgen import analisis, comun as C, docs_casos, docs_manuales, docs_readme, docs_xlsx, validar  # noqa: E402


def main():
    roles = C.cargar_roles()
    print(f"Roles cargados: {[r['meta']['clave'] for r in roles]} desde {C.dir_roles()}")
    hechos = [analisis.generar(roles)]
    for r in roles:
        hechos.append(docs_manuales.generar(r))
        hechos.append(docs_casos.generar_casos(r))
    hechos.append(docs_casos.generar_qa(roles))
    hechos.append(docs_xlsx.generar(roles))
    hechos.append(docs_readme.escribir(roles))
    for h in hechos:
        print("  escrito", Path(h).relative_to(C.REPO))
    if "--sin-validar" in sys.argv:
        return 0
    errs = validar.validar(roles) + docs_readme.verificar(roles)
    for e in errs:
        print("ERROR:", e)
    print(f"Validación: {len(errs)} error(es); avisos: {len(C.AVISOS)}")
    return 1 if errs else 0


if __name__ == "__main__":
    sys.exit(main())
