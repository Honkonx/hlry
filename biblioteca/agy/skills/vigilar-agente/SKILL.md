---
name: vigilar-agente
description: Usar cuando un agente o una tarea larga corre sin supervisión y hay que decidir si sigue, si se atasca, si se desvía del encargo o si conviene intervenir o parar. Palabras típicas como cómo va el agente, lleva mucho sin avanzar, se está repitiendo o para esto si no avanza.
---

# Seguir a un agente o tarea larga y decidir cuándo intervenir o parar

Esta skill define qué mirar mientras una tarea corre sola: salidas reales, cambios en archivos y repeticiones del mismo error. Con esas señales se decide si seguir, intervenir o parar. Un resumen optimista no es una señal de progreso.

## Pasos

1. Antes de vigilar, fija el encargo en tres líneas: qué debe producir, qué no debe tocar y cómo se sabrá que terminó. Si no está escrito, pregunta a quien lo lanzó antes de seguir.
2. Define las señales de alarma: tiempo sin salida nueva, número de intentos, el mismo error repetido, archivos tocados fuera del alcance y consumo por encima del límite acordado.
3. Mira el estado real: último archivo modificado, última salida de un comando, cambio en el registro de progreso. No te quedes con el texto del informe.
4. Clasifica lo que ves: avanza (hay cambios verificables), atascado (la misma acción o el mismo error se repite), desviado (toca lo que no debía o hace otra cosa) o terminado sin verificar.
5. Ante un atasco, da una sola pista concreta (qué comprobar o qué fuente consultar) o pide un informe de lo intentado. No dejes que siga en bucle.
6. Ante un desvío, detén la acción que sale del alcance. Guarda lo hecho sin revertir nada por tu cuenta y decide con quien encargó si se conserva.
7. Decide y anótalo: seguir hasta una fecha de revisión, intervenir con una corrección concreta, o parar con un informe de lo hecho y lo pendiente. Parar es una decisión válida; no sigas por inercia.
8. Al terminar, no aceptes "terminado" sin verificar. Comprueba el resultado con tus propios comandos y cita la salida.

## Cuándo NO usar

- Tareas que duran segundos y se revisan al terminar.
- Cuando el encargo está en el mismo turno y basta mirar el resultado final.
- Evaluar la calidad de un agente a lo largo de muchas tareas: eso es otra revisión.

## Excusas → realidad

| Excusa | Realidad |
|---|---|
| "Que siga, quizá termina" | Sin salida nueva en el plazo fijado, la probabilidad baja: se decide con datos. |
| "El problema es difícil" | La dificultad se informa con lo intentado, no con más intentos. |
| "Ya lo arreglará solo" | Un bucle no se corrige solo: se corta y se informa. |
| "El resumen dice que va bien" | El resumen no es la salida. Se mira el cambio. |

## Errores comunes

- Vigilar solo el texto del informe y no los archivos ni las salidas.
- Dar varias pistas seguidas y mezclar las correcciones con el trabajo del agente.
- Parar sin guardar el estado, y después no saber qué quedó hecho.
- Revertir cambios de un desvío sin preguntar, y perder trabajo útil.

## Verificación

- Cada decisión (seguir, intervenir o parar) cita la señal observada, por ejemplo "tres ejecuciones con el mismo error y el archivo sin cambios desde hace cuarenta minutos".
- Tras una intervención, la siguiente revisión muestra si la señal cambió.
- El resultado final se comprobó con comandos propios y la salida está citada.
- El informe dice qué quedó sin verificar.

Criterio de fondo: regla `verificar` y regla `verificar`.

## Ejemplos

- Un agente que genera un listado de 500 libros lleva tres ejecuciones con el mismo error de codificación. Se interviene con la pista de la codificación y se pide el mensaje de error exacto.
- Una tarea de conciliación de reservas empieza a modificar la tabla de usuarios, fuera de su alcance. Se para, se guarda el estado y se pregunta.
- Una búsqueda que no da salida nueva durante el plazo fijado. Se pide un informe de lo intentado y se decide si seguir.

## Qué se ajusta por proyecto

- Límites de tiempo y de intentos que aplican a cada tipo de tarea.
- Quién recibe los avisos y en qué canal.
- Qué acciones se pueden detener sin consultar y cuáles exigen decisión humana.
