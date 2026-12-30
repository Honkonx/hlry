---
name: planificar
description: Usar cuando toque armar junto a la persona el archivo .hlry/plan.json, si escribe /hlry nuevo o quiere dejar trabajo largo en marcha sobre software, juegos, libros o estudios.
---

# Preparar el plan de hlry

hlry solo da por hecho lo que sus comprobaciones demuestran. El plan se construye hablando.

## Ajustes, una sola vez
- `hlry kit .` anota si el proyecto usa kit-agents; si lo usa, respeta sus normas.
- `hlry modelos .` enseña el modelo de los subagentes. Para cambiarlo: `hlry modelos . sonnet`, `haiku` o `no-tocar` (`--global`, en todos los proyectos), solo si la persona lo quiere.
- `hlry git .` enseña qué hará al cerrar un goal; sin elegir, pide a la persona que lo elija en `/hlry config` (`git`); tú no lo cambias.
- `hlry config . --una-vez` enseña el resto de ajustes.

## Entender
1. Lee instrucciones, documentos, código, historial y lo ya hablado.
2. Resume en pocas líneas de qué va, cómo está y qué falta. Si aún es borroso, skill `definir`.
3. En `${CLAUDE_PLUGIN_ROOT}/kit/tipos.json` hay, por tipo de proyecto, preguntas, capas y formas de comprobar.
4. Si ya hay un plan con casillas, `hlry importar . <plan.md>` hace un borrador en `hlry-borrador/`: complétalo poniendo en cada casilla una prueba todavía en rojo.

## Preguntar
- De una en una, con opciones y recomendación. Tantas como hagan falta, ninguna de relleno.
- Escribe cada respuesta en `.hlry/definicion.md` antes de seguir.
- Antes de proponer goals pregunta aparte si ya está o quiere añadir algo.
- Lo que des por hecho sin oírlo va en `supuestos`. Si cambia coste, alcance o seguridad, pregúntalo.

## Proponer
Enseña la lista y ajústala: cuántos goals, orden, dependencias y qué no podrá juzgar un programa.

- `"tipo": "plan"`: corto y claro, hasta unas 10 tareas; hlry las entrega una a una.
- `"tipo": "goal"`: horas de trabajo, hasta unas 70; exige `fueraDeAlcance` y `bloqueo` (cuándo parar y qué contar). Ante la duda, plan.

Acuerda también: `"flujo": {"motor": "goal" o "casillas", "encadenar": "seguido", "preguntar" o "parar", "preguntas": "anotar" o "permitir"}` y, si la IA puede añadir goals, `"continuacion": {"maxGoals": N}`, avisando de que correrán sin que nadie los lea.

## Escribir
Capas y áreas en `.hlry/mapa.json`: `{"capas":[{"id","nombre","areas":[{"id","nombre","skills":[]}]}]}`.

El plan, en `.hlry/plan.json`:
```json
{
  "objetivo": "…",
  "supuestos": ["…"],
  "limites": { "intentos": 3, "minutosPorTurno": 30, "horasTotales": 8, "usoMaximo": 90 },
  "goals": [
    { "id": "G1", "titulo": "…", "tipo": "goal",
      "contexto": "…", "restricciones": ["…"], "fueraDeAlcance": ["…"], "bloqueo": "…",
      "revision": ["criterio que se responde con una cita"],
      "tareas": [
        { "id": "T1", "titulo": "…", "area": "…",
          "instruccion": "completa: quien la haga no vio esta charla",
          "comprobacion": [{ "cmd": ["node", "--test", "tests/x.test.js"] }],
          "protege": ["tests/x.test.js"] } ] } ]
}
```
`cmd` es una lista sin shell, con el gestor del proyecto. Pon `depende` solo si hace falta (si un goal necesita solo algunas tareas de otro, nómbralas en el `depende` de sus tareas: así corre aunque lo demás quede a medias) y en `archivos` las pruebas que la tarea deba cambiar. Para trabajar en copia aparte: `"git": {"rama": "hlry/nombre", "aislar": true}`. Las comprobaciones se piensan con la skill `escribir-comprobaciones`.

## Entregar
`hlry validar . --explicar` y corrige. Si es largo, skill `revisar-plan`. Termina diciendo que lo apruebe con `/hlry aprobar` y lo lance con `/hlry empezar`. Tú no apruebas, no lanzas ni empiezas. En agy, si pide ejecutarlo y el ajuste control está encendido: `hlry pedir lanzar`.
