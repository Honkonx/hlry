---
name: optimizar-rendimiento
description: Usar cuando algo va lento o pesa demasiado y hay que mejorarlo, por ejemplo "la lista tarda mucho", "el informe se queda colgado", "el instalador pesa demasiado", "optimiza esto", "por qué es tan lento", con medición antes y después.
---

# Optimizar rendimiento

Mejora una operación lenta o pesada con un método de medición: fija una meta, mide la línea base, localiza el cuello, cambia una sola cosa y vuelve a medir. Sin número antes y después no hay mejora que declarar.

## Pasos

1. Define el síntoma con cifras: qué operación, en qué entorno y con qué volumen de datos. Ejemplo: "abrir la lista de reservas tarda 9 s con 5.000 registros".
2. Fija la meta: un valor objetivo y la forma de medirlo. Si el usuario no la dio, propón una y espera su confirmación.
3. Mide la línea base: al menos tres ejecuciones en el mismo entorno y con los mismos datos. Guarda la salida y anota la mediana.
4. Localiza el cuello con un perfilador o con medición por etapas. No adivines: el cuello es lo que más tiempo consume en la medición.
5. Formula una hipótesis y haz un solo cambio que la pruebe.
6. Repite exactamente la misma medición del paso 3.
7. Compara: mejora, empeora o no cambia. Si empeora, revierte el cambio.
8. Si no se alcanza la meta, vuelve al paso 4 con el perfil nuevo. Si se alcanza, para.
9. Comprueba que el resultado sigue siendo correcto: mismo total, mismos registros, mismas salidas.
10. Informa el antes y el después con el comando usado, el entorno y los datos.

## Cuándo NO usar

- Cuando nadie ha medido nada y el problema es solo una sensación. Primero se mide; no hay trabajo de optimización sin cifra.
- Optimizar código que no está en el cuello medido, aunque "se vea feo".
- Sustituir una medición real por una estimación de cómo debería comportarse.

## Excusas → realidad

| Excusa | Realidad |
|---|---|
| "Sé dónde está el problema, lo cambio directo" | Las suposiciones fallan a menudo. La medición decide. |
| "Cambié tres cosas y ahora va más rápido" | No se sabe cuál ayudó ni si alguna empeoró algo más. |
| "En mi máquina va bien" | La meta se mide en el entorno donde se usa. |
| "Es más rápido, se nota" | Lo que se nota no es un número. Se mide. |

## Errores comunes

- Medir una sola vez y tomar ese número como verdad.
- Comparar con datos distintos: 50 registros antes y 5.000 después.
- Optimizar antes de tener la meta, y después no saber cuándo parar.
- Ganar velocidad perdiendo exactitud, como saltarse una validación o una comprobación de permisos.

## Verificación

- La línea base y el resultado usan el mismo entorno, los mismos datos y el mismo comando.
- Hay tres ejecuciones o más por cifra, con su unidad.
- El resultado funcional es idéntico al anterior (prueba de regresión).
- Lo no medido se escribe como "no medido" (regla `verificar`, regla `pedidos`).

Ejemplo ilustrativo: en una biblioteca de libros, buscar por título tarda 3 s con 20.000 libros. El perfil muestra una consulta sin índice sobre la columna del título. Tras añadir el índice, la mediana baja a 0,1 s, y la lista de resultados es la misma para las cinco búsquedas de prueba.

## Qué se ajusta por proyecto

- Las herramientas de perfilado disponibles en la plataforma.
- La meta de cada operación y quién la fija (regla `verificar`).
- Qué datos de prueba representan el volumen real.
- Cuándo se registra la mejora en el plan o en el registro de cambios (regla `planes`).
