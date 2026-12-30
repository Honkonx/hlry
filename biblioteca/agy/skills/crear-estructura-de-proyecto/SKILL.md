---
name: crear-estructura-de-proyecto
description: Usar cuando se crea un proyecto nuevo y hay que montar sus archivos de la raíz y sus carpetas según el tipo de proyecto, con la memoria, la documentación y las instrucciones para la IA ya preparadas.
---

# Crear la estructura de un proyecto

La regla dice dónde va cada cosa (`memoria-del-proyecto`, `docs-organizacion-y-fechada`, `bitacora-humana`); esta skill monta ese esqueleto de una vez y solo con lo que el proyecto necesita. No todo proyecto lleva todas las carpetas.

## 1. Preguntar el tipo (una vez)
Si no se sabe, una pregunta con la opción recomendada: ¿aplicación con servidor y pantalla, librería o paquete, juego, herramienta de línea de comandos, solo documentación o solo scripts? Con la respuesta se elige la fila de la tabla.

## 2. Qué lleva cada tipo
| Elemento | Siempre | App (back + front) | Librería | Juego | CLI | Documentación | Scripts |
|---|---|---|---|---|---|---|---|
| Raíz: `README.md`, `AGENTS.md` o `CLAUDE.md`, `.gitignore`, `ROADMAP.md` | sí | | | | | | |
| `.memory/` (memoria del agente y del proyecto) | sí | | | | | | |
| `docs/` con `index.md`, `changelog.md`, `humano/index.md`, `decisiones/`, `planes/` | sí | | | | | | |
| `referencias/` (material de solo lectura) | si se usa material ajeno | | | | | | |
| `backend/` | | sí | | | | | |
| `frontend/` | | sí | | | | | |
| `src/` | | | sí | sí | sí | | |
| `tests/` | | sí | sí | sí | sí | | |
| `examples/` | | | sí | | sí | | |
| `scripts/` | si hay tareas repetibles | sí | | | | | sí |
| `assets/` | | | | sí | | | |

Los tipos distintos pueden mezclarse (una librería con ejemplos y scripts). Lo que no aplique, no se crea: una carpeta vacía engaña.

## 3. Montarla
`python scripts/crear_estructura.py <carpeta-destino> --tipo <app|libreria|juego|cli|docs|scripts> [--nombre "Nombre"] [--dry-run]`
- Con `--dry-run` solo lista lo que crearía. Nunca sobrescribe un archivo que ya exista (lo dice y sigue).
- Crea los archivos de la raíz con su plantilla corta, `.memory/` con sus cinco archivos y `docs/` con sus índices.
- Después: rellenar `README.md` con lo cierto (qué es, cómo se arranca), la sección «Qué se ajusta por proyecto» de las reglas que se copien, y registrar la estructura en `.memory/PROJECT_STATE.md`.

## 4. Dónde va cada cosa a partir de aquí
- Memoria durable (agente y general): `.memory/`, en la raíz.
- Lo que dijo el usuario, con su interpretación: `docs/humano/` (un archivo por lote de 6 a 9 mensajes).
- Registro de cambios: `docs/changelog.md`. Hoja de ruta: `ROADMAP.md`. Instrucciones para la IA: `AGENTS.md` (y `CLAUDE.md` si la herramienta lo lee).
- Al terminar cada tarea o tanda: se actualizan documentación y memoria; en un repositorio privado se hace commit y push; en uno público se pregunta antes (`distinguir-repo-privado-y-publico`).

## Cuándo NO usar
- Para reordenar la documentación de un proyecto que ya existe: es `organizar-docs`.
- Para crear solo la memoria: es `memoria-del-proyecto`.

## Excusas → realidad
| Excusa | Realidad |
|---|---|
| "Creo todas las carpetas por si acaso" | Una carpeta sin uso engaña; solo las del tipo. |
| "La estructura se arregla después" | Después ya hay archivos sueltos y rutas escritas en los documentos. |

## Errores comunes
- Meter `README.md` o `index.md` dentro de carpetas que se empaquetan tal cual.
- Olvidar `.gitignore` para archivos de entorno y carpetas de memoria sensibles.
- Dejar el `README.md` con texto de plantilla sin rellenar.

## Verificación
- `--dry-run` primero, y después la lista de lo creado coincide con la fila del tipo.
- El validador `verificar_memoria.py` de la skill `memoria-del-proyecto`, pasado a `<destino>/.memory`, da OK.
- Ningún archivo existente fue sobrescrito.

## Qué se ajusta por proyecto
- El tipo y las carpetas propias de su stack (`src`, `examples`, `assets`, `migrations`…).
- Los nombres de la carpeta de referencias y de la de instrucciones de la IA.
