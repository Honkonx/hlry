#!/usr/bin/env python3
"""Busca credenciales y datos sensibles en archivos de texto. Solo biblioteca estandar.

Uso:
    python escanear_secretos.py RUTA... [--datos-personales]

Salida por cada hallazgo: archivo:linea: regla
Nunca imprime el valor encontrado. Linea 0 = hallazgo por nombre de archivo.
Codigos de salida: 0 sin hallazgos, 1 con hallazgos, 2 error de uso o de lectura.
Lee UTF-8 y UTF-16, de cualquier tamaño. Los binarios se omiten con un aviso en stderr.
Las carpetas .git, node_modules, .venv, venv y __pycache__ no se recorren.
"""
import argparse
import os
import re
import sys

CARPETAS_OMITIDAS = {".git", "node_modules", ".venv", "venv", "__pycache__"}
SUFIJOS_PLANTILLA = (".example", ".ejemplo", ".sample", ".plantilla", ".template")

REGLAS_CREDENCIALES = [
    ("token-github", re.compile(r"\bgh[pousr]_[A-Za-z0-9]{36,}\b")),
    ("token-github-fino", re.compile(r"\bgithub_pat_[A-Za-z0-9_]{22,}\b")),
    ("token-npm", re.compile(r"\bnpm_[A-Za-z0-9]{36}")),
    ("token-gitlab", re.compile(r"\bglpat-[A-Za-z0-9_\-]{20,}\b")),
    ("clave-aws", re.compile(r"\b(?:AKIA|ASIA)[0-9A-Z]{16}\b")),
    ("clave-google", re.compile(r"\bAIza[0-9A-Za-z_\-]{35}\b")),
    ("token-slack", re.compile(r"\bxox[abprs]-[0-9A-Za-z\-]{10,}")),
    ("clave-stripe", re.compile(r"\b(?:sk|rk)_live_[0-9A-Za-z]{16,}\b")),
    ("clave-tipo-openai", re.compile(r"\bsk-[A-Za-z0-9_\-]{20,}")),
    ("clave-privada", re.compile(r"-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY")),
    ("jwt", re.compile(r"\beyJ[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}")),
    ("cabecera-autorizacion", re.compile(
        r"(?i)authorization\s*[:=]\s*['\"]?(?:bearer|basic)\s+[A-Za-z0-9._~+/=\-]{12,}")),
    ("credenciales-en-url", re.compile(r"\b[a-z][a-z0-9+.\-]*://[^\s/:@'\"]+:[^\s/@'\"]+@")),
    ("asignacion-secreta", re.compile(
        r"(?i)\b(?:password|passwd|contrase(?:ñ|n)a|secret|client_secret|api[_-]?key|token)\b"
        r"\s*[:=]\s*['\"][^'\"\s]{8,}['\"]")),
]

REGLAS_PERSONALES = [
    ("correo", re.compile(r"\b[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}\b")),
    ("iban-espanol", re.compile(r"\bES\d{22}\b")),
    ("nif-o-dni", re.compile(r"\b\d{8}[A-Z]\b")),
    ("ruta-de-usuario", re.compile(r"(?i)(?:[A-Z]:\\Users\\|/home/|/Users/)[^\\/\s'\"]+")),
]

NOMBRES_SENSIBLES = [
    (re.compile(r"^\.env(\..+)?$"), "archivo-de-entorno"),
    (re.compile(r"\.(?:pem|key|p12|pfx|kdbx)$", re.I), "clave-o-certificado"),
    (re.compile(r"^id_(?:rsa|dsa|ecdsa|ed25519)$"), "clave-ssh"),
    (re.compile(r"\.(?:sqlite3?|db|dump|bak)$", re.I), "base-o-respaldo"),
    (re.compile(r"credenciales?.*\.json$", re.I), "credenciales-json"),
]


def recorrer(ruta, errores):
    if os.path.isfile(ruta):
        yield ruta
        return

    def al_fallar(e):
        errores.append(e)
        print(f"error: no se pudo recorrer {e.filename}: {e.strerror}", file=sys.stderr)

    for raiz, carpetas, archivos in os.walk(ruta, onerror=al_fallar):
        carpetas[:] = sorted(c for c in carpetas if c not in CARPETAS_OMITIDAS)
        for nombre in sorted(archivos):
            yield os.path.join(raiz, nombre)


def revisar_nombre(ruta, hallazgos):
    nombre = os.path.basename(ruta)
    if nombre.lower().endswith(SUFIJOS_PLANTILLA):
        return
    for patron, regla in NOMBRES_SENSIBLES:
        if patron.search(nombre):
            hallazgos.append((ruta, 0, regla))
            return


def codificacion_de(inicio):
    """UTF-16 (con marca o sin ella), UTF-8, o None si es binario."""
    if inicio.startswith((b"\xff\xfe", b"\xfe\xff")):
        return "utf-16"
    if b"\x00" not in inicio:
        return "utf-8"
    mitad = len(inicio) // 2
    for desde, codificacion in ((1, "utf-16-le"), (0, "utf-16-be")):
        if mitad and inicio[desde::2].count(0) > mitad * 0.8 and inicio[1 - desde::2].count(0) < mitad * 0.1:
            return codificacion
    return None


def revisar_contenido(ruta, reglas, hallazgos):
    """Devuelve None si el contenido se reviso, o el motivo por el que se omitio."""
    with open(ruta, "rb") as f:
        inicio = f.read(8192)
    codificacion = codificacion_de(inicio)
    if codificacion is None:
        return "binario"
    with open(ruta, encoding=codificacion, errors="replace", newline="\n") as f:
        for numero, linea in enumerate(f, 1):
            for regla, patron in reglas:
                if patron.search(linea):
                    hallazgos.append((ruta, numero, regla))
    return None


def main(argv=None):
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    parser = argparse.ArgumentParser(
        description="Busca secretos y datos sensibles. Nunca muestra el valor encontrado.")
    parser.add_argument("rutas", nargs="+", help="archivos o carpetas a revisar")
    parser.add_argument("--datos-personales", action="store_true",
                        help="anade correos, IBAN, NIF y rutas de usuario")
    args = parser.parse_args(argv)

    for ruta in args.rutas:
        if not os.path.exists(ruta):
            print(f"error: no existe: {ruta}", file=sys.stderr)
            return 2

    reglas = REGLAS_CREDENCIALES + (REGLAS_PERSONALES if args.datos_personales else [])
    hallazgos, revisados, errores = [], 0, []
    for raiz in args.rutas:
        for ruta in recorrer(raiz, errores):
            revisar_nombre(ruta, hallazgos)
            try:
                motivo = revisar_contenido(ruta, reglas, hallazgos)
            except OSError as e:
                print(f"error: no se pudo leer {ruta}: {e.strerror}", file=sys.stderr)
                errores.append(e)
                continue
            if motivo:
                print(f"aviso: omitido ({motivo}): {ruta}", file=sys.stderr)
            else:
                revisados += 1

    for ruta, numero, regla in hallazgos:
        print(f"{ruta}:{numero}: {regla}")
    print(f"revisados: {revisados}; hallazgos: {len(hallazgos)}; errores: {len(errores)}",
          file=sys.stderr)
    if errores:
        return 2
    return 1 if hallazgos else 0


if __name__ == "__main__":
    sys.exit(main())
