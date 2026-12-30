<p align="center"><img src=".claude-plugin/icon.png" width="128" alt="logo de hlry"></p>

# hlry

![versión 0.26.2](https://img.shields.io/badge/versi%C3%B3n-0.26.2-0c0c0c?style=flat-square)
![Node 24 o superior](https://img.shields.io/badge/Node-%E2%89%A524-16a34a?style=flat-square&logo=nodedotjs&logoColor=white)
![plugin de Claude Code](https://img.shields.io/badge/Claude%20Code-plugin-3b9ce2?style=flat-square)
![sin dependencias](https://img.shields.io/badge/dependencias-0-16a34a?style=flat-square)
![licencia MIT](https://img.shields.io/badge/licencia-MIT-8a8a8a?style=flat-square)
![fase beta](https://img.shields.io/badge/fase-beta-d4a017?style=flat-square)

**Tu IA trabaja sola sobre un plan que tú apruebas, y una tarea solo se marca hecha cuando una comprobación lo demuestra, no porque ella lo diga.**

Sirve para proyectos de muchas áreas: programas, webs, juegos, libros, investigación, documentación y, en general, cualquier trabajo que se pueda partir en tareas y comprobar.

![Un plan terminado: 10 de 10 tareas, los dos goals cerrados y lo que te toca probar, con el panel de hlry al lado](capturas/panel.png)

> 🧪 **Fase beta:** puede fallar. Dudas, errores y sugerencias, en los [issues](../../issues).

> 🤖 ¿Eres una IA, o quieres que una IA lo instale? Lee **[IA.md](IA.md)**: qué es, cómo se instala, órdenes y modos.

> ⚠️ **La guardia de hlry frena descuidos; no es una barrera de seguridad.** Lee el texto de cada orden y un programa escrito por la IA puede saltársela, incluso para escribir las aprobaciones que hlry guarda en tu carpeta personal. No la dejes trabajar sola sobre datos reales, dinero o servidores.

## Requisitos

| En tu equipo | Para qué | Cómo comprobarlo |
|---|---|---|
| [Node](https://nodejs.org) 24 o superior | todo hlry, incluida la guardia; **sin él no protege** | `node --version` |
| [git](https://git-scm.com) | seguir los cambios de tu proyecto | `git --version` |
| Claude Code reciente (probado con 2.1.357), con sesión iniciada | donde vive el plugin | `claude --version` |
| Windows 10 u 11 | es el único sistema probado | |

| Opcional | Para qué |
|---|---|
| Windows Terminal | `/hlry tablero` y `/hlry config` en otra pestaña |
| Pantalla completa (`/tui fullscreen`) y 110 columnas | ver el panel a un lado; sin ella sale encima de la entrada |

No hay dependencias que descargar. Trabajar gasta la cuota de tu cuenta de Claude.

## Instalar

**Instala solo lo de tu herramienta.**

| Usas | Haz | No hace falta |
|---|---|---|
| Claude Code | el plugin (abajo) o `node instalar.ts --plugin --barra` | nada de agy |
| agy, sin Claude Code | `node instalar.ts --agy` | nada de Claude Code |
| agy, solo en un proyecto | `node instalar.ts` y `hlry instalar <proyecto> --para agy --con-piezas` (crea `.agents/`) | instalar nada global |
| Claude Code, solo en un proyecto | `node src/cli/hlry.ts instalar <proyecto> --lite` (crea `.claude/`) | instalar nada global |

En agy funcionan las mismas órdenes `/hlry`. hlry las contesta sin gastar tokens y agy las pinta como un aviso de error, aunque no lo sean. Para aprobar, `/hlry aprobar` enseña un código y lo repites: `/hlry aprobar si <código>`. No hay panel pequeño ni `/goal`: hlry entrega las tareas él mismo.

### Claude Code

Como plugin, dentro de Claude Code:

```
/plugin marketplace add Honkonx/hlry
/plugin install hlry@hlry
```

Reinicia Claude Code. Con esto tienes `/hlry`, las skills, los agentes y la orden `hlry` para la IA.

### Con la orden `hlry` en tu terminal (opcional)

```
git clone https://github.com/Honkonx/hlry hlry
cd hlry
node instalar.ts --plugin --barra
```

- `--plugin` lo instala en Claude Code para **todos** tus proyectos.
- `--barra` añade una línea de estado con el avance.
- Si dice que `hlry` no está en el PATH, añade la carpeta que te indica.

O díselo a tu IA: «instala hlry siguiendo IA.md». Usa uno de los dos caminos, no ambos.

## El modo recomendado

hlry está diseñado para que la IA trabaje sin preguntar. Ábrela así:

| Herramienta | Modo | Cómo |
|---|---|---|
| Claude Code | `auto` | `claude --permission-mode auto`, o Mayús+Tab hasta `auto`; la orden `hlry` ya abre así |
| agy | permiso total | `agy --dangerously-skip-permissions`; `hlry --agy` abre con menos (`accept-edits`) |

Con el permiso total agy no te pregunta nada, y no está comprobado que la guardia de hlry siga frenando en ese modo: úsalo en proyectos con git y sin datos reales. En `auto`, Claude Code todavía puede parar a preguntar si su revisor niega varias órdenes.

## Qué frena hlry

Con un goal en marcha, la IA trabaja como en un `/goal` normal salvo en cuatro cosas: aprobar o lanzar (y cambiar ajustes), las pruebas protegidas, el estado de hlry y `git push`. Si una prueba protegida cambia por otra vía, hlry lo ve al comprobar y para. Lo que se niega queda, con su orden, en `.hlry/registro.log`.

## Cuando algo no sale

La corrida no se detiene. hlry reintenta mientras haya avance, deja lo que no sale, sigue con lo que no depende de ello y al final le da una segunda vuelta. Un goal que depende de otro a medias corre si lo que necesita de él está hecho. Si el revisor no puede correr (por ejemplo, sin cupo), el goal que pasa sus comprobaciones se cierra como «sin revisar», con el motivo en el informe.

## Usar

Abre Claude Code en la carpeta de tu proyecto (que tenga git) y sigue tres pasos:

| Paso | Escribe | Qué pasa |
|---|---|---|
| 1️⃣ | `/hlry nuevo quiero …` | entiende el proyecto, te pregunta lo que falte y escribe el plan |
| 2️⃣ | `/hlry aprobar` | ves qué se hará y qué órdenes se ejecutarán; dices sí o no |
| 3️⃣ | `/hlry empezar` | trabaja y encadena los goals como acordaron |

![Aprobar y empezar: el primer goal arranca en la misma sesión](capturas/arranque.png)

Mientras trabaja:

| Orden | Para qué |
|---|---|
| `/hlry ayuda` | todas las órdenes y el tutorial en el navegador |
| `/hlry` | panel pequeño (al lado en pantalla completa) |
| `/hlry archivar` | guardar el plan terminado y empezar de cero |
| `/hlry tablero` | panel grande en otra pestaña (Windows Terminal) |
| `/hlry seguir` | continuar con el siguiente goal |
| `/hlry parar` | detener todo |
| `/hlry corregir …` | anotar lo que viste mal al probar; va en el siguiente goal |
| `/hlry modelos` | elegir el modelo de los subagentes |
| `/hlry git` | qué hacer con git al cerrar cada goal: commit y push (solo repos privados), solo commit, o nada |
| `/hlry resumen` | lo hecho y lo que te toca |

`/hlry tablero` enseña el avance en otra pestaña:

![Tablero con el uso del plan, el avance de cada goal y los últimos hechos](capturas/tablero.png)

## Modos

**Tipo de goal** (un mismo plan puede tener los dos):

| Tipo | Para | Cómo corre |
|---|---|---|
| `plan` | algo corto y claro | hlry entrega las tareas una a una |
| `goal` | trabajo largo o técnico, de horas | con `/goal`; exige qué queda fuera y cuándo parar |

**Motor:** `/hlry empezar goal` usa `/goal` de Claude Code; con `/hlry empezar casillas`, hlry entrega las tareas él mismo, sin `/goal`.

**Instalación:**
- **Global** (`node instalar.ts --plugin`): disponible en todos tus proyectos.
- **Lite** (`node src/cli/hlry.ts instalar <proyecto> --lite`): queda dentro de un solo proyecto y no instala nada global.

**Modelo de los subagentes:** si no eliges, hlry pone **Haiku 5.5 en `high`**, que gasta poco. Cámbialo cuando quieras:

| Orden | Qué hace |
|---|---|
| `/hlry modelos sonnet` | Sonnet en `medium`: rinde más (planes Max o superiores) |
| `/hlry modelos haiku` | Haiku en `high` para todos los subagentes |
| `/hlry modelos no-tocar` | hlry no cambia el modelo: lo decide tu Claude Code |
| `/hlry config ayudantes no-tocar` | hlry tampoco dice cuántos subagentes usar (por defecto, hasta 3) |

Sin elegir, se aplica solo a los subagentes genéricos y a los de hlry, y no si ya lo definiste en Claude Code o usas agent-kit.

**Si ya usas [agent-kit](https://github.com/Honkonx/agent-kit)** (kit-agents): hlry lo detecta (`hlry kit .`), respeta sus reglas y no añade las suyas.

**Qué trae el kit:** skills para definir, idear, planificar, escribir comprobaciones, revisar el plan, verificar, depurar, probar, investigar, documentar, delegar y cerrar; cuatro agentes (un investigador y tres revisores); cuatro reglas cortas.

## Biblioteca

`/hlry biblioteca` mira tu proyecto, pregunta lo que no puede deducir y copia a él solo las reglas, skills y agentes que correspondan, los de Claude Code o los de agy. Por defecto, lo esencial; también puedes pedir todo lo relacionado. No pisa nada de lo que ya tengas.

## Ajustes

No hace falta tocar nada. Para cambiarlo, `/hlry config` (en otra pestaña con Windows Terminal) o `/hlry config <ajuste> <valor>`; con `auto` se quita el tuyo.

| Grupo | Ajustes |
|---|---|
| Lo de cada día | `libertad` · `git` · `modelos` · `horas` (8, por corrida) · `uso` (90 %) · `reanudar` · `avisos` |
| Protección | `permiso` · `guardia` · `control` · `permitidos` · `eleccion-git` |
| Aprobación y git | `aprobar` · `rama` · `previos` (no subir lo que ya tenías sin subir) |
| Al terminar cada goal | `documentar` · `memoria` · `revisor` (exigir) |
| Goals | `motor` · `encadenar` · `sesiones` · `preguntas` · `hechos` (saltar los que ya pasan) · `nuevos` · `correr-nuevos` |
| Al planificar | `investigar` (preguntar, sí o no) · `sobrantes` (preguntar por lo que no entró, o solo anotarlo) |
| Tamaño de cada goal | `tareas-min` (10) · `largas-min` (4 largas bastan) · `goal-corto` (juntar, plan o dejar) · `tareas-max` (20, hasta 100) · `tamano`: avisar o exigir |
| Límites | `turnos` (sin tope) · `intentos` (3) · `minutos` (30) · `sinuso` (parar) · `seguidos` (sin tope) |
| IA | `ayudantes`: 0 a 3 o no-tocar |
| Pantalla | `franja` · `panel` (abrirlo al empezar) · `registro` |

**Tres modos.** `/hlry config libertad cuidado`, `normal` o `libre` cambia varios ajustes a la vez. El modo decide qué puede hacer la IA; **con un goal en marcha ninguno se queda esperando**: lo que no se permite se niega, se anota en el informe y el goal sigue.

| | `cuidado` | `normal` (de fábrica) | `libre` |
|---|---|---|---|
| Permiso para trabajar sin preguntar | te lo pregunta antes | se da al lanzar | se da al lanzar |
| Decir "dale" abre la ventana de lanzar | no | sí | sí |
| Qué apruebas | goal a goal | el plan entero | el plan entero |
| Escribir directamente en un protegido desde la terminal | se niega | se niega | pasa y se anota |
| Órdenes que puede pedir un plan | pruebas y compilación | pruebas y compilación | cualquiera |
| Git al cerrar cada goal | commit | lo que elijas | commit y push (repos privados) |
| Sigue solo al liberarse tu límite de uso | no | sí | sí |

En los tres la IA no aprueba ni lanza sin tu sí, y el modo solo lo cambias tú. El permiso queda escrito en `.claude/settings.local.json` de ese proyecto, así que `claude` a secas tampoco preguntará ahí; pasar a `cuidado` lo retira.

Lo que eliges se guarda fuera del proyecto, así que rehacer `.hlry/` no lo borra.

## Goals que crean goals

Por defecto la IA solo hace lo que aprobaste. Si quieres que proponga goals nuevos mientras trabaja:

| Ajuste | Qué decide |
|---|---|
| `/hlry config nuevos 3` | cuántos puede añadir (0: ninguno) |
| `/hlry config correr-nuevos esperar` | esperan tu `/hlry aprobar` (lo normal al activarlos aquí; si el plan ya los permitía, corren) |
| `/hlry config correr-nuevos ejecutar` | corren al terminar los originales, sin que los leas |

Un goal nuevo solo puede usar comprobaciones como las que ya aprobaste, cambiando nombres de archivo.

## Si algo no arranca

`/hlry diagnostico` comprueba Node, git, el plan, el dato de uso y el último error. `/hlry reintentar` vuelve a dejar pendiente lo bloqueado; si el revisor pidió cambios, el goal siguiente los lleva.

`/hlry registro` enseña los últimos pasos y errores (quedan en `.hlry/registro.log`, sin tus mensajes ni claves).

## Más órdenes (terminal)

| Orden | Para qué |
|---|---|
| `hlry` | abrir Claude Code ya con permiso, en sesión nueva o anterior |
| `hlry --agy` | lo mismo con agy (sin probar con la versión actual) |
| `hlry planificar . --idea "…"` | planificar sin abrir Claude Code; deja un borrador en `hlry-borrador/` |
| `hlry adoptar .` | usar el borrador que ya revisaste |
| `hlry aprobar .` y `hlry correr .` | aprobar y trabajar sin sesión abierta (no hace falta: en Claude Code se aprueba con `/hlry aprobar`, sea del tamaño que sea) |
| `hlry estado .` | ver el avance |
| `hlry casillas .` | plan con casillas en `docs/planes/hlry.md` |
| `hlry importar . plan.md` | pasar un plan con casillas tuyo a borrador; completa sus comprobaciones y usa `adoptar` |
| `hlry cola .` | varios planes en orden |
| `hlry mutar .` | ver si las comprobaciones detectan algo |
| `hlry secretos .` | buscar claves en lo preparado en git |
| `hlry detener .` | parar |
| `hlry permisos . --quitar` | retirar los permisos dados |
| `hlry actualizar` · `hlry desinstalar` | mantener o quitar (`--todo` borra también aprobaciones y estados) |

El primer goal pendiente con sus dependencias cerradas es el que corre. Cada proyecto tiene un plan, en `.hlry/plan.json`.

## Límites

Léelos antes de dejarlo solo.

- **Las comprobaciones ejecutan código con tus permisos.** Úsalo en proyectos propios y revisa lo que apruebas.
- **La protección no es total.** hlry niega a la IA aprobar y lanzar leyendo cada orden, y vigila las pruebas y su estado. Frena descuidos y atajos; un programa escrito a propósito puede saltarla.
- **agy (Antigravity): las órdenes `/hlry` se probaron en agy 1.6.4; un plan entero de principio a fin, todavía no con esta versión.** Si un gancho de agy falla, agy deja pasar la orden. Codex no está probado.
- **Solo se ha probado en Windows** y en proyectos pequeños; no en corridas de muchas horas.
- Gasta tu cuota de Claude. Los topes de intentos y horas van en el plan.

## Pruebas

```
node --test "tests/**/*.test.ts"
```

No hay que instalar dependencias. Se han pasado solo en Windows.

## Dudas, errores y sugerencias

Abre un [issue](../../issues). Para un error ayudan la salida de `/hlry diagnostico` y de `/hlry registro`, qué escribiste y qué esperabas. El registro puede llevar nombres de tus archivos: revísalo antes de pegarlo.

## Licencia

[MIT](LICENSE).
