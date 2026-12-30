---
name: configurar-hooks-y-permisos-por-herramienta
description: Usar cuando hay que poner una garantía mecánica en Claude Code o agy, o llevar permisos y ganchos de una a otra. Frases típicas, que la IA no pueda tocar el .env, cómo bloqueo este comando en agy.
---

# Hooks y permisos en las dos herramientas

La regla `seguridad` y regla `seguridad` dicen QUÉ no se toca; aquí el CÓMO de que la herramienta lo impida. Una instrucción en prosa se puede ignorar; un permiso o un hook, no. Todo lo de agy sale de su documentación oficial consultada el 2026-12-03 y **no se probó con la herramienta instalada**: se comprueba con sus comandos de inspección antes de fiarse.

## Qué decide la garantía
1. **Permiso de lectura y escritura sobre rutas** (`.env`, claves, carpetas protegidas): el mecanismo nativo de cada herramienta, tabla de abajo.
2. **Permiso de comandos** (`git push --force`, borrados): lista de denegación; el texto del comando no es una frontera de seguridad, así que lo crítico va además en un hook o en el entorno aislado.
3. **Hook** cuando hay que mirar el contenido de la llamada (bloquear una escritura en una ruta, avisar una vez por área). Salida del hook: ver tabla.

## Tabla de equivalencias
| Qué | Claude Code | agy |
|---|---|---|
| Dónde | `settings.json` (`permissions`, `hooks`) | `settings.json` de usuario para permisos; `hooks.json` para hooks |
| Sintaxis de denegar | `Bash(rm -rf *)`, `Read(./.env)` | `command(rm -rf *)`, `read_file(./.env)` |
| Orden de evaluación | deny, luego ask, luego allow | deny, luego ask, luego allow |
| Eventos de hook | `PreToolUse`, `PostToolUse`, `SubagentStop`, `Stop` y más | `SessionStart`, `PreToolUse`, `PostToolUse`, `PreInvocation`, `PostInvocation`, `Stop` |
| Bloquear desde un hook | salir con código 2 | no confirmado: verificar con `/hooks` |
| Ver lo cargado | `/permissions`, `/hooks` | `/permissions`, `/hooks` |
| Aislamiento | sandbox de la herramienta | `enableTerminalSandbox` o `--sandbox` |

## Pasos
1. **Escribir qué se protege y por qué** (rutas, comandos, secretos) en una lista breve; la regla `seguridad` ya trae el lugar de la lista vigente.
2. **Elegir el mecanismo** con la sección anterior: rutas y comandos → permiso; contenido de la llamada → hook.
3. **Escribir primero la prueba**: un caso que debe bloquearse y uno que debe pasar (por ejemplo, leer un archivo permitido). Sin ese par no se da por hecho que protege.
4. **Escribir el permiso o el hook** en el archivo de la herramienta. Un hook de aviso devuelve su texto como contexto, no como decisión de permiso (regla `piezas-propias`).
5. **Ejecutar la prueba** con la herramienta y con el hook invocado a mano (entrada simulada por la entrada estándar, comprobar el código de salida).
6. **Registrar** qué se cambió y cómo estaba antes si el archivo es de ajustes del kit (`settings.json` pide aviso y registro previos).

## Si falla o falta algo
- La herramienta no muestra lo cargado: usar su registro de depuración o probar el caso bloqueado; no suponer que protege.
- Una sintaxis de otra herramienta no se acepta o se ignora sin aviso (agy descarta una regla mal formada sin avisar): comprobar con el comando de inspección.
- La herramienta no tiene el mecanismo: dejar la restricción escrita en el cuerpo del rol, y decir que la garantía es más débil.

## Cuándo NO usar
- Para decidir QUÉ proteger: eso lo dice regla `seguridad` o el usuario.
- Para ampliar permisos: configurar no concede nada nuevo; el sí del usuario sigue siendo necesario.
- Para tocar `settings.json` del kit sin avisar: se guarda cómo estaba y se avisa.

## Excusas → realidad
| Excusa | Realidad |
|---|---|
| "Ya está escrito en las reglas" | Una regla en prosa se puede saltar; lo que siempre debe cumplirse va en un permiso o un hook. |
| "La sintaxis de Claude Code también vale en agy" | agy usa `command(...)` y `read_file(...)`; una sintaxis ajena se ignora y no protege. |
| "Bloqueo el texto del comando y listo" | El texto no es una frontera: se puede escribir el mismo efecto de otra forma. Va además en un hook o en un aislamiento. |
| "Lo configuré, debe funcionar" | Sin el par bloqueado/permitido ejecutado, no se sabe si protege. |

## Errores comunes
- Dejar un permiso demasiado amplio («permitir todo el directorio») para que el hook no estorbe.
- Un hook que falla en silencio y deja pasar todo.
- Olvidar la ruta global frente a la del proyecto: la precedencia entre ajustes de usuario y de proyecto no está confirmada en agy.

## Verificación
- El caso bloqueado queda bloqueado y el permitido pasa, con la salida a la vista.
- Contraprueba: quitar la regla y comprobar que el caso bloqueado ahora pasa; si no pasa, la prueba no mide nada.
- Se dijo qué quedó **sin verificar** en cada herramienta (hoy, todo en agy).

## Qué se ajusta por proyecto
- La lista de rutas y comandos protegidos y dónde vive.
- Qué eventos de hook se usan y cuál es el tiempo máximo de cada uno.
- Si el entorno tiene sandbox disponible (en Windows, agy lo exige con una versión reciente del sistema).
