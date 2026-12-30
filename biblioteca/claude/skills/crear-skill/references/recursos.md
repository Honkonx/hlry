# Cuándo una skill lleva `references/`, `scripts/` o `assets/`

Lo normal es un solo `SKILL.md`. Se añade una carpeta solo por uno de estos motivos.

| Carpeta | Ponla si | No la pongas si | Qué escribir en `SKILL.md` |
|---|---|---|---|
| `references/` | hay detalle que solo se usa en algunos casos (esquemas, tablas, una guía por variante) o el cuerpo pasaría de 250 líneas | se lee siempre | cuándo abrir cada archivo |
| `scripts/` | la misma operación se reescribe en cada uso o debe salir igual siempre | es un comando de una línea | si se ejecuta o se lee |
| `assets/` | un archivo se copia o rellena en la salida (plantilla, esquema, imagen) | es un ejemplo para aprender | cuándo cargarlo |

## Comunes
- Un solo nivel: `SKILL.md` enlaza cada archivo y un archivo no remite a otro, porque se puede leer a medias.
- Referencia de más de 100 líneas: índice al principio.
- Cada dato en un solo sitio; un archivo que nadie nombra se quita.

## Scripts
- Sin preguntas interactivas y con `--help`.
- Errores que digan qué se esperaba y qué se recibió; resultado por la salida estándar y avisos por la de error.
- Códigos de salida distintos y salida acotada.
- Repetibles sin daño; `--dry-run` si borran o sobrescriben.
- Dependencias declaradas con su versión; sin secretos.
- El script resuelve el error en lugar de dejárselo al modelo, y sus constantes van explicadas.

Antigravity nombra `references/`, `scripts/`, `examples/` y `resources/`; `assets/` es del estándar abierto de skills.
