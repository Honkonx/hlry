---
name: crear-regla-universal
description: Usar cuando hay que crear una regla universal nueva para el kit (o reescribir una existente) con la plantilla estándar, 25 a 70 líneas, enlaces solo a reglas que existen, validada y registrada en el inventario de reglas.
---

# Crear una regla universal

El kit exige que toda pieza nueva se escribe en la fuente, es neutra y se registra; esta skill dice **cómo** se escribe una regla. Una regla dice **qué** se cumple; el **cómo** paso a paso es una skill que la enlaza (ver `crear-skill`).

## 1. Decidir si es regla y si es universal
- Es regla si es una obligación o prohibición que debe cumplirse siempre en una situación reconocible. Si es un procedimiento, es una skill; si es un rol de trabajo, es un agente.
- Es universal si sirve en cualquier proyecto sin editarla. Si solo vale para un stack, es un **módulo** (`stack-<x>`). Si depende de un dominio o cliente, es **local**: no entra al kit.
- Una regla se lee en cada sesión y gasta contexto siempre. Si solo importa de vez en cuando, es una skill; si solo importa al tocar ciertos archivos, se limita a ellos (sección 4).
- Si de verdad no puede fallar (borrar, publicar, secretos), el texto no basta: añade además un permiso o un hook.
- Comprueba que no exista ya: busca el tema en `rules/` y en su inventario, si lo hay. Si existe, se amplía esa regla, no se crea otra.

## 2. Escribirla con la plantilla
1. Copia `references/plantilla-regla.md` a `rules/<nombre-en-kebab-case>.md`.
2. Título: la obligación en una frase. Línea `Aplica a:` con las reglas relacionadas como `nombre`.
3. Párrafo inicial: qué se cumple, en dos o tres frases.
4. `Por qué`: el daño real que evita (un hecho, no una opinión).
5. `Cómo se aplica`: viñetas verificables, en imperativo; agrupa con negritas si son más de seis.
6. `Ejemplos`: pares No / Sí con casos concretos y neutros.
7. `Qué se ajusta por proyecto`: lo que cada proyecto debe rellenar (rutas, comandos, listas, límites).

## 3. Qué va y qué NO va
- **Va:** la obligación, su motivo, pasos comprobables, ejemplos neutros, el punto de ajuste por proyecto.
- **No va:** nombres de proyectos, clientes o personas; rutas de usuario; cuentas, claves o datos reales; comandos específicos de un solo proyecto; la historia de cómo se descubrió (se resume en `Por qué` sin nombres); el procedimiento largo (va en una skill).

## 4. Medidas y enlaces
- Entre **25 y 70 líneas**. Si pasa de 70, divide: lo esencial en la regla, el procedimiento en una skill.
- **Cómo se carga, según la herramienta:**
  - Claude Code: sin frontmatter se carga siempre; con `paths:` (globs) solo al leer o editar un archivo que coincide. Un cambio hecho por la terminal no la activa: lo que deba valer ahí, sin `paths:`.
  - Antigravity / agy: frontmatter obligatorio con `trigger` (`always_on`, `model_decision` con `description`, `glob` con `globs`, o `manual`); sin él la regla se descarta sin aviso. Máximo 24.000 bytes por archivo y solo se leen los `.md` directos de la carpeta.
- Instrucciones comprobables ("ejecuta las pruebas antes del commit", no "prueba bien") y sin contradecir otra regla: si chocan, el modelo puede seguir cualquiera.
- Enlaces `x` solo a reglas que existen en `rules/` (compruébalo con `ls rules/`). Una regla universal no enlaza reglas locales.

## 5. Validar y registrar
1. Cuenta líneas: `wc -l rules/<nombre>.md` (25 a 70).
2. Valida con la herramienta del proyecto, si la tiene, y corrige lo que marque (enlaces rotos, secciones, fugas de nombres).
3. Busca fugas a mano: `grep -n -i "<nombre de proyecto>" rules/<nombre>.md` y rutas de usuario.
4. Si el proyecto lleva un inventario de reglas, añade UNA fila (ID siguiente, regla, qué cubre, acción, tipo `core` o `modulo: x`, estado) y, si es core, a la lista del `README.md` del kit.
5. Si la regla pide una skill de procedimiento, anótala en el inventario de skills, si lo hay.
6. Si el proyecto genera copias desde una fuente, regenéralas y comprueba que no queden diferencias.

## Cuándo NO usar
- Si es un procedimiento con pasos, scripts o plantillas: es una skill, y la regla solo la enlaza (secciones 1 y 4).
- Si solo vale para un stack: es un módulo con prefijo `stack-`, no una regla universal (sección 1).
- Si el tema ya existe en `rules/` o en su inventario: se amplía esa regla y no se crea otra (paso 1).

## Excusas → realidad
| Excusa | Realidad |
|---|---|
| "Meto el procedimiento entero en la regla, así queda todo junto" | Si pasa de 70 líneas se divide: lo esencial queda en la regla y el procedimiento va a una skill (sección 4). |
| "Enlazo mi regla local, así queda completa" | Una regla universal no enlaza reglas locales; los enlaces solo van a reglas que existen en `rules/` (sección 4). |
| "Con el validador en verde, la regla está terminada" | El validador revisa enlaces y fugas; la entrega la declara el usuario (regla `verificar`). |
| "No pongo 'Qué se ajusta por proyecto', la regla es obvia" | Sin esa sección la regla no es copiable entre proyectos (sección 2, paso 7). |

## Errores comunes
- Meter el procedimiento entero en la regla (se pasa de 70 líneas).
- Enlazar a una regla que solo existe en un proyecto.
- Ejemplos con datos reales o nombres propios.
- Olvidar `Qué se ajusta por proyecto`: sin él la regla no es copiable.
- Registrar en el README pero no en el inventario (o al revés).
- Dar la regla por entregada porque el validador pasa: lo declara el usuario (regla `verificar`).
