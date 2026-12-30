#!/usr/bin/env python3
"""Valida el registro de una decision tomada por criterios (solo lectura, sin red).

Uso: python validar_decision.py <archivo.md>
     python validar_decision.py --help

Comprueba:
  * lineas "**Fecha:**" y "**Estado:**" al inicio (estado: vigente, propuesta o superada por ...);
  * secciones Contexto, Opciones, Criterios, Elegida, Segunda opcion, No verificado y Como volver atras
    (con o sin tildes), cada una con contenido;
  * al menos dos opciones numeradas en "Opciones";
  * una tabla de criterios con al menos tres filas de datos;
  * que "Segunda opcion" diga que hecho la haria cambiar (palabras como "si ", "cuando", "disparador");
  * ningun marcador "<...>" sin reemplazar, ningun patron de secreto y ninguna ruta de usuario.
Sale con 0 sin errores, 1 con errores, 2 si el uso es incorrecto. Solo biblioteca estandar.
"""
import re
import sys
from pathlib import Path

SECCIONES = {
    "Contexto": r"contexto",
    "Opciones": r"opciones",
    "Criterios": r"criterios",
    "Elegida": r"elegida",
    "Segunda opcion": r"segunda opci[oó]n",
    "No verificado": r"no verificado",
    "Como volver atras": r"c[oó]mo volver atr[aá]s",
}
SECRETOS = re.compile(r"ghp_[A-Za-z0-9]{6}|github_pat_[A-Za-z0-9]|sk-[A-Za-z0-9]{8}|AKIA[0-9A-Z]{8}|-----BEGIN|xox[bp]-[0-9A-Za-z]")
RUTA_USUARIO = re.compile(r"[A-Za-z]:[\\/]Users[\\/][A-Za-z0-9][^\\/\s<>{}$%]*|/home/[a-z][a-z0-9_-]+/|/Users/[A-Za-z][A-Za-z0-9_-]+/")
MARCADOR = re.compile(r"<[^<>\n`]{2,80}>")
DISPARADOR = re.compile(r"\bsi\b|cuando|dispar|a partir de|supera|deja de", re.I)


def sin_codigo(texto):
    return re.sub(r"`[^`\n]*`", "", re.sub(r"```.*?```", "", texto, flags=re.S))


def cortar_secciones(texto):
    """Devuelve {titulo_normalizado: cuerpo} por cada encabezado '## '."""
    partes = re.split(r"^##\s+(.+?)\s*$", texto, flags=re.M)
    return {partes[i].strip(): partes[i + 1] for i in range(1, len(partes) - 1, 2)}


def validar(texto):
    errores = []
    cabeza = "\n".join(texto.splitlines()[:12])
    if not re.search(r"^\*\*Fecha:\*\*\s*\d{4}-\d{2}-\d{2}", cabeza, re.M):
        errores.append("falta la linea '**Fecha:** AAAA-MM-DD' al inicio")
    m = re.search(r"^\*\*Estado:\*\*\s*(.+)$", cabeza, re.M)
    if not m or not re.match(r"(vigente|propuesta|superada por .+)", m.group(1).strip(), re.I):
        errores.append("falta '**Estado:** vigente | propuesta | superada por ...' al inicio")
    secs = cortar_secciones(texto)
    cuerpos = {}
    for nombre, patron in SECCIONES.items():
        hallada = [t for t in secs if re.match(patron, t, re.I)]
        if not hallada:
            errores.append(f"falta la seccion '{nombre}'")
            continue
        cuerpo = secs[hallada[0]].strip()
        cuerpos[nombre] = cuerpo
        if len(re.sub(r"\s+", "", cuerpo)) < 15:
            errores.append(f"la seccion '{nombre}' esta vacia o casi")
    if "Opciones" in cuerpos and len(re.findall(r"^\s*\d+\.\s+\S", cuerpos["Opciones"], re.M)) < 2:
        errores.append("'Opciones' necesita al menos dos opciones numeradas")
    if "Criterios" in cuerpos:
        filas = [l for l in cuerpos["Criterios"].splitlines() if l.strip().startswith("|") and not re.match(r"^\s*\|[\s:-]+\|", l)]
        if len(filas) - 1 < 3:
            errores.append("la tabla de 'Criterios' necesita al menos tres filas de datos")
    if "Segunda opcion" in cuerpos and not DISPARADOR.search(cuerpos["Segunda opcion"]):
        errores.append("'Segunda opcion' debe decir que hecho la haria cambiar (disparador de revision)")
    limpio = sin_codigo(texto)
    if MARCADOR.search(limpio):
        errores.append("quedan marcadores '<...>' sin reemplazar: " + MARCADOR.search(limpio).group(0))
    if SECRETOS.search(texto):
        errores.append("posible secreto en el texto")
    if RUTA_USUARIO.search(texto):
        errores.append("ruta con nombre de usuario en el texto")
    return errores


def main(argv):
    if len(argv) != 2 or argv[1] in ("-h", "--help"):
        print(__doc__)
        return 0 if len(argv) == 2 else 2
    ruta = Path(argv[1])
    if not ruta.is_file():
        print(f"ERROR no existe {ruta}")
        return 2
    errores = validar(ruta.read_text(encoding="utf-8"))
    for e in errores:
        print("ERROR", e)
    print("OK" if not errores else f"{len(errores)} error(es)")
    return 1 if errores else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
