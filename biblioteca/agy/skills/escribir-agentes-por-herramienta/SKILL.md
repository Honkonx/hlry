---
name: escribir-agentes-por-herramienta
description: Usar cuando hay que escribir un agente que funcione en Claude Code y en agy, o llevarlo de una herramienta a otra, y saber qué campos entiende cada una. Frases típicas, pasa este agente a agy, cómo fijo el modelo del subagente.
---

# Escribir agentes que valen en las dos herramientas

regla `subagentes` dice QUÉ límites tienen los subagentes; aquí el CÓMO se declara cada agente en cada herramienta. Lo de agy sale de su documentación (consultada el 2026-12-03) y no se probó con ella instalada.

## Formato por herramienta
| Campo | Claude Code | agy |
|---|---|---|
| Archivo | `.claude/agents/<n>.md` | `.agents/agents/<n>.md` (la documentación cita también `<n>/agent.md`: verificar) |
| Obligatorios | `name`, `description` | `name`, `description` |
| Herramientas | `tools` y `disallowedTools` | `tools: [read_file, edit_file, write_file, run_command, read_url]` |
| Solo lectura | no dar `Edit` ni `Write`; añadir `disallowedTools` | no poner `edit_file` ni `write_file` |
| Modelo | `model` del frontmatter | `model: inherit` (el modelo lo fija `/model` o los ajustes) |
| Esfuerzo | `effort` | no se fija en el agente |
| Evitar anidar | `disallowedTools: Agent` y límite de profundidad | no hay clave confirmada: va escrito en el cuerpo |
| Cómo se lanza | herramienta de agentes por nombre | `@nombre` o `invoke_subagent`; se ve con `/agents` |

El cuerpo (rol, qué hace, entregable de formato fijo, «no lances otros agentes») es el mismo en las dos; solo cambia la cabecera y los nombres de herramienta del texto (Bash → `run_command` en agy).

## Pasos
1. **Escribir primero el cuerpo** una sola vez: alcance, pasos comprobables, entregable con `CONFIRMADO` y `NO VERIFICADO`, y la línea «No lances otros agentes ni subagentes: trabaja tú directamente».
2. **Elegir el alcance mínimo**: solo lectura salvo que el rol escriba; si escribe, decir en el cuerpo qué carpetas.
3. **Cabecera de cada herramienta** con la tabla anterior; modelo y esfuerzo los fija el perfil vigente del proyecto, no se inventan nombres.
4. **Comprobar el parseo**: `head` del archivo; en agy, que `tools` solo trae nombres de la lista; un nombre mal escrito puede colgar al subagente.
5. **Probar un encargo pequeño** con la herramienta y mirar qué hizo; si no se puede, decir que no se probó.

## Si falla o falta algo
- La herramienta ignora un campo desconocido sin error (Claude Code lo hace): leer su registro de depuración para ver si lo aplicó.
- No hay forma de prohibir el anidamiento por configuración: queda la instrucción en el cuerpo y la verificación del hilo principal.
- El modelo de la cabecera no existe en esa herramienta (por ejemplo, Haiku no existe en agy): usar el equivalente que ofrezca y anotarlo en el perfil.

## Cuándo NO usar
- Para elegir qué roles hacen falta: eso lo decide `delegar-a-subagentes` y la medición de roles.
- Para el proceso de crear un agente universal del kit: es `crear-agente-universal`.
- Para fijar el modelo de un perfil: vive en el archivo de perfiles del proyecto, no en cada agente a mano.

## Excusas → realidad
| Excusa | Realidad |
|---|---|
| "El mismo archivo vale en las dos" | agy exige su propio frontmatter; el mismo `.md` no se carga igual. |
| "Pongo `effort` en el agente de agy" | agy no lo documenta en el agente; se ignora o se rechaza. |
| "Solo lectura porque lo dice el texto" | Donde exista, se impone con el campo (lista de herramientas), no solo con prosa. |

## Errores comunes
- Copiar `tools: Read, Glob, Grep` a agy: los nombres allí son otros y no hay `Glob` ni `Grep`.
- Dar herramientas de escritura a un agente de auditoría.
- Olvidar la línea «no lances otros agentes» donde no hay clave que lo prohíba.

## Verificación
- El archivo de cada herramienta se lee sin error y los campos son los de su tabla.
- El agente de solo lectura intenta una escritura de prueba y no puede (o se dice que no se probó).
- Las dos carpetas dicen lo mismo en el cuerpo: se compara el cuerpo, no el peso del archivo.

## Qué se ajusta por proyecto
- El perfil de modelos y esfuerzo y la carpeta de agentes de cada herramienta.
- La lista de herramientas permitidas por rol.
- Si el proyecto usa una versión de la herramienta que cambia los campos (verificar contra su `/agents` o equivalente).
