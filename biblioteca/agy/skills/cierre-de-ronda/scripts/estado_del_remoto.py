#!/usr/bin/env python3
"""Dice si se puede hacer commit y push al cerrar: rama, remoto, visibilidad y cambios pendientes. Solo lectura.

Uso: python estado_del_remoto.py [carpeta-del-repositorio]
Lee con git (`status`, `remote get-url`, `rev-list`) y, si hay GitHub CLI (`gh`), la visibilidad del repositorio remoto
(`gh repo view <dueño/nombre> --json visibility`). No cambia nada y nunca imprime credenciales de la URL.
Veredicto (última línea) y código de salida:
  AUTOMATICO   0   remoto privado confirmado: commit y push al cerrar, sin pedir permiso (regla publicar-segun-visibilidad)
  PREGUNTAR    3   remoto público o visibilidad desconocida (otro proveedor, sin `gh`, sin red): preparar y preguntar
  SIN-REMOTO   4   el repositorio no tiene remoto: solo commit local si el dueño lo ordenó; no hay push
  SIN-GIT      5   la carpeta no es un repositorio de git
Salida 2 si el uso es incorrecto. Solo biblioteca estándar.
"""
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

# Windows busca antes en la carpeta del proyecto: ahí no se toman git ni gh.
os.environ["NoDefaultCurrentDirectoryInExePath"] = "1"


def git(carpeta, *args):
    r = subprocess.run(["git", "-C", str(carpeta), *args], capture_output=True, text=True, encoding="utf-8", errors="replace")
    return r.returncode, r.stdout.strip()


def limpiar_url(url):
    """Quita usuario y contraseña de una URL (https://usuario:clave@host/…)."""
    return re.sub(r"//[^/@\s]+@", "//", url)


def dueno_y_nombre(url):
    """('dueño', 'nombre') de una URL de GitHub (https o ssh); None si no es de GitHub."""
    m = re.match(r"^(?:https?://(?:[^/@]+@)?github\.com/|git@github\.com:|ssh://git@github\.com/)([^/]+)/([^/]+?)(?:\.git)?/?$", url.strip())
    return (m.group(1), m.group(2)) if m else None


def visibilidad(url, ejecutar=None):
    """'privado', 'publico' o 'desconocida'."""
    par = dueno_y_nombre(url)
    if par is None:
        return "desconocida", "el remoto no es de GitHub: no se puede comprobar desde aquí"
    gh = shutil.which("gh")
    if gh is None and ejecutar is None:
        return "desconocida", "no hay GitHub CLI (`gh`) para comprobar la visibilidad"
    try:
        if ejecutar is None:
            r = subprocess.run([gh, "repo", "view", "%s/%s" % par, "--json", "visibility", "-q", ".visibility"],
                               capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=30)
            codigo, salida = r.returncode, r.stdout.strip().upper()
        else:
            codigo, salida = ejecutar(par)
    except Exception as e:   # sin red, tiempo agotado…
        return "desconocida", "no se pudo consultar: %s" % e
    if codigo != 0:
        return "desconocida", "`gh` no pudo consultar el repositorio (¿sesión o red?)"
    if salida == "PRIVATE":
        return "privado", "GitHub dice PRIVATE"
    if salida in ("PUBLIC", "INTERNAL"):
        return "publico", "GitHub dice %s" % salida
    return "desconocida", "respuesta inesperada de `gh`: %r" % salida[:40]


def veredicto(tiene_remoto, vis):
    if not tiene_remoto:
        return "SIN-REMOTO", 4
    return ("AUTOMATICO", 0) if vis == "privado" else ("PREGUNTAR", 3)


def main(argv):
    if len(argv) > 1 and argv[1] in ("-h", "--help"):
        print(__doc__)
        return 0
    if len(argv) > 2:
        print(__doc__)
        return 2
    carpeta = Path(argv[1] if len(argv) == 2 else ".")
    if not carpeta.is_dir():
        print("No existe la carpeta:", carpeta)
        return 2
    rc, _ = git(carpeta, "rev-parse", "--is-inside-work-tree")
    if rc != 0:
        print("SIN-GIT")
        return 5
    _, rama = git(carpeta, "branch", "--show-current")
    rc, url = git(carpeta, "remote", "get-url", "origin")
    tiene_remoto = rc == 0 and bool(url)
    vis, motivo = visibilidad(url) if tiene_remoto else ("desconocida", "sin remoto")
    _, estado = git(carpeta, "status", "--porcelain")
    cambios = len([l for l in estado.splitlines() if l.strip()])
    adelante = atras = "?"
    if tiene_remoto and rama:
        rc, cuenta = git(carpeta, "rev-list", "--left-right", "--count", "HEAD...origin/%s" % rama)
        if rc == 0 and cuenta.split():
            adelante, atras = cuenta.split()[:2]
    print("Rama: %s" % (rama or "(desacoplada)"))
    print("Remoto: %s" % (limpiar_url(url) if tiene_remoto else "(ninguno)"))
    print("Visibilidad: %s (%s)" % (vis, motivo))
    print("Cambios sin confirmar: %d | commits por subir: %s | por bajar: %s" % (cambios, adelante, atras))
    texto, codigo = veredicto(tiene_remoto, vis)
    print(texto)
    return codigo


if __name__ == "__main__":
    sys.exit(main(sys.argv))
