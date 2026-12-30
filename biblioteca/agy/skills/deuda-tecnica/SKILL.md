---
name: deuda-tecnica
description: Usar cuando haya atajos, código que frena los cambios, duplicados o parches provisionales que hay que registrar, priorizar y pagar con datos. Palabras típicas como esto es un parche, cada cambio aquí rompe otra cosa o qué deuda tenemos. Sirve para decidir qué pagar primero y cuánto cuesta una zona difícil de tocar.
---

# Registrar, priorizar y pagar la deuda técnica con datos

La deuda técnica es el coste futuro de un atajo o de un código que dificulta cambiar algo. Esta skill la vuelve visible: cada ítem tiene lugar, síntoma y evidencia; se prioriza por coste medido y se paga en trozos pequeños, cada uno con una prueba que fija el comportamiento antes de tocar nada.

## Pasos

1. Haz el inventario. Por cada ítem anota archivo y línea, el síntoma concreto (no "está mal") y la razón del atajo si se conoce.
2. Mide el coste con datos disponibles: cuántas veces cambió ese archivo en el historial, cuántos fallos aparecieron en esa zona y cuánto tardó el último cambio que la tocó. Si no hay datos, escribe "sin medir".
3. Clasifica cada ítem: frena cambios que ya están previstos, causa fallos, o solo molesta. Anota si fue un atajo deliberado y temporal o un descuido.
4. Prioriza comparando coste frente a esfuerzo de pagarlo. Los ítems que bloquean el trabajo previsto van primero, aunque no sean los más feos.
5. Registra cada ítem en un único lugar de deuda, con identificador, descripción, evidencia, prioridad, responsable y fecha. Al pagarlo, no se borra: se marca como pagado y se cita la evidencia.
6. Antes de cambiar nada, escribe una prueba que fije el comportamiento actual de esa zona y comprueba que pasa.
7. Paga un trozo por cambio. Cada cambio contiene solo pago de deuda, nunca funcionalidad nueva mezclada.
8. Verifica que el comportamiento no cambió (la prueba sigue en verde, las salidas coinciden) y que la medida de coste bajó.
9. Revisa la lista al cerrar cada etapa: qué entró, qué se pagó y qué creció.

## Cuándo NO usar

- Un error puntual que se arregla hoy: eso es un fallo, no deuda.
- Reescrituras completas que nadie ha pedido: son un proyecto aparte y necesitan plan.
- Preferencias de estilo sin efecto medible sobre cambios o fallos.

## Excusas → realidad

| Excusa | Realidad |
|---|---|
| "Lo arreglamos después" | Sin registro, el después no llega. Se anota con identificador y fecha. |
| "Está feo, pero funciona" | El coste se mide en cambios y fallos, no en estética. |
| "Reescribimos todo de una vez" | Las reescrituras totales rara vez terminan; se paga en trozos con pruebas previas. |
| "Todos sabemos que eso está así" | Lo que no está escrito no existe para la siguiente persona. |

## Errores comunes

- Pagar deuda sin una prueba previa: el arreglo cambia la salida y nadie lo nota.
- Priorizar por lo que molesta a quien escribe, sin mirar la frecuencia de cambios.
- Borrar la entrada al pagarla y perder la historia.
- Mezclar en el mismo cambio el pago de deuda y una funcionalidad nueva.

## Verificación

- Cada ítem tiene archivo, línea, síntoma y evidencia.
- Antes del pago existe una prueba que pasa con el código actual.
- Después del pago, la prueba sigue en verde y la medida de coste se compara con la anterior, con cifras.
- Lo que no se pudo medir se dice como no medido.

Criterio de fondo: regla `verificar` y regla `verificar`.

## Ejemplos

- Un cálculo de descuentos con el mismo redondeo copiado en tres sitios, que se toca en cada campaña. Se escribe una prueba con tres casos, se unifica y la prueba sigue pasando.
- Una función de 400 líneas de reservas que cambia cada mes. Se parte en pasos y cada paso tiene su prueba antes de moverse.
- Un script de importación de libros con una ruta fija en el código. Se registra como deuda de configuración con prioridad alta, porque bloquea la siguiente entrega.

## Qué se ajusta por proyecto

- Dónde vive el registro de deuda y quién lo revisa.
- Cómo se mide el coste en el sistema: historial de versiones, incidencias, tiempos de entrega.
- Umbral de prioridad y cuántos ítems se pagan por etapa.
