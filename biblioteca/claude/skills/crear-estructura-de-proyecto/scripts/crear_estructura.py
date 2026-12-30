#!/usr/bin/env python3
"""Crea la estructura base de un proyecto según su tipo, sin sobrescribir nada."""
import argparse
import sys
from pathlib import Path

BASE_DIRS = ["docs/decisiones", "docs/planes", "docs/humano", ".memory"]
POR_TIPO = {
    "app": ["backend", "frontend", "tests", "scripts"],
    "libreria": ["src", "tests", "examples"],
    "juego": ["src", "assets", "tests"],
    "cli": ["src", "tests", "examples"],
    "docs": [],
    "scripts": ["scripts"],
}


def archivos(nombre: str, tipo: str) -> dict:
    return {
        "README.md": f"# {nombre}\n\nQué es, en una línea.\n\n## Inicio rápido\n\n(cómo se arranca)\n",
        "AGENTS.md": f"# {nombre}: instrucciones para la IA\n\n- Idioma de respuesta y reglas del proyecto.\n- Memoria en `.memory/`; bitácora en `docs/humano/`.\n- Al terminar una tarea: documentación y memoria al día; commit y push solo si el repositorio es privado.\n",
        "ROADMAP.md": f"# Hoja de ruta de {nombre}\n\n| Etapa | Qué | Estado |\n|---|---|---|\n",
        ".gitignore": ".env\n.env.*\n*.pem\n*.key\n__pycache__/\nnode_modules/\n",
        "docs/index.md": "# Documentación\n\nÍndice de los documentos, con su fecha.\n",
        "docs/changelog.md": "# Registro de cambios\n\nUna entrada por ronda: fecha, qué cambió, cómo se verificó y qué quedó sin verificar.\n",
        "docs/humano/index.md": "# Bitácora humana\n\nLotes de 6 a 9 mensajes del usuario, con cita textual e interpretación. El último de la lista es el abierto.\n",
        ".memory/README.md": "# Memoria del proyecto\n\nÍndice de contexto; enlaza a los documentos, no los copia.\n",
        ".memory/PROJECT_STATE.md": "# Estado del proyecto\n\n## Para retomar\n\n(5 a 10 líneas)\n",
        ".memory/decisiones.md": "# Decisiones\n",
        ".memory/lecciones.md": "# Lecciones\n",
        ".memory/preferencias.md": "# Preferencias\n",
    }


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("destino")
    ap.add_argument("--tipo", required=True, choices=sorted(POR_TIPO))
    ap.add_argument("--nombre", default=None)
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    dest = Path(a.destino)
    nombre = a.nombre or dest.resolve().name
    dirs = BASE_DIRS + POR_TIPO[a.tipo]
    creados, saltados = [], []
    for d in dirs:
        if not (dest / d).exists():
            creados.append(d + "/")
            if not a.dry_run:
                (dest / d).mkdir(parents=True, exist_ok=True)
    for rel, texto in archivos(nombre, a.tipo).items():
        p = dest / rel
        if p.exists():
            saltados.append(rel)
            continue
        creados.append(rel)
        if not a.dry_run:
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(texto, encoding="utf-8", newline="\n")
    print(("[dry-run] " if a.dry_run else "") + f"crea {len(creados)}, ya existían {len(saltados)}")
    for c in creados:
        print("  +", c)
    for s in saltados:
        print("  = (no se toca)", s)
    return 0


if __name__ == "__main__":
    sys.exit(main())
