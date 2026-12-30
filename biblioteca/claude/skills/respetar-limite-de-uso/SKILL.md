---
name: respetar-limite-de-uso
description: Usar cuando haya un límite de cuota, consumo, tiempo o presupuesto de uso que puede acabarse a mitad del trabajo y haga falta planear por tramos, dejar puntos de retoma y parar antes de agotarlo. Palabras típicas como se me acaba la cuota, hasta cuándo llega el límite, no quiero quedarme a medias o cuánto nos queda.
---

# Planear el trabajo por tramos cuando hay un límite de uso

Cuando el consumo tiene un techo, el trabajo se divide en tramos independientes, cada uno con su punto de retoma escrito, y se reserva un margen para cerrar. Parar a tiempo con el estado anotado es una decisión correcta, no un fallo.

## Pasos

1. Averigua el límite real: cuota disponible, momento de reinicio y costo por unidad de trabajo. Si no lo sabes, pregúntalo o usa la indicación que da la propia herramienta. No lo supongas.
2. Mide el consumo de una tarea pequeña representativa. Escribe la cifra obtenida y cómo se midió. Una estimación de cabeza no vale como medida.
3. Divide el trabajo en tramos independientes. Cada tramo tiene su entregable y un punto de retoma escrito: qué está hecho, qué falta y qué archivo o salida hay que retomar.
4. Ordena los tramos por valor y riesgo: lo imprescindible primero y lo opcional al final.
5. Reserva un margen, por ejemplo el veinte por ciento del límite, para verificar, cerrar y escribir el estado. No se gasta en tramos nuevos.
6. Antes de cada tramo, compara el consumo acumulado con el margen. Si el siguiente tramo no cabe, para y deja el punto de retoma.
7. Al parar, escribe el estado: tramo terminado y verificado, tramo a medias con su último paso, siguiente acción y momento o condición para reanudar.
8. Al reanudar, lee el punto de retoma y comprueba el estado real antes de continuar. No confíes en la memoria de la sesión anterior.

## Cuándo NO usar

- Trabajo que cabe holgadamente en el límite conocido.
- Tareas sin consumo medible.
- Cuando el límite no afecta al resultado final.

## Excusas → realidad

| Excusa | Realidad |
|---|---|
| "Seguro que alcanza" | Sin medida no se sabe. Se mide el primer tramo. |
| "Termino esto y paro" | El margen existe para eso. Parar a tiempo no es fallar. |
| "Lo dejo a medias, da igual" | Un tramo a medias sin punto de retoma se pierde. |
| "Ya no compensa parar ahora" | Si el siguiente tramo no cabe, parar es la decisión correcta. |

## Errores comunes

- Gastar el margen en tramos nuevos.
- Dejar cambios a medias en archivos sin nota, de modo que nadie sabe si están bien.
- Retomar sin verificar el estado y rehacer o pisar trabajo ya hecho.
- No anotar el momento de reinicio y perder tiempo buscándolo.

## Verificación

- Existe una cifra de consumo medida para al menos un tramo.
- Cada punto de retoma se puede seguir sin preguntar: indica archivo, paso y comando de comprobación.
- Al reanudar, el estado real coincide con el punto de retoma. Si no coincide, la diferencia se anota.
- El informe final da el consumo y lo que quedó sin hacer, sin cifras inventadas.

Criterio de fondo: regla `verificar` y regla `documentar`.

## Ejemplos

- Catalogar 800 libros con una cuota diaria. Se hacen cuatro tramos de 200 registros; al final de cada uno se guarda el número de la última fila como punto de retoma.
- Generar descripciones de recetas en lote con un límite por minuto. Se miden veinte, se calcula el tiempo total y el trabajo se reparte en dos bloques.
- Revisar un inventario con costo por consulta. Primero las categorías de mayor rotación; el resto queda en una lista de pendientes con fecha.

## Qué se ajusta por proyecto

- Fuente del límite: panel del proveedor, variable de configuración o cuota del plan.
- Momento de reinicio de la cuota y zona horaria de referencia.
- Tamaño del margen y dónde se guarda el punto de retoma.
