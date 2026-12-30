# Guía para una IA: instalar y usar hlry

## Qué es
Un plugin de Claude Code con un programa en TypeScript sin dependencias y un kit (skills, agentes y reglas). La persona aprueba un plan; cada tarea trae una comprobación y solo se marca hecha cuando esa comprobación pasa. El plan vive en `.hlry/plan.json`.

## Instala solo lo de la herramienta que se usa
Pregunta cuál usa la persona, si no está claro, y no toques la otra:
- **Solo Claude Code:** plugin o `node instalar.ts --plugin --barra`. Para un solo proyecto, `--lite` (crea `.claude/`). No crees `.agents/`.
- **Solo agy:** `node instalar.ts --agy` (global), o `node instalar.ts` y `hlry instalar <proyecto> --para agy --con-piezas` (crea `.agents/`; no las dos cosas, o sus ganchos corren dos veces). No instales el plugin de Claude Code ni crees `.claude/`.
- En agy la persona escribe las mismas órdenes `/hlry` y las contesta un gancho: tú no las ejecutas ni las mandas. Para aprobar repite un código (`/hlry aprobar si <código>`).

## Instalar en Claude Code
Lo normal es como plugin (`claude plugin marketplace add Honkonx/hlry` y `claude plugin install hlry@hlry`), **preguntando antes**: es una instalación para toda la cuenta. El clon solo hace falta para tener la orden `hlry` en la terminal de la persona, la línea de estado fija o agy:
1. Comprueba `node --version` (24 o más) y que existan `git` y `claude`.
2. **Pregunta antes** de usar `--plugin` o `--barra`: cambian la configuración global de la persona.
3. Clona y entra: `git clone https://github.com/Honkonx/hlry hlry` y `cd hlry`.
4. Instala: `node instalar.ts --plugin --barra`.
5. Confirma con `hlry version` y pide que reinicie Claude Code.
6. Para un solo proyecto, sin instalar nada global (modo lite): `node src/cli/hlry.ts instalar <proyecto> --lite`.

No hay dependencias que descargar.

## Instalar pidiéndoselo a la IA
En Claude Code, la persona puede escribir: «instala hlry siguiendo IA.md». La IA clona, comprueba las versiones, pregunta por `--plugin` y `--barra`, ejecuta el instalador y pide reiniciar. Después todo se hace con `/hlry` (ajustes y cola incluidos).

## Usar
La persona escribe en Claude Code, en este orden:

| Orden | Quién | Qué hace |
|---|---|---|
| `/hlry nuevo <idea>` | persona | te pide entender el proyecto y escribir el plan |
| `/hlry aprobar` | **solo persona** | aprueba el plan |
| `/hlry empezar` | **solo persona** | lanza el goal que toca |
| `/hlry seguir` · `/hlry parar` | persona | continuar o detener |
| `/hlry corregir <texto>` | **solo persona** | anotar lo que vio mal; entra en el siguiente goal |
| `/hlry` · `/hlry tablero` | persona | ver el avance |
| `/hlry ayuda` | persona | todas las órdenes y el tutorial |

Cuando planifiques:
- Decide si sabes lo bastante; si no, pregunta (skill `planificar`; tipos en `kit/tipos.json`).
- Cada tarea lleva una comprobación que **falla antes de trabajar** y en `protege` los archivos de su prueba.
- `cmd` es una lista de argumentos sin shell, con el gestor que use el proyecto. Para textos, `hlry texto <archivo>`.
- Valida con `hlry validar . --explicar` y termina diciendo que la persona lo apruebe.

Cuando ejecutes:
- **No ejecutes `hlry aprobar` ni `hlry empezar`.**
- No edites `.hlry/`, `~/.hlry` ni las pruebas protegidas: la vigilancia se detiene.
- Con un goal vigilado, termina el turno cuando creas que está: hlry comprueba y te entrega lo siguiente.
- No ejecutes `hlry cola anadir` ni `hlry desinstalar --todo`: son de la persona.
- Si el plan (`continuacion`) o la persona (`config nuevos`) lo permiten, propón con `hlry proponer . goal.json` el trabajo que no entre en tu goal. No cambies esos ajustes.

## Modos
| Qué | Opciones |
|---|---|
| Tipo de goal | `plan` (corto; hlry entrega tareas) · `goal` (largo; con `/goal`, exige `fueraDeAlcance` y `bloqueo`) |
| Motor | `/hlry empezar goal` · `/hlry empezar casillas` |
| Al terminar un goal | `seguido` · `preguntar` · `parar` (`flujo.encadenar`) |
| Instalación | global (`node instalar.ts --plugin`) · lite (`--lite`) |
| Git | `hlry git <proyecto>`; si dice «sin elegir», pide a la persona que elija en `/hlry config`: `subir`, `commit` o `no`; tú no lo cambias. El push lo hace hlry, nunca tú |
| Subagentes | sin elegir, `haiku` en high (lo pone hlry; no preguntes). Si la persona pide otro: `sonnet`, `haiku` o `no-tocar`; cuántos, `hlry config ayudantes` |
| kit-agents | `hlry kit <proyecto>`; si está, mandan sus reglas |

## Límites
- Está en **fase beta**. Dudas, errores y sugerencias van a los issues del repositorio; no abras uno sin que la persona lo pida.
- La protección de aprobar y lanzar **no es total**: lee el texto de cada orden. No la rodees.
- **Codex no está probado** y en agy falta ver un plan entero con esta versión. No prometas lo que no se probó.
- Solo se ha probado en Windows y en proyectos pequeños.
- Las comprobaciones ejecutan código con los permisos de la persona.
