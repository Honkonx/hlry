---
name: revisar-alcance
description: Usar cuando haya que comparar lo entregado o un plan con lo que se pidió, para saber si sobra trabajo, falta trabajo o se cambió algo sin decirlo. Palabras típicas como revisa si hice lo que pedí, se me fue de las manos o creo que falta algo.
---

# Comparar lo entregado con lo pedido para encontrar trabajo de más y de menos

Esta skill cruza el pedido original, frase por frase, con lo que realmente se entregó o se planea. Sirve para detectar lo que sobra (cambios que nadie pidió), lo que falta (frases sin evidencia) y lo que se cambió sin avisar. El resultado no decide por sí mismo qué se conserva: lo decide quien hizo el encargo.

## Pasos

1. Copia el pedido textual, o el encargo escrito, y separa en frases numeradas: cada orden, cada condición, cada límite ("no toques X", "como mucho tres") y cada entregable.
2. Reúne lo entregado o lo planeado desde el registro real: lista de archivos cambiados, diferencias del código, salidas de comandos, metas del plan. No uses la memoria.
3. Cruza en una tabla: cada frase del pedido contra lo entregado. Cada fila tiene un estado: cubierto, parcial o no hecho.
4. Busca trabajo de más: cambios sin frase que los cubra, archivos fuera del alcance, mejoras no pedidas y decisiones de diseño tomadas sin consultar.
5. Busca trabajo de menos: frases sin evidencia, casos límite mencionados y no tratados, entregables que no se verificaron.
6. Para cada hallazgo, elige una acción: revertir, completar o preguntar a quien encargó. No decidas por tu cuenta que el trabajo de más se conserva.
7. Escribe el resultado en tres bloques: cubierto con evidencia, parcial o pendiente con lo que falta, sobrante con su ubicación y la pregunta pendiente.

## Cuándo NO usar

- Pedidos de una línea con un solo cambio: basta con mirar el diff.
- Búsqueda de errores en el código: eso es otra tarea, con otra skill.
- Cuando no existe ningún encargo escrito ni forma de reconstruirlo: primero se pregunta qué se pidió.

## Excusas → realidad

| Excusa | Realidad |
|---|---|
| "Lo extra era mejor" | Lo que no se pidió lo decide quien encargó; se pregunta. |
| "Ya casi está todo" | "Casi" se mide frase a frase, no a ojo. |
| "Lo dije en el resumen" | Un resumen no demuestra una frase sin cambio. |
| "Es el mismo cambio que pedí" | Si no aparece en el diff, no está hecho. |

## Errores comunes

- Comparar contra lo que se recuerda del pedido en lugar de contra el texto.
- Marcar "cubierto" porque el archivo existe, sin abrir su contenido.
- Olvidar las restricciones negativas, como "no cambies la interfaz".
- Contar archivos en lugar de frases del pedido.

## Verificación

- Cada frase del pedido tiene una fila y un estado; ninguna queda sin fila.
- Cada "cubierto" cita archivo y línea, o comando y su salida.
- El diff completo se contrasta con la lista de archivos del alcance, para detectar cambios fuera de él.
- El informe dice qué no se revisó y por qué.

Criterio de fondo: regla `pedidos` y regla `pedidos`.

## Ejemplos

- Pedido: "añade filtro por fecha a la lista de reservas, sin tocar el formulario". Entregado: el filtro y además un cambio en el formulario. Resultado: cubierto, con un sobrante en el formulario que hay que revertir o consultar.
- Plan de inventario con seis metas, solo cuatro con verificación. Resultado: dos metas pendientes de evidencia, sin cerrar.
- Pedido de exportar el catálogo de una biblioteca a CSV con cabecera. Entregado: CSV sin cabecera. Resultado: parcial.

## Qué se ajusta por proyecto

- Dónde se guarda el pedido original (tickets, mensajes, documento de alcance).
- Formato del plan con el que se compara, si el proyecto usa casillas.
- Tolerancia para cambios menores de formato que no cuentan como trabajo de más.
