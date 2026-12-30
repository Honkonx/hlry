---
name: plantillas-de-documentacion
description: Usar cuando haya que escribir un documento y no se sabe qué apartados lleva, presentación del proyecto, guía de uso, decisión técnica, guía de operación, registro de cambios o comentarios en el código. Frases como "¿qué documento hace falta?", "plantilla de decisión", "escribe el README" o "guía para operar esto".
---

# Qué documento escribir y con qué apartados

Cada documento responde a una pregunta de quien lo lee. Primero se identifica esa pregunta, después se elige el tipo y se llenan solo los apartados que tienen contenido verificable. Un apartado sin contenido se quita; no se deja como relleno.

## Pasos

1. Identifica quién lee y qué quiere hacer después: usar, decidir, operar, reconstruir un cambio o entender una línea.
2. Elige el tipo con esta tabla:

   | Pregunta del lector | Tipo de documento |
   |---|---|
   | ¿Qué es esto y por dónde empiezo? | Presentación del proyecto |
   | ¿Cómo hago X en esta pantalla o herramienta? | Guía de uso |
   | ¿Por qué se eligió A y no B? | Decisión técnica |
   | ¿Qué hago cuando esto falla? | Guía de operación |
   | ¿Qué cambió y desde cuándo? | Registro de cambios |
   | ¿Por qué este código hace esto? | Comentario en el código |

3. Abre la plantilla de ese tipo en `references/plantillas.md` y copia solo los apartados que aportan.
4. Llena cada apartado con hechos: cada afirmación técnica lleva fuente (archivo y línea, comando o decisión registrada) o se marca `SIN VERIFICAR` con el motivo.
5. Decisión técnica: escribe el estado (`propuesta`, `vigente` o `superada por …`), las opciones con pros y contras reales y las consecuencias. Una decisión superada no se borra: se marca y se enlaza la nueva.
6. Guía de operación: síntoma con el texto exacto del error, comprobación, acción y a quién escalar. Los comandos van literales, con marcadores como `<VARIABLE>` en lugar de valores reales.
7. Registro de cambios: fecha, qué cambió, contra qué se verificó y qué queda sin verificar. Las entradas anteriores no se reescriben.
8. Comentario en el código: explica el porqué y las restricciones que no se ven en el código. No repite lo que el código ya dice y no lleva fechas ni nombres de personas.
9. Guarda el documento donde corresponde al proyecto. Un documento vigente se corrige cuando cambia lo que describe; uno fechado no se toca: se añade otro que lo enlaza (regla `documentar`).
10. Revisa la primera pantalla: el lector encuentra la respuesta a su pregunta sin leer el resto.

## Cuándo NO usar

- Texto libre sin lector definido ni pregunta que contestar.
- Relaciones entre partes del sistema: eso es un diagrama, no un documento de texto.
- Un sistema que todavía no se conoce: primero se reconstruye desde el código.

## Excusas → realidad

| Excusa | Realidad |
|---|---|
| "Pongo todas las secciones por si acaso" | Las vacías obligan al lector a buscar algo que no existe. |
| "Un README con todo sirve para todo" | Mezclar presentación, operación y decisiones hace que nadie encuentre nada. |
| "La fecha en el nombre del archivo ayuda" | La fecha va dentro del archivo; el nombre dice el tema. |
| "Lo documento después" | El registro de cambios se escribe en la misma ronda o se pierde. |

## Errores comunes

- Guía de uso que se convierte en decisión técnica a mitad de texto.
- Comando de operación con un valor real de configuración, una contraseña o una ruta de un equipo concreto.
- Registro de cambios que reescribe una entrada antigua en lugar de añadir una nueva.
- Comentario que dice "esto suma dos números"; el útil dice por qué se redondea antes de sumar.
- Presentación de tres páginas que nadie termina de leer.

## Verificación

- Cada apartado no vacío tiene contenido con fuente o un `SIN VERIFICAR` con motivo.
- La pregunta del lector se contesta en la primera pantalla.
- No hay secretos, rutas de usuario ni nombres de personas (regla `seguridad`).
- Los ejemplos son ficticios y están marcados como tales.
- Si el documento describe el estado actual, se contrastó con el código en esta ronda (regla `pedidos`).

## Qué se ajusta por proyecto

- Carpeta de documentación y nombres de archivo por tema.
- Idioma y formato de fecha.
- Plantilla propia del equipo, si existe, que sustituye a la de referencia.
- Quién mantiene la guía de operación y cómo se avisa al cambiarla.
