"""Exporta los DOCX de docs/Documentacion_Sistema a _pdf/ y reescribe/verifica las cifras del README.

Con Word (COM, pywin32): abre cada DOCX, actualiza los índices (TablesOfContents) y campos, y exporta a PDF.
Si Word no puede exportar (Word 2007 sin complemento PDF), Word actualiza y guarda los índices y LibreOffice convierte.
Sin Word: LibreOffice headless. LibreOffice NO actualiza el campo de índice al convertir: el índice queda con el texto
de marcador; se informa como advertencia.
Sale con 1 si falla la exportación o si el README no calza con las cifras calculadas.
"""
import shutil
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from docgen import comun as C, docs_readme  # noqa: E402

SOFFICE = Path("C:/Program Files/LibreOffice/program/soffice.exe")


def docx_list():
    return sorted(p for p in C.RAIZ_DOC.rglob("*.docx") if not p.name.startswith("~$") and "_pdf" not in p.parts)


def con_word(archivos):
    """Actualiza índices y guarda cada DOCX; intenta exportar a PDF. Devuelve True si Word exportó todos."""
    import win32com.client
    exporta = True
    word = win32com.client.DispatchEx("Word.Application")
    word.Visible = False
    word.DisplayAlerts = 0
    try:
        for f in archivos:
            doc = word.Documents.Open(str(f), ReadOnly=False, AddToRecentFiles=False)
            try:
                for i in range(1, doc.TablesOfContents.Count + 1):
                    doc.TablesOfContents(i).Update()
                doc.Fields.Update()
                doc.Repaginate()
                for i in range(1, doc.TablesOfContents.Count + 1):  # números de página tras repaginar
                    doc.TablesOfContents(i).UpdatePageNumbers()
                doc.Save()  # el DOCX queda con el índice ya calculado
                if exporta:
                    try:
                        doc.ExportAsFixedFormat(str(C.PDF_DIR / (f.stem + ".pdf")), 17)  # wdExportFormatPDF
                    except Exception as e:  # Word 2007 sin el complemento PDF
                        print(f"  Word no exporta PDF ({e.args[2][2] if len(e.args) > 2 and e.args[2] else e!r}); sólo actualiza índices")
                        exporta = False
            finally:
                doc.Close(False)
            print("  índice actualizado (Word)", f.stem, "· PDF Word" if exporta else "")
    finally:
        word.Quit()
    return exporta


def con_libreoffice(archivos, indice_listo=False):
    if not indice_listo:
        print("ADVERTENCIA: sin Word; LibreOffice no actualiza el índice (queda el marcador de campo).")
    for f in archivos:
        subprocess.run([str(SOFFICE), "--headless", "--convert-to", "pdf", "--outdir", str(C.PDF_DIR), str(f)],
                       check=True, capture_output=True, timeout=300)
        print("  PDF (LibreOffice)", f.stem)


def contar_paginas():
    import pymupdf
    out = {}
    for p in sorted(C.PDF_DIR.glob("*.pdf")):
        with pymupdf.open(p) as d:
            out[p.name] = d.page_count
    return out


def main():
    C.PDF_DIR.mkdir(parents=True, exist_ok=True)
    archivos = docx_list()
    usar_lo = "--libreoffice" in sys.argv
    indice_listo = False
    if not usar_lo:
        try:
            indice_listo = True
            usar_lo = not con_word(archivos)
        except Exception as e:
            print(f"Word no disponible o falló ({e!r}); se usa LibreOffice.")
            usar_lo, indice_listo = True, False
    if usar_lo:
        if not SOFFICE.exists():
            print("ERROR: no hay Word ni LibreOffice")
            return 1
        con_libreoffice(archivos, indice_listo)
    paginas = contar_paginas()
    roles = C.cargar_roles()
    docs_readme.escribir(roles, paginas)
    errs = docs_readme.verificar(roles, paginas)
    for e in errs:
        print("ERROR:", e)
    if not errs:
        docs_readme.escribir(roles, paginas, verificado=True)
        errs = docs_readme.verificar(roles, paginas)
    print("README verificado" if not errs else "README NO calza")
    return 1 if errs else 0


if __name__ == "__main__":
    sys.exit(main())
