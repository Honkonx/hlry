---
name: qa-bugs-y-triage
description: Usar cuando hay que escribir un informe de fallo reproducible, clasificarlo por severidad y prioridad, o seguirlo hasta comprobar el arreglo, con frases como «esto falla», «reporta este bug», «qué prioridad le damos», «ya está arreglado», «no me sale igual».
---

# Informe de fallo reproducible, prioridad y seguimiento hasta el arreglo

Un fallo sirve cuando otra persona lo puede reproducir. Esta skill escribe el informe con su dato exacto, separa severidad de prioridad y no cierra nada que no se haya vuelto a comprobar en el entorno donde falló.

## Pasos

1. Reproducir antes de reportar. Anotar los pasos exactos, los datos usados, la versión o el navegador, el sistema operativo y el usuario de prueba.
2. Escribir el título con síntoma y lugar, por ejemplo: "Total del carrito muestra 3.271 en lugar de 2.749 al aplicar el descuento".
3. Redactar el informe con: pasos numerados, resultado obtenido (texto exacto del mensaje o valor), resultado esperado y de dónde sale (qué pedido o regla lo dice), y frecuencia (siempre, a veces, una vez).
4. Adjuntar evidencia concreta: el mensaje textual, el valor, el archivo o la pantalla descrita. "El total está mal" no es evidencia.
5. Clasificar la severidad por el efecto: crítica (pérdida de datos o dinero, seguridad), alta (flujo principal roto sin rodeo), media (error con rodeo o caso poco frecuente), baja (cosmético o de texto).
6. Asignar la prioridad por el orden de atención (urgente, alta, normal o baja), según impacto y fecha. Severidad y prioridad no son lo mismo: un error de texto en la pantalla de entrada puede ser de prioridad alta.
7. Buscar duplicados antes de abrir uno nuevo. Si existe, añadir la evidencia al existente.
8. Llevarlo por estados: nuevo, confirmado, en curso, arreglado, verificado, cerrado, no se reproduce o descartado (con motivo).
9. Cerrar solo cuando alguien repite los pasos en el entorno donde falló y el resultado es el esperado. Si vuelve, reabrir y anotar la recurrencia con fecha.

## Cuándo NO usar

- Para averiguar la causa del fallo: eso es depuración; aquí se describe y se sigue.
- Para decidir qué probar antes de una entrega: eso es pruebas y QA.

## Ejemplos

- No: "El pago falla a veces."
- Sí: "Pagar con la tarjeta de prueba terminada en 0002 devuelve «Error 500» al confirmar; ocurre 3 de 3 veces en el navegador de escritorio con el pedido ficticio 118. Esperado: pantalla de pedido confirmado y registro del pago."

## Excusas → realidad

| Excusa | Realidad |
|---|---|
| "Es un detalle, no hace falta reproducirlo." | Sin pasos, el arreglo se hace a ciegas y la vuelta del fallo no se detecta. |
| "Ya está arreglado, lo vi en mi máquina." | Hay que verlo en el entorno donde falló, con los mismos datos. |
| "Todo es prioridad alta." | Si todo es urgente, nada se atiende primero. Ordenar por impacto. |

## Errores comunes

- Mezclar en un mismo informe dos fallos distintos.
- Cerrar porque el código cambió, sin repetir los pasos.
- Presentar la causa probable como si estuviera confirmada.

## Verificación

- El informe permite a otra persona reproducir el fallo sin preguntar.
- Cada cierre cita quién repitió los pasos, en qué entorno y qué resultado se observó.
- La causa, si se escribe, va marcada como confirmada o probable. Ver regla `verificar`.

## Qué se ajusta por proyecto

- Las definiciones de severidad y prioridad según el dominio (dinero, datos personales).
- Dónde viven los informes y el formato que pide el equipo.
- Qué fallas se consideran recurrentes y cuándo se automatiza su comprobación.
