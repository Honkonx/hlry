---
name: extraer-especificacion
description: Usar cuando hay que sacar la especificación de un sistema que ya existe (requisitos comprobables y casos) leyendo código, pantallas o pruebas, con frases como «qué hace esto», «documenta lo que hace», «saca los requisitos», «no hay documentación»; marca lo inferido.
---

# Sacar la especificación de un sistema que ya existe

Cuando no hay documentación fiable, la especificación se reconstruye desde lo que el sistema hace. Cada requisito lleva su origen: observado, leído en código, inferido o reportado. Lo inferido no se presenta nunca como hecho.

## Pasos

1. Acotar el alcance: un módulo, una pantalla o un proceso. Escribir qué queda fuera.
2. Reunir fuentes por orden de fiabilidad: comportamiento observado con el sistema corriendo, pruebas existentes, código y, al final, documentación. La documentación indica dónde mirar; no es la fuente.
3. Por cada función visible anotar entrada, reglas, salida y efectos (qué se guarda, qué se envía, qué se muestra), con archivo y línea.
4. Convertir cada regla en un requisito comprobable con la forma "Cuando <situación>, el sistema <resultado concreto>". Un requisito sin condición o sin valor se reescribe.
5. Marcar el origen de cada requisito: **observado** (se ejecutó), **en código** (se leyó sin ejecutar), **inferido** (se deduce) o **reportado** (lo dijo alguien).
6. Anotar las contradicciones entre código, pruebas y documentación. No elegir una versión en silencio.
7. Escribir los casos de cada requisito: camino feliz, límites y errores, con entrada y resultado esperado.
8. Preguntar solo lo que el código no decide, a quien conoce el negocio: excepciones intencionadas y reglas no escritas.
9. Entregar con la lista de lo no verificado y de las preguntas abiertas.

## Cuándo NO usar

- Para diseñar un sistema nuevo: eso es especificar antes de construir.
- Para comprobar si el sistema cumple un requisito ya escrito: eso es pruebas.

## Excusas → realidad

| Excusa | Realidad |
|---|---|
| "El documento dice cómo funciona." | Un documento viejo describe el sistema de otro día. Se contrasta con el código o con el uso. |
| "Es obvio, no hace falta escribirlo." | Lo obvio para quien lo construyó no lo es para quien lo cambia después. |
| "Lo inferido lo confirmo luego." | Sin marca de origen, lo inferido se lee como hecho. Marcarlo ahora. |

## Ejemplos

- Observado: "Cuando un libro tiene todas sus copias prestadas, el sistema no admite un nuevo préstamo y muestra «sin ejemplares disponibles» (`prestamos.py:40`; probado con el libro de prueba ficticio «Libro 1»)."
- Inferido: "Cuando un socio devuelve un libro con retraso, probablemente se cobra una multa; no se encontró la tarifa en el código. Pendiente de confirmar."
- No: "El sistema valida los datos."

## Errores comunes

- Copiar la documentación como especificación sin mirar el código.
- Escribir requisitos sin condición ni valor.
- Elegir en silencio la versión del código que parece correcta.

## Verificación

- Cada requisito cita archivo y línea, o la prueba que lo ejercita.
- Cada requisito lleva su origen: observado, en código, inferido o reportado.
- Al menos un requisito de cada función visible se comprobó ejecutando el sistema, o queda marcado como no verificado. Ver regla `pedidos`.

## Qué se ajusta por proyecto

- Qué fuentes existen y en qué entorno se puede ejecutar el sistema.
- Formato del documento de especificación y dónde se guarda.
- A quién se pregunta cuando el código no decide.
