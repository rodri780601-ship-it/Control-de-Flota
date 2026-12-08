"""Validación de consistencia de los módulos de rol. Uso: python -m docgen.validar (desde scripts/). Sale 1 si hay errores."""
import re
import sys

from . import comun as C

RX_RN = re.compile(r"\bRN-\d{2}\b")


def validar(roles):
    errs = []
    reglas = C.todas_reglas(roles)
    ids_rn = [r[0] for r in reglas]
    for x in {i for i in ids_rn if ids_rn.count(i) > 1}:
        errs.append(f"regla duplicada: {x}")
    rn_ok = set(ids_rn)

    # Capturas: clave → archivo y archivo → clave
    en_uso = set()
    for r in roles:
        k = r["meta"]["clave"]
        nombres_f = [f["nombre"] for f in r["ROL"].get("funcionalidades", [])]
        for f in r["CAPTURAS"]:
            if f not in nombres_f:
                errs.append(f"{k}: CAPTURAS tiene «{f}», que no es funcionalidad del módulo")
            for png in C.lista_capturas(r, f):
                en_uso.add(png)
                if not (C.IMAGENES / png).exists():
                    errs.append(f"{k}: falta el archivo de captura {png}")
        for f in r["CAMPOS"]:
            if f not in nombres_f:
                errs.append(f"{k}: CAMPOS tiene «{f}», que no es funcionalidad del módulo")
        for d in [n for n in nombres_f if nombres_f.count(n) > 1]:
            errs.append(f"{k}: funcionalidad duplicada «{d}»")
        for c in r["CASOS"]:
            t = c.get("traz", [])
            if len(t) < 2 or t[1] not in nombres_f:
                errs.append(f"{k}: {c.get('id')} traza a una funcionalidad inexistente: {t[1] if len(t) > 1 else t}")
            if not str(c.get("id", "")).startswith(r["meta"]["cu"] + "-"):
                errs.append(f"{k}: id de caso fuera de tramo: {c.get('id')}")
        for txt in C._recorrer_textos([r["ROL"], r["CASOS"], r["CAMPOS"], r["REGLAS_NUEVAS"]]):
            for rn in RX_RN.findall(txt):
                if rn not in rn_ok:
                    errs.append(f"{k}: se cita {rn}, que no existe")
        # nombre de rol único, sin variantes
        if r["ROL"].get("clave", k) != k or r["ROL"].get("nombre", k) != k:
            errs.append(f"{k}: ROL.clave/nombre = {r['ROL'].get('clave')!r}/{r['ROL'].get('nombre')!r}, se esperaba {k!r}")
    if C.IMAGENES.exists() and roles:
        for png in sorted(p.name for p in C.IMAGENES.glob("*.png")):
            if png not in en_uso:
                errs.append(f"captura sin clave en CAPTURAS: {png}")
    # Hallazgos: cada texto crudo debe fusionarse en exactamente un registro consolidado
    for origen, texto, _ in C.hallazgos_crudos(roles):
        n = len(C._registro_de(texto))
        if n != 1:
            errs.append(f"hallazgo de {origen} {'sin registro consolidado' if n == 0 else 'calza con varios registros'}: {texto[:70]}")
    for h in C.HALLAZGOS_REGISTRO:
        if h["sev"] not in C.SEVERIDADES:
            errs.append(f"hallazgo con severidad no válida: {h['sev']} · {h['texto'][:50]}")
    ids = [c.get("id") for r in roles for c in r["CASOS"]]
    for x in sorted({i for i in ids if ids.count(i) > 1}):
        errs.append(f"id de caso duplicado: {x}")
    # variantes del nombre de rol en la prosa (p. ej. «Mecánico» en lugar de «Mantenimiento»)
    variantes = {"Mantenimiento": [r"(?i)\b(perfil|rol) mec[aá]nico\b"], "Administrador": [r"\bAdmin\b"]}
    for r in roles:
        for txt in C._recorrer_textos([r["ROL"], r["CASOS"]]):
            for rol, pats in variantes.items():
                for p in pats:
                    if re.search(p, txt):
                        errs.append(f"{r['meta']['clave']}: variante de nombre de rol «{re.search(p, txt).group(0)}» (use «{rol}»)")
    return errs


if __name__ == "__main__":
    e = validar(C.cargar_roles())
    print("\n".join(e) or "validación ok")
    sys.exit(1 if e else 0)
