---
name: depuracion-sistematica
description: Usar cuando algo falla y hay que encontrar la causa antes de arreglar, un error que vuelve, un resultado incorrecto, una prueba roja sin explicación, un arreglo que no funcionó o un fallo que no se reproduce. Palabras típicas, por qué falla, hay un bug, no funciona, depurar, causa raíz.
---

# Depuración sistemática: causa antes que arreglo

Ante un fallo se reproduce, se reúne evidencia y se sigue el dato incorrecto hacia atrás hasta el punto donde nace. Solo entonces se propone un arreglo, se prueba una hipótesis a la vez y se deja una prueba que lo demuestra. Arreglar a ciegas cambia el síntoma y esconde la causa.

## Pasos

1. Escribir el fallo con su dato exacto: mensaje textual, valor esperado, valor obtenido, dónde y cuándo (regla `verificar`). Ejemplo (inventario): "stock de la referencia 'lápiz 2B' = -3 cuando debía ser 0".
2. Reproducirlo. Buscar el mínimo de pasos o datos que lo provoca. Si no se reproduce, seguir el apartado "Si no se reproduce".
3. Reunir evidencia sin cambiar nada: registros, salidas, valores intermedios, versión del código y del entorno.
4. Seguir el dato erróneo hacia atrás: desde el lugar donde se ve, preguntar de dónde vino, y repetir en cada paso hasta encontrar el punto donde el valor deja de ser correcto.
5. Formular una hipótesis concreta y comprobable: "el stock baja dos veces porque la venta descuenta en la pantalla y otra vez al guardar". Anotarla antes de probar.
6. Probar una sola hipótesis a la vez, cambiando una cosa. Si la prueba la refuta, se anota y se pasa a la siguiente sin mezclarlas.
7. Confirmada la causa, escribir la prueba de regresión que falla con el defecto presente (regla `verificar`).
8. Aplicar el arreglo mínimo en el punto de origen, no en el síntoma.
9. Ejecutar la prueba nueva y la suite afectada; ambas deben pasar. Anotar el resultado.
10. Registrar causa, arreglo y prueba en el registro de cambios. Si el fallo vuelve por tercera vez, proponer automatizar su comprobación.

## Si no se reproduce

- Revisar diferencias de entorno: datos, zona horaria, versión, permisos, carga. No concluir "no pasa" ni "fue algo aislado": anotar las condiciones intentadas.
- Añadir un registro temporal en el punto donde nace el dato y esperar la siguiente aparición. Retirar el registro temporal al cerrar.
- Pedir a la persona lo que solo ella sabe: qué hizo justo antes y desde cuándo ocurre.

## Si ya fallaron varios arreglos

- Parar. Tres arreglos fallidos seguidos indican que el modelo mental del problema está mal, no que falte un cuarto intento.
- Listar qué se creía, qué se probó y qué pasó en cada caso.
- Volver al paso 4 desde el síntoma original y revisar las suposiciones, sin añadir otra capa de parche.
- Si la causa sigue sin aparecer, pedir la información que falta antes de seguir (regla `pedidos`).

## Cuándo NO usar

- Errores de sintaxis donde el mensaje señala la línea exacta y la corrección es evidente.
- Funcionalidad nueva: eso va con la skill de especificación antes de construir.
- Fallos ya explicados por una causa confirmada con la misma salida.

## Excusas → realidad

| Excusa | Realidad |
|---|---|
| "Lo arreglo y vemos si pasa" | Si pasa, no se sabe por qué; el arreglo puede haber tapado otra cosa. |
| "Es culpa de un tercero" | Puede serlo, pero hay que mostrar el dato que lo prueba. |
| "No se reproduce, así que no es nuestro" | Hay que reproducirlo en las condiciones que lo causan, no descartarlo. |
| "Probé cinco cosas juntas y una funcionó" | No se sabe cuál. Una hipótesis cada vez. |
| "Ya sé la causa, no hace falta anotarla" | Una causa sin evidencia es una suposición. |

## Errores comunes

- Arreglar el lugar donde se ve el error y no donde nace el dato.
- Cambiar código "para ver qué pasa" sin anotar qué se cambió.
- Dar por buena una prueba que pasaba por casualidad y nunca falló con el defecto.
- Confundir correlación con causa: que dos cosas ocurran juntas no las une.

## Verificación

- El fallo se reproduce antes del arreglo y deja de reproducirse después, con la misma entrada.
- La prueba de regresión falla con el defecto y pasa con el arreglo.
- La causa queda escrita con su evidencia (`archivo:línea` o salida de comando).
- Lo no confirmado se marca como hipótesis, no como causa.

## Qué se ajusta por proyecto

- Entornos donde se reproduce (local, pruebas, producción) y cómo se accede a sus registros.
- Dónde se anota la causa y el arreglo (registro de cambios, tabla de fallas recurrentes).
- Número de intentos fallidos antes de parar y de pedir ayuda.
