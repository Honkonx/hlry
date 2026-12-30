---
name: evals-de-agentes
description: Usar cuando haya que decidir si un agente de IA o un grupo de agentes funciona bien, comparar una versión nueva de un prompt o flujo con la anterior, preparar casos de prueba para un asistente automatizado, o desconfiar de un agente que dice que todo salió bien.
---

# Evaluar agentes con casos, no con impresiones

Una evaluación de un agente es un conjunto de entradas con resultado conocido, una forma de comparar lo que hizo con ese resultado y una regla de decisión escrita antes de ejecutarla. Sin eso, "se ve bien" depende de quien mira y del último caso que recuerda. Esta skill define qué cuenta como evidencia y cómo se organiza.

## Pasos

1. Escribe la tarea en una frase y el criterio de éxito: qué debe quedar guardado, devuelto o cambiado. Si el éxito depende de juicio humano, dilo y acótalo.
2. Reúne casos con resultado conocido: 20 a 50 para empezar. Cubre el camino normal, los bordes (entrada vacía, datos muy grandes, duplicados, otro idioma) y los errores que ya ocurrieron.
3. Divide los casos en dos grupos: de **ajuste**, que se miran al mejorar el agente, y **reservados**, que no se abren ni se usan para ajustar hasta la evaluación final. Asigna los reservados antes de ver resultados.
4. Escribe primero las comprobaciones por código: el resultado esperado se compara con una función exacta (un valor, un campo, un archivo, un estado). Usa el juicio de otro modelo solo para lo que no se puede medir de otra forma, y calíbralo con unos cuantos casos que ya hayas corregido a mano.
5. Fija las entradas: mismos casos, mismo orden, mismos datos o semillas. Guarda los resultados de la versión anterior antes de cambiar nada.
6. Ejecuta la versión anterior y la nueva con las mismas entradas. Anota aciertos, fallos y los casos que cambiaron de resultado, no solo el porcentaje final.
7. Revisa los casos que empeoraron aunque el total haya subido. Una mejora agregada puede esconder una regresión en un tipo concreto de tarea.
8. Quien escribió el agente o el prompt no corrige ni puntúa su propia evaluación. La revisión de las comprobaciones y de los casos reservados la hace otra persona o un agente distinto.
9. Decide con la regla del paso 1 y registra la fecha, la versión, los casos usados, el resultado por grupo y lo que no se evaluó.

Ejemplo: un agente que recomienda libros a socios de una biblioteca. Cada caso tiene el socio, el historial de préstamos y el libro esperado. La comprobación por código verifica que el libro recomendado existe en el catálogo y que no está prestado en ese momento. El juicio de otro modelo solo valora si la explicación es clara.

## Cuándo NO usar

- Para una tarea de una sola vez que no se va a repetir: basta con verificar la salida real.
- Para decidir un gusto o un estilo sin criterio medible: primero se escribe el criterio o se pregunta al usuario.
- Cuando no hay entradas reales ni casos conocidos: se declara la evaluación como no hecha. No se inventan casos que parezcan reales.

## Excusas → realidad

| Excusa | Realidad |
|---|---|
| "Lo probé con tres ejemplos y funcionó" | Tres casos no miden nada. El primer caso raro lo rompe. |
| "El modelo que juzga dice que está bien" | El juez también se equivoca. Hay que calibrarlo con casos corregidos a mano. |
| "Ajusté el prompt hasta que pasaran todos" | Con los casos de ajuste ya no se mide nada. Hacen falta los reservados. |
| "Yo lo revisé y está bien" | Quien escribe no se evalúa a sí mismo. |
| "Subió de 80 a 85 por ciento, mejoró" | Sin ver qué casos cambiaron, el número puede esconder regresiones. |

## Errores comunes

- Mezclar casos de ajuste y reservados, o copiar un reservado al conjunto de ajuste "para que sirva".
- Comparar versiones con entradas distintas.
- Medir solo el resultado final y no los pasos. Una herramienta mal llamada puede dar la respuesta correcta por casualidad.
- Confiar en una comprobación que no comprueba nada, por ejemplo una condición que siempre se cumple.
- Cambiar la comprobación a mitad de la evaluación para que un caso pase.

## Verificación

- La lista de casos y su división entre ajuste y reservados existe antes de la primera ejecución y tiene fecha.
- La versión anterior y la nueva tienen salidas guardadas y comparables.
- Hay al menos un caso que debe fallar a propósito. Si la evaluación lo marca como acierto, la comprobación no mide y se corrige.
- El informe separa aciertos, fallos, cambios caso por caso y lo que no se evaluó.

## Qué se ajusta por proyecto

- Qué resultado cuenta como éxito en el dominio y qué cobertura se exige.
- Cuántos casos reservados hay y quién los custodia.
- Qué parte se comprueba por código y cuál necesita revisión humana.
- Cuándo se repite la evaluación: antes de cada cambio de prompt, de herramienta o de flujo.
