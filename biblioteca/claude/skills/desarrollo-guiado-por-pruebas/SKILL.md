---
name: desarrollo-guiado-por-pruebas
description: Usar cuando haya que programar lógica nueva o arreglar un fallo y se quiera escribir primero una prueba que falle por la razón correcta, después el código mínimo que la haga pasar y luego ordenar. Palabras típicas, prueba primero, test antes del código, TDD, que falle primero, regla de negocio.
---

# Desarrollo guiado por pruebas: ver fallar, luego pasar

Antes de escribir la lógica se escribe una prueba que describe el comportamiento esperado y se ve fallar por la razón correcta. Después se escribe lo mínimo para que pase y se ordena el código con la prueba en verde. Una prueba que nunca se vio fallar no demuestra nada.

## Pasos

1. Tomar un comportamiento concreto y pequeño de la especificación o del fallo. Ejemplo (biblioteca de libros): "un préstamo con 3 días de retraso genera una multa de 1,50".
2. Escribir la prueba con una entrada, una salida esperada y, si importa, el estado guardado. El valor esperado sale del enunciado, nunca de ejecutar el código.
3. Ejecutar solo esa prueba. Comprobar que falla y que falla por la razón correcta: función inexistente o valor distinto, no un error de sintaxis ni de importación.
4. Si falla por otra razón (importación rota, datos mal preparados), corregir la prueba primero y volver al paso 3.
5. Escribir el código mínimo que hace pasar esa prueba. Se admite una solución tosca si es la más corta; no se añade nada que ninguna prueba pida.
6. Ejecutar la prueba y las anteriores. Todas deben pasar.
7. Ordenar: quitar duplicación, dar mejores nombres, sin cambiar el comportamiento. Volver a ejecutar la suite después de cada cambio pequeño.
8. Repetir con el siguiente comportamiento. Añadir un caso de borde (cero, vacío, límite) cuando el anterior está en verde. Ejemplo (recetas): "una receta de 4 porciones escalada a 6 multiplica cada ingrediente por 1,5; escalada a 0 da error".
9. Si se está arreglando un fallo, la primera prueba reproduce el fallo con sus datos exactos; sin ese paso no se toca el código (regla `verificar`).
10. Nunca cambiar la prueba para que pase. Si el valor esperado parece mal, se revisa el enunciado con la persona antes de editarlo (regla `pedidos`).

## Cuándo NO usar

- Exploración de una API desconocida o prototipos desechables, donde la prueba se escribiría contra algo que cambia cada hora.
- Cambios visuales sin lógica (color, posición): se verifican mirando la pantalla (regla `verificar`).
- Configuración o documentación.
- Cuando el entorno no puede ejecutar pruebas: se dice, y se busca cómo crear esa posibilidad antes de seguir.

## Excusas → realidad

| Excusa | Realidad |
|---|---|
| "La escribo después, da igual" | Escrita después se ajusta al código y no prueba nada. |
| "No hace falta verla fallar, es obvia" | Sin verla fallar no se sabe si la prueba mide algo. |
| "Para que pase, cambio el valor esperado" | Eso borra la prueba. Solo se cambia si el enunciado cambió y se aprobó. |
| "Escribo todo el módulo y luego pruebo" | Se pierde la pista de qué rompe qué. Una prueba y un paso a la vez. |
| "Es un cambio tan chico que no vale la pena" | Los cambios chicos que rompen cosas son los que más se repiten. |

## Errores comunes

- Prueba que falla por importación o sintaxis y se da por "roja" válida.
- Prueba que pasa desde el principio: el comportamiento ya existía o la prueba no mira nada.
- Afirmar solo que no lanza error, sin comprobar el valor.
- Código que hardcodea el caso de la prueba (devolver siempre 1,50). Un segundo caso lo delata.
- Borrar o saltar (`skip`) una prueba que molesta.

## Verificación

- Cada prueba nueva se vio fallar antes del código, y la salida mostró el valor esperado y el obtenido.
- Después del código, la prueba y la suite completa pasan, con su número de resultados.
- Ninguna prueba existente fue debilitada, saltada o cambiada sin una razón escrita.
- Si se trataba de un arreglo, se ejecuta la contraprueba del defecto (regla `qa`).

## Qué se ajusta por proyecto

- Comando para ejecutar las pruebas y tiempo aceptable para correr la suite.
- Qué lógica exige prueba antes (cálculos, permisos, datos).
- Dónde viven las pruebas y su convención de nombres.
- Herramienta de pruebas del stack.
