#!/usr/bin/env python3
"""Verifica la carpeta de bitacora humana (solo lectura).

Uso: python verificar_bitacora.py <carpeta-bitacora>
     python verificar_bitacora.py --help

Cada lote es un archivo con el nombre de su tema (minusculas con guiones, SIN numeros ni fechas en el nombre).
El orden y la lista los da `index.md` (o `INDEX.md`, que se acepta pero se recomienda minuscula): el ULTIMO lote
enlazado es el lote abierto. Comprueba:
  1. Existe el indice y cada enlace a un .md apunta a un archivo que existe.
  2. Todo .md de la carpeta (menos el indice) figura en el indice, una sola vez.
  3. El nombre del archivo es tema-con-guiones: solo letras minusculas y guiones, sin digitos.
  4. La fecha va DENTRO de cada archivo: una linea con 'Fecha' en las primeras 12 lineas.
  5. Cada lote CERRADO (todos menos el ultimo del indice) tiene de 6 a 9 puntos ("## N. titulo");
     el ultimo puede estar abierto (1 a 9). Mas de 9 es error siempre.
  6. Cada punto contiene "Lo que pidió" y "Cómo lo entendí".
  7. No hay patrones de secretos: ghp_, sk-, -----BEGIN.
Sale con 0 si todo bien, 1 si hay errores, 2 si el uso es incorrecto.
Solo biblioteca estandar.
"""
import re
import sys
from pathlib import Path

CABECERA = re.compile(r"^##\s+\d+\.\s", re.MULTILINE)
SECRETOS = re.compile(r"gh[pousr]_[A-Za-z0-9]{6}|github_pat_[A-Za-z0-9]|glpat-[A-Za-z0-9_-]{6}|(?<![A-Za-z0-9_-])sk-(?:(?:ant|proj|svcacct)-[A-Za-z0-9_-]{8}|[A-Za-z0-9]{8})|AKIA[0-9A-Z]{8}|AIzaSy[0-9A-Za-z_-]{8}|-----BEGIN [A-Z ]*PRIVATE KEY|xox[baprs]-[0-9A-Za-z]")
NOMBRE = re.compile(r"^[a-z]+(?:-[a-z]+)*\.md$")
ENLACE = re.compile(r"\]\(([^)#\s]+\.md)\)")
INDICES = ("index.md", "INDEX.md")


def main(argv):
    if len(argv) == 2 and argv[1] in ("-h", "--help"):
        print(__doc__)
        return 0
    if len(argv) != 2 or not Path(argv[1]).is_dir():
        print(__doc__)
        return 2
    carpeta = Path(argv[1])
    errores = []
    indice = next((carpeta / n for n in INDICES if (carpeta / n).is_file()), None)
    existentes = {f.name: f for f in carpeta.iterdir() if f.is_file() and f.suffix == ".md" and f.name not in INDICES}
    orden = []
    if indice is None:
        errores.append("falta el indice (index.md) que lista los lotes en orden")
    else:
        for destino in ENLACE.findall(indice.read_text(encoding="utf-8", errors="replace")):
            nombre = Path(destino).name
            if nombre in INDICES:
                continue
            if nombre in orden:
                errores.append("%s: el lote %s aparece mas de una vez" % (indice.name, nombre))
            elif nombre not in existentes:
                errores.append("%s: enlaza %s, que no existe" % (indice.name, nombre))
            else:
                orden.append(nombre)
        for nombre in sorted(existentes):
            if nombre not in orden:
                errores.append("%s no figura en %s" % (nombre, indice.name))
    if not existentes:
        errores.append("no hay lotes .md en la carpeta")
    for nombre in sorted(existentes):
        if not NOMBRE.match(nombre):
            errores.append("%s: el nombre debe ser el tema en minusculas con guiones, sin numeros ni fechas" % nombre)
    for i, nombre in enumerate(orden):
        f = existentes[nombre]
        texto = f.read_text(encoding="utf-8", errors="replace")
        ultimo = i == len(orden) - 1
        if not any("Fecha" in l for l in texto.splitlines()[:12]):
            errores.append("%s: falta la fecha dentro del archivo (linea '**Fecha:**' al inicio)" % nombre)
        n = len(CABECERA.findall(texto))
        if n > 9:
            errores.append("%s: %d puntos (maximo 9)" % (nombre, n))
        elif n == 0:
            errores.append("%s: sin puntos ('## 1. titulo')" % nombre)
        elif n < 6 and not ultimo:
            errores.append("%s: %d puntos en un lote cerrado (minimo 6; solo el ultimo del indice puede estar abierto)" % (nombre, n))
        for k, t in enumerate(CABECERA.split(texto)[1:], 1):
            if "Lo que pidió" not in t:
                errores.append("%s: punto %d sin 'Lo que pidió'" % (nombre, k))
            if "Cómo lo entendí" not in t:
                errores.append("%s: punto %d sin 'Cómo lo entendí'" % (nombre, k))
        for ln, linea in enumerate(texto.splitlines(), 1):
            if SECRETOS.search(linea):
                errores.append("%s:%d: posible secreto" % (nombre, ln))
    print("%d lote(s) revisados" % len(orden))
    for e in errores:
        print("ERROR:", e)
    print("OK" if not errores else "%d error(es)" % len(errores))
    return 1 if errores else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
