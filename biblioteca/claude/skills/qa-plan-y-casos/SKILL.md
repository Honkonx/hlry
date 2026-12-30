---
name: qa-plan-y-casos
description: Usar cuando hay que preparar un plan de pruebas o una lista de casos con datos, pasos y resultado esperado para una función, pantalla o entrega, con frases como «haz los casos de prueba», «qué casos faltan», «plan de pruebas», «con qué datos pruebo».
---

# Plan de pruebas y casos con datos, pasos y resultado esperado

Un caso de prueba dice qué datos se usan, qué pasos se siguen y qué resultado exacto se espera. Esta skill prepara el plan y los casos a partir de las reglas, y deja claro qué queda cubierto y qué no.

## Pasos

1. Fijar el alcance: qué entra, qué no entra y el nivel de exigencia del proyecto.
2. Listar las reglas que hay que probar y citar de dónde sale cada una (pedido, documento, o código con archivo y línea).
3. Por cada regla diseñar casos: camino feliz, límite inferior, límite superior, valor inválido, vacío, duplicado, permiso denegado y, si aplica, dos acciones a la vez.
4. Escribir cada caso con: identificador, precondición, datos exactos, pasos, resultado esperado (valor o estado guardado), tipo (automático o manual) y prioridad.
5. Usar datos concretos y ficticios. Si hay muchos casos con datos parecidos, una tabla de datos es más clara que repetir el texto.
6. Revisar la cobertura: cada regla tiene al menos un caso, y cada caso dice qué regla cubre. Lo que no queda cubierto se lista como riesgo aceptado o pendiente.
7. Definir el criterio de salida: qué casos deben pasar para entregar y cuáles pueden quedar abiertos con motivo.
8. Ejecutar y registrar el resultado real de cada caso: pasa, falla (con evidencia) o no se ejecutó (con motivo). Un caso no ejecutado no cuenta como aprobado.

## Cuándo NO usar

- Para explorar una aplicación sin guion: eso es exploración.
- Para decidir cuánto probar en total: eso es pruebas y QA.
- Para describir un fallo encontrado: eso es el informe de fallo.

## Ejemplos

| Id | Regla | Datos | Pasos | Resultado esperado |
|---|---|---|---|---|
| CP-03 | Un socio no puede tener más de 3 préstamos activos | Socio ficticio S-010 con 3 préstamos activos | Pedir un cuarto préstamo | Rechaza con «límite alcanzado»; no crea registro (se cuentan 3 activos antes y después) |
| CP-04 | El límite cuenta solo préstamos activos | Socio ficticio S-011 con 2 activos y 1 devuelto | Pedir un tercero | Acepta; quedan 3 activos |

## Excusas → realidad

| Excusa | Realidad |
|---|---|
| "Con el camino feliz basta." | Los fallos caros están en los límites y en los datos inválidos. |
| "Los casos son obvios, no hace falta anotarlos." | Sin resultado esperado escrito, cada persona decide qué es correcto. |
| "El resultado esperado es que funcione." | Hay que decir qué valor, qué estado y qué mensaje. |

## Errores comunes

- Resultado esperado vago ("muestra bien el total").
- Casos repetidos que prueban lo mismo con otro nombre.
- Datos reales o identificables copiados a los casos.

## Verificación

- Cada regla tiene al menos un caso, y la tabla de cobertura lo muestra.
- Cada caso ejecutado tiene resultado observado, no solo "pasa".
- Un caso que falla enlaza al informe de fallo. Ver regla `planes` para seguir el avance.

## Qué se ajusta por proyecto

- Formato de la tabla de casos y dónde se guarda.
- Qué casos son automáticos y cuáles manuales.
- Criterio de salida para cada entrega o nivel.
