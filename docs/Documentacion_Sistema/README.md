# Documentación del sistema · Club Aéreo · Gestión de Flota

Versión 1 · 8 de diciembre de 2026. Generada desde código: no edite los DOCX/XLSX a mano, se sobrescriben.

## Qué hay
- `00_Analisis/Analisis_Sistema.docx`: sistema, roles, matriz de permisos, estados, reglas de negocio, modelo de datos, hallazgos y cobertura.
- `01_Manuales/Manual_Rol_<Rol>.docx`: un manual por rol (Administrador, Mantenimiento, Piloto).
- `02_Casos_de_Uso/Casos_de_Uso_<Rol>.docx`: una ficha por caso de uso.
- `03_QA/Checklist_QA.docx`: una ficha por caso (estado NOT TESTED), pruebas negativas y de almacenamiento.
- `04_Trazabilidad/Trazabilidad.xlsx`: hojas Trazabilidad, Checklist, Permisos, Reglas, Hallazgos y Cobertura.
- `_imagenes/`: capturas de pantalla; `_pdf/`: los DOCX exportados a PDF.

## Qué leer primero
1. `00_Analisis/Analisis_Sistema.docx` (secciones 1 a 3 y 7, Hallazgos).
2. El manual del rol que le interesa.
3. `04_Trazabilidad/Trazabilidad.xlsx` para revisar cobertura y estado de QA.

## Cifras (calculadas por scripts/docgen/docs_readme.py)
- Módulos de rol documentados: 3
- Funcionalidades: 60
- Casos de uso: 78
- Reglas de negocio: 31
- Hallazgos: 31
- Fichas de QA: 78
- Capturas: 49
- Cobertura: 60 de 60 funcionalidades (100 %)

Páginas de cada PDF:
- `Analisis_Sistema.pdf`: 17 páginas
- `Casos_de_Uso_Administrador.pdf`: 36 páginas
- `Casos_de_Uso_Mantenimiento.pdf`: 15 páginas
- `Casos_de_Uso_Piloto.pdf`: 12 páginas
- `Checklist_QA.pdf`: 37 páginas
- `Manual_Rol_Administrador.pdf`: 53 páginas
- `Manual_Rol_Mantenimiento.pdf`: 22 páginas
- `Manual_Rol_Piloto.pdf`: 18 páginas

## Cómo se regenera
```
python scripts/generar_documentacion.py   # DOCX, XLSX y README; corre la validación
python scripts/exportar_pdf.py            # PDF en _pdf/ (Word por COM o LibreOffice) y reescribe/verifica este README
```
Los contenidos por rol están en `scripts/docgen/roles/<rol>.py`; la base común en `scripts/docgen/comun.py`.

Estado de las cifras: verificado el 8 de diciembre de 2026 por scripts/exportar_pdf.py (recalculadas desde los módulos y los PDF y comparadas con este archivo).
