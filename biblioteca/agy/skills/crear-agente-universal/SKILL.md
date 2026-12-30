---
name: crear-agente-universal
description: Usar cuando hay que crear un agente universal nuevo para el kit con el frontmatter estándar (modelo y esfuerzo del ejecutor del perfil vigente, sin lanzar subagentes), solo lectura por defecto y un entregable de formato fijo, o cuando hay que revisar si un agente cumple ese estándar.
---

# Crear un agente universal

La regla `subagentes` fija el marco (máximo 3 en paralelo, sin anidar, el hilo principal verifica) y el kit fija dónde se escribe (una sola fuente) y cómo se registra. Esta skill dice **cómo** se escribe el agente.

## 1. Decidir si hace falta un agente
- Un agente es un **rol** con alcance acotado que se lanza con un prompt de contexto. Si es un procedimiento, es una skill; si es una obligación, es una regla.
- Antes de crear uno, mira si alguno de `agents/` ya cubre el rol (analisis, auditoria, depuracion, correccion, generacion, qa, revisor, investigador, docs-maintainer, planificador...). Si cubre lo esencial, se amplía ese.
- Si el rol lo necesita solo un proyecto, es un agente **local** que extiende al universal; no entra al kit.

## 2. Frontmatter (copiar de `references/plantilla-agente.md`)
- `name:` igual al nombre del archivo, en kebab-case.
- Crear un agente compensa si la salida sería voluminosa, si conviene limitar sus herramientas o si el encargo se puede entregar entero y devuelve un resumen. Si no, se hace en el hilo principal.
- `description:` qué es, qué hace, qué NO hace y cuándo usarlo; es lo que lee el hilo principal para elegirlo.
- `tools:` el mínimo (si se omite queda **sin ninguna**), con los nombres de herramienta de agy (`read_file`, `edit_file`, `write_file`, `run_command`, `read_url`). Solo lectura por defecto: `[read_file, run_command]` (`run_command` solo para lectura o validadores); la búsqueda se hace con `run_command`.
- `mainAgent: false`, `subagent: true`, `model: inherit` y `commandExecutionPolicy: sandbox`. El modelo del ejecutor no va en el agente: lo fija `agy` (`/model`, la clave `orchestrator` de sus ajustes) según el perfil vigente del proyecto.
- Solo lectura: no pongas `edit_file` ni `write_file` en `tools`. Un agente que escribe los añade y declara su alcance en el cuerpo (qué carpetas, qué archivos); nunca lanza subagentes.

## 3. Cuerpo
1. Título y una frase del rol.
2. **Alcance:** qué puede tocar y qué no; `run_command` solo para qué.
3. **Qué hace / qué verifica:** lista numerada, concreta y comprobable.
4. **Reglas del rol:** las trampas típicas de ese rol; nunca imprimir secretos (nombrar el campo, no el valor); no dar nada por terminado.
5. **Entregable de formato fijo:** secciones siempre iguales, con **CONFIRMADO** (con evidencia `archivo:línea` o salida de comando) separado de **NO VERIFICADO**, y la severidad si hay hallazgos.
6. El agente no ve la conversación: el cuerpo dice lo fijo del rol y el encargo lleva todo lo demás. La descripción, corta: todas se cargan para poder elegir.
7. Cierre: "el informe es una afirmación, no un hecho: el hilo principal verifica; el usuario declara terminado".

## 4. Neutralidad
Sin nombres de proyecto, rutas de usuario, cuentas ni datos reales. El contexto del proyecto (rutas, comandos, capas) se pasa en el prompt al invocarlo, no se escribe en el agente.

## 5. Validar y registrar
1. Comprueba el frontmatter: `head -10 agents/<nombre>.md` y que `name` coincida con el archivo.
2. Valida con la herramienta del proyecto, si la tiene; busca fugas con `grep -n -i` de nombres de proyecto y rutas de usuario.
3. Si el proyecto lleva un índice de agentes, añade una fila (agente, si escribe, cuándo copiarlo) y actualiza el conteo.
4. Si el proyecto genera copias desde una fuente, regenéralas y comprueba que no queden diferencias.
5. Prueba el agente con un caso real pequeño y verifica el informe tú mismo; si el runtime no lo resuelve por nombre, no lo lances con otro modelo: reinicia la sesión o hazlo en el hilo principal (regla `subagentes`).

## Cuándo NO usar
- Si el encargo es un procedimiento con pasos o plantillas: es una skill; si es una obligación, es una regla (sección 1).
- Si `agents/` ya cubre el rol: se amplía ese agente y no se crea otro (paso 1).
- Si el rol lo necesita un solo proyecto: es un agente local que extiende al universal y no entra al kit (paso 1).

## Excusas → realidad
| Excusa | Realidad |
|---|---|
| "Le doy `edit_file` y `write_file` por si acaso" | Solo lectura por defecto: se añade solo lo que necesita y el alcance se declara en el cuerpo (sección 2). |
| "Si no lo menciono no lanzará subagentes" | Sin `tools` que limite el agente puede anidar: `agy` documenta un `invoke_subagent` disponible para el agente principal; el agente de apoyo no debe llamarlo (lo dice su cuerpo). |
| "Que el entregable sea libre, 'cuéntame qué viste'" | El informe sale con formato fijo: CONFIRMADO con evidencia separado de NO VERIFICADO (cuerpo, punto 5). |
| "La ruta del proyecto la dejo escrita en el agente, es útil" | Neutralidad: el contexto se pasa en el prompt al invocarlo (sección 4). |

## Errores comunes
- Dar permisos de escritura "por si acaso" (rompe solo lectura por defecto).
- No decir en el cuerpo que el agente no lanza subagentes (permite anidar).
- Entregable libre ("cuéntame qué viste"): el informe sale distinto cada vez y no se puede comparar.
- Meter rutas o comandos de un proyecto dentro del agente.
- Creer el informe del agente sin comprobarlo (regla `verificar`).
