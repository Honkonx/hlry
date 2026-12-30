---
name: flujo-por-especificacion
description: Usar cuando haya que construir una función de peso o que cambia comportamiento y convenga fijar antes qué debe hacer y qué no, con criterios de aceptación comprobables y el visto bueno de la persona. Palabras típicas, especificar antes de programar, qué debe hacer, criterios de aceptación.
---

# Especificación antes de construir

Fija por escrito, antes de tocar código, qué debe hacer la función y qué no, con criterios que alguien pueda comprobar. Después se construye y se verifica contra ese mismo texto, no contra la memoria de lo que se quiso decir. El texto se ajusta al tamaño del cambio: un cambio chico lleva unas pocas líneas; uno grande, un documento completo.

## Pasos

1. Medir el tamaño. Si el cambio es una línea de comportamiento obvio, no hace falta especificación: se hace y se verifica. Si toca varios archivos, cambia reglas de negocio o tiene varias formas de uso, se especifica.
2. Escribir el objetivo en una frase: qué problema de la persona resuelve. Ejemplo (reservas de mesa): "que el personal vea en una sola pantalla las mesas libres para una franja horaria".
3. Listar qué SÍ debe hacer, con casos concretos y datos inventados. Ejemplo: "reservar una mesa para 4 personas el viernes a las 21:00 con 2 mesas libres de 4 plazas".
4. Listar qué NO debe hacer: alcance excluido y casos que se dejan para después, dichos con esas palabras.
5. Escribir criterios de aceptación como "Dado / Cuando / Entonces" o como lista de comprobaciones. Cada criterio debe pasar o fallar con un dato observable: un valor guardado, un mensaje exacto, una fila que aparece o no.
6. Marcar las ambigüedades. Cada una se pregunta con dos opciones y la recomendada, antes de construir (regla `pedidos`).
7. Pedir el visto bueno de la persona al texto completo. Sin ese visto bueno no se empieza a construir. Un "sí" a una parte no aprueba las demás.
8. Construir solo lo especificado. Si aparece algo que falta en el texto, se vuelve al paso 3 y se anota; no se añade en silencio.
9. Verificar cada criterio con una comprobación real y anotar el resultado junto a él: pasa, falla o no verificado (regla `verificar`).
10. Guardar el texto aprobado junto al cambio (en el plan o en un documento de la carpeta de docs) con su estado. Si el alcance cambia, se reescribe el criterio afectado y se anota la fecha del cambio (regla `planes`).

## Cuándo NO usar

- Erratas, cambios de texto o ajustes de una línea.
- Preguntas, análisis u opiniones que no producen código.
- Un fallo que hay que investigar: eso va con la skill de depuración sistemática.
- Cuando la persona ya entregó una especificación completa y aprobada: se cita y se construye.

## Excusas → realidad

| Excusa | Realidad |
|---|---|
| "Es obvio lo que hay que hacer" | Lo obvio para quien pide puede no serlo para quien construye. Dos frases lo confirman. |
| "Escribir el texto tarda más que programar" | Un cambio rehecho por malentendido tarda más. |
| "Ya lo aprobó en el chat, sigo" | Aprobar una idea no aprueba los criterios. Hay que confirmar el texto. |
| "Los criterios los escribo al final" | Escritos al final se ajustan al código y no comprueban nada. |
| "Ese caso raro no importa" | Lo que no está escrito no se verifica y se decide en silencio. |

## Errores comunes

- Criterios como "que funcione bien" o "que sea rápido": no se pueden comprobar. Cambiarlos por un dato observable.
- Especificar la implementación (qué clase usar) en vez del comportamiento que ve la persona.
- Mezclar dos comportamientos en un mismo criterio: uno puede pasar y el otro fallar sin que se note.
- Dar por aprobado un texto que la persona no leyó completo.
- Verificar contra un texto modificado sin anotar el cambio.

## Verificación

- Cada criterio tiene una comprobación nombrada (comando, prueba, pantalla o dato guardado) y su resultado.
- Lo que no se pudo comprobar se marca "no verificado" con el motivo; nunca se escribe "pasa" por defecto.
- El texto aprobado se compara con lo entregado: nada construido fuera de él, nada especificado sin construir.
- El informe separa lo verificado, lo no verificado y lo que quedó fuera de alcance.

## Qué se ajusta por proyecto

- Dónde se guarda el texto aprobado (plan, carpeta de especificaciones, incidencia).
- Umbral de tamaño que obliga a especificar.
- Formato de criterios que usa el equipo (Dado/Cuando/Entonces o lista).
- Quién da el visto bueno cuando no es la persona que pide.
