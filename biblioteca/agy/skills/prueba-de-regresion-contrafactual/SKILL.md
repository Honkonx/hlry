---
name: prueba-de-regresion-contrafactual
description: Usar cuando haya que demostrar que una prueba de regresión detecta de verdad un fallo, quitar temporalmente el arreglo o reintroducir el defecto, verla fallar, restaurar y verla pasar, sin perder cambios sin guardar. Palabras típicas, la prueba sirve, siempre pasa, contraprueba.
---

# Prueba de regresión contrafactual: verla fallar con el defecto

Una prueba de regresión solo vale si falla cuando el defecto vuelve. Esta skill lo demuestra: se quita el arreglo (o se reintroduce el defecto a propósito), se ve la prueba fallar con el síntoma esperado, se restaura el arreglo y se ve pasar. Todo sin perder cambios que la persona tenga sin guardar.

## Pasos

1. Confirmar que hay un arreglo o un defecto identificado y una prueba que lo cubre. Anotar el nombre exacto de la prueba y del cambio a revertir.
2. Guardar el estado antes de tocar nada: anotar el estado del control de versiones (`git status` u otro equivalente) y copiar el archivo a modificar en una carpeta temporal fuera del proyecto. Si hay cambios sin guardar de otra persona, no seguir hasta que los guarde.
3. Ejecutar la prueba con el arreglo presente. Anotar el resultado: debe pasar.
4. Revertir solo el arreglo: quitar el bloque corregido o reintroducir el defecto de forma mínima. Ejemplo (inventario): quitar el `max(0, ...)` de la resta de existencias.
5. Ejecutar la misma prueba. Debe fallar, y el fallo debe mostrar el síntoma original (el valor incorrecto del caso), no un error de compilación ni de importación.
6. Si pasa con el defecto, la prueba no detecta nada: no sirve como regresión. Escribir otra que sí falle y repetir desde el paso 4.
7. Restaurar el arreglo desde la copia o revirtiendo exactamente el cambio del paso 4. Nunca usar comandos que borren todo el trabajo, como `git checkout .` o `git reset --hard`. Comprobar con `diff` que el archivo es idéntico a la copia.
8. Ejecutar la prueba otra vez: debe pasar. Ejecutar después la suite completa.
9. Anotar en el registro: nombre de la prueba, cambio revertido, salida con el defecto (falla) y salida con el arreglo (pasa).
10. Si el paso 2 detectó cambios ajenos, no revertir nada que no sea el cambio propio; informar a la persona.

## Cuándo NO usar

- Pruebas de rendimiento o de interfaz visual, que no tienen un valor esperado simple.
- Defectos que no se pueden reintroducir de forma segura en el entorno de trabajo, por ejemplo con datos reales: se hace solo en una copia.
- La prueba o el archivo pertenecen a otra persona y no hay permiso para tocarlos.

## Excusas → realidad

| Excusa | Realidad |
|---|---|
| "La prueba pasó, así que funciona" | Pasar con el arreglo no prueba que detecte el defecto. |
| "Quitar el arreglo es arriesgado, no hace falta" | Con copia y `diff` el riesgo es bajo, y la prueba queda demostrada. |
| "Es obvio que va a fallar, no lo ejecuto" | Puede fallar de forma distinta a la esperada; hay que verlo. |
| "Restauro a mano y listo" | Sin `diff` contra la copia no hay certeza de que quedó igual. |

## Errores comunes

- Revertir con un comando que borra cambios ajenos sin guardar.
- Reintroducir un defecto distinto del que se arregló.
- Ver fallar la prueba por un error de importación y darla por válida.
- Olvidar restaurar y dejar el defecto en el código.
- Dejar la versión contrafactual como cambio permanente en el archivo.

## Verificación

- Tres salidas anotadas: con arreglo (pasa), sin arreglo (falla con el síntoma), restaurado (pasa).
- `diff` entre el archivo restaurado y la copia previa vacío.
- La suite completa pasa después de restaurar.
- Si la prueba no falló con el defecto, se informa que no cubre el fallo y no se da por cerrada (regla `verificar`).

## Qué se ajusta por proyecto

- Cómo se revierte un cambio en el sistema de control de versiones, o la copia manual si no hay.
- Comando de la prueba concreta y su formato de salida.
- Dónde se guarda la copia temporal y cuándo se borra.
- Qué defectos se pueden reintroducir en el entorno de trabajo y cuáles solo en una copia.
