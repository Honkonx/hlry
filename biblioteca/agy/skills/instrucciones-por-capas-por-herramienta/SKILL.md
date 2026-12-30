---
name: instrucciones-por-capas-por-herramienta
description: Usar cuando hay que escribir u ordenar las instrucciones que la IA carga siempre, para que sirvan a Claude Code y agy, por capas de carpeta y sin duplicar. Frases típicas, el AGENTS.md y el CLAUDE.md dicen cosas distintas.
---

# Instrucciones por capas en las dos herramientas

La regla `memoria` y regla `piezas-propias` dicen QUÉ se carga y cuándo; aquí el CÓMO cada herramienta lo lee. Sobre agy se cita su documentación (2026-12-03), sin probar con ella instalada.

## Qué carga cada una
| Capa | Claude Code | agy |
|---|---|---|
| Instrucciones del proyecto | `CLAUDE.md` (o `.claude/CLAUDE.md`); si falta, lee `AGENTS.md` en versiones recientes | `AGENTS.md` o `GEMINI.md` en la raíz o en `.agents/`, sin frontmatter |
| Reglas en archivos | `.claude/rules/*.md`; solo `paths` se lee del frontmatter; sin `paths` cargan al empezar | `.agents/rules/*.md` **con frontmatter obligatorio** (`trigger`: `always_on`, `model_decision`, `glob`, `manual`); sin él se descartan sin aviso; 24.000 bytes por archivo |
| Por carpeta | `CLAUDE.md` anidado se carga al entrar | reglas con `glob` |
| Personal | `~/.claude/CLAUDE.md`, `CLAUDE.local.md` | `~/.gemini/config/` |
| Importar otro archivo | `@archivo` (hasta 4 saltos) | no documentado |

## Pasos
1. **Una sola fuente de texto**: las reglas completas viven en una carpeta (`rules/`); lo demás las resume o enlaza. Nunca se copia el mismo párrafo en tres archivos.
2. **Decidir qué es permanente**: conducta y seguridad van siempre; lo de un área (docs, stack) solo se carga al tocar sus archivos (`paths` en Claude Code, `glob` en agy).
3. **Escribir el archivo de la herramienta** con la tabla: en agy, cada regla con su `trigger`.
4. **Mantener corto**: `CLAUDE.md` por debajo de unas 200 líneas, `AGENTS.md` por debajo del tope, descripciones de regla de una línea.
5. **Comprobar qué se cargó** con el comando de la herramienta (`/memory` o `/context` en Claude Code, `/config` o el listado de reglas en agy) y comparar con lo esperado.
6. **Dejar dicho** en el archivo de cada herramienta que existe la fuente completa y dónde.

## Si falla o falta algo
- Una regla de agy no se aplica: casi siempre falta el frontmatter o el `trigger` es desconocido.
- Dos herramientas leen el mismo archivo (Claude Code puede leer `AGENTS.md`): evitar que digan cosas distintas; el específico de una herramienta va en su archivo.

## Cuándo NO usar
- Para crear una regla nueva del kit: es `crear-regla-universal`.
- Para decidir qué va a la memoria durable del proyecto: es la skill `memoria-del-proyecto`.
- Para garantías que deben cumplirse siempre: eso es un permiso o un hook (ver `configurar-hooks-y-permisos-por-herramienta`).

## Excusas → realidad
| Excusa | Realidad |
|---|---|
| "Copio el CLAUDE.md como AGENTS.md" | Se desfasan; uno resume y enlaza la fuente. |
| "Las reglas de agy sin frontmatter se leen igual" | Se descartan sin aviso. |
| "Todo en `always_on` para no perder nada" | Gasta contexto en cada turno; lo de área va por `glob` o `paths`. |

## Errores comunes
- Un `AGENTS.md` que repite todo el texto de las reglas y rebasa el tope.
- Reglas en subcarpetas de `.agents/rules/`: solo se leen los `.md` directos.
- Mezclar instrucciones de una herramienta (comandos, rutas) en el archivo de otra.

## Verificación
- Se lista lo que cada herramienta cargó y coincide con lo esperado (o se dice que no se pudo comprobar).
- Contraprueba: quitar una regla del resumen y ver que deja de aparecer en lo cargado.
- Ningún párrafo está duplicado entre archivos: se busca con una frase característica.

## Qué se ajusta por proyecto
- La carpeta donde viven las reglas completas y cómo se genera el resumen para otras herramientas.
- Qué reglas son siempre y cuáles de área.
- Si el proyecto usa una herramienta más: su archivo de instrucciones y su límite de tamaño.
