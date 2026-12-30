#!/usr/bin/env python3
"""Compara una skill nueva con la original y señala lo repetido.

Uso:  python comparar_con_original.py <nueva.md> <original.md> [--tramo 8]
      python comparar_con_original.py --autoprueba

Falla (1) si comparten algún tramo de prosa de 8 palabras o más, o más de la mitad de los títulos propios.
El código, el frontmatter y los títulos de la plantilla no cuentan. No mide el parecido de ideas.
"""
import re
import sys
from pathlib import Path

PLANTILLA = {"cuándo no usar", "excusas → realidad", "errores comunes", "verificación", "ejemplo", "pasos"}


def partes(texto):
    texto = re.sub(r"(?s)\A---\r?\n.*?\r?\n---", "", texto)
    texto = re.sub(r"(?ms)^\s*```.*?^\s*```", " | ", texto)
    titulos = {t.strip().lower() for t in re.findall(r"(?m)^#{2,}\s+(.+?)\s*$", texto)} - PLANTILLA
    palabras = re.findall(r"\w+", re.sub(r"(?m)^#.*$", " ", texto).lower())
    return palabras, titulos


def comparar(nueva, original, tramo=8):
    a, ta = partes(nueva)
    b, tb = partes(original)
    de_b = {tuple(b[i:i + tramo]) for i in range(len(b) - tramo + 1)}
    repetidas, hasta = [], 0
    for i in range(len(a) - tramo + 1):
        if tuple(a[i:i + tramo]) in de_b:
            if i < hasta:
                repetidas[-1] += " " + " ".join(a[hasta:i + tramo])
            else:
                repetidas.append(" ".join(a[i:i + tramo]))
            hasta = i + tramo
    comunes = sorted(ta & tb)
    return repetidas, comunes, bool(ta) and len(comunes) > len(ta) / 2


def autoprueba():
    base = "## Cerrar el recurso\n\nAl terminar de leer el archivo se cierra siempre el descriptor en la misma función.\n"
    otra = "## Liberar\n\nQuien abre un fichero es responsable de soltarlo antes de volver.\n"
    assert comparar(base, base)[0] and comparar(base, base)[2]
    assert not comparar(base, otra)[0] and not comparar(base, otra)[2]
    print("autoprueba correcta")


def main(argv):
    if argv == ["--autoprueba"]:
        autoprueba()
        return 0
    tramo = 8
    if "--tramo" in argv:
        i = argv.index("--tramo")
        tramo, argv = int(argv[i + 1]), argv[:i] + argv[i + 2:]
    if len(argv) != 2:
        print(__doc__)
        return 0 if argv[:1] in (["-h"], ["--help"]) else 2
    nueva, original = (Path(x).read_text(encoding="utf-8-sig") for x in argv)
    repetidas, comunes, demasiados = comparar(nueva, original, tramo)
    for r in repetidas:
        print("REPETIDO:", r)
    if demasiados:
        print("TITULOS comunes:", "; ".join(comunes))
    mal = bool(repetidas) or demasiados
    print("FALLA" if mal else "OK: sin tramos ni títulos repetidos")
    return 1 if mal else 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main(sys.argv[1:]))
