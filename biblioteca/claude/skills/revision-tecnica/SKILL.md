---
name: revision-tecnica
description: Usar cuando hay que revisar un cambio, un diff, un pull request o un diseño antes de aceptarlo, con frases como «revisa esto», «qué riesgos tiene», «se puede revertir», «está bien hecho»; cubre corrección, riesgos, pruebas y reversión, con hallazgos por severidad y un veredicto.
---

# Revisión técnica de un cambio o de un diseño

Revisar consiste en decidir, con evidencia, si el cambio hace lo que dice, qué puede romper, cómo se prueba y cómo se deshace. El resultado es una lista de hallazgos con severidad y un veredicto. No es una revisión de estilo ni una aprobación por confianza en quien lo escribió.

## Pasos

1. Fijar qué se revisa (el diff, el diseño o el pedido original) y escribir en una frase qué debe hacer el cambio. Si esa frase no se puede escribir, el primer hallazgo es ese.
2. Leer el cambio completo antes de comentar. Listar los archivos tocados y los que dependen de ellos: quien los llama, los contratos y los datos ya guardados.
3. Revisar la corrección: recorrer el camino feliz y al menos tres entradas límite (vacía, cero o negativa, muy grande, repetida, con caracteres raros). Comprobar el resultado, no solo que no da error.
4. Revisar los riesgos: datos que se pierden o se duplican, cambios de formato guardado, permisos, orden de las operaciones, concurrencia, errores que se callan y dependencias nuevas.
5. Revisar las pruebas: qué prueban, qué dejan sin probar y si alguna fallaría si se reintrodujera el error. Una prueba que pasa por casualidad no cuenta.
6. Revisar la reversión: si sale mal tras desplegarlo, cómo se vuelve atrás y qué datos quedan a medio camino. Un cambio sin camino de vuelta sube de riesgo aunque sea pequeño.
7. Clasificar cada hallazgo por severidad (tabla de abajo) y dar una recomendación concreta con archivo y línea.
8. Si el cambio es delicado (dinero, datos personales, permisos, borrados, migraciones o algo que quien pidió ya validó), hacer una segunda lectura adversarial: buscar cómo podría fallar, sin defender el cambio. La hace quien no lo escribió, o se hace con las preguntas escritas antes de abrir el diff.
9. Emitir el veredicto: aprobar, aprobar con cambios menores, pedir cambios o rechazar. Decir qué camino se recorrió y qué quedó sin revisar.

## Severidad

| Severidad | Significado | Bloquea |
|---|---|---|
| Crítica | Pierde o corrompe datos, expone información o rompe el flujo central | Sí |
| Alta | Un caso de uso real falla, o no hay camino de vuelta | Sí |
| Media | Error en un caso poco frecuente, o prueba que no cubre el riesgo | No, si se registra |
| Baja | Nombres, claridad o duplicación | No |

## Cuándo NO usar

- Para decidir si una idea conviene antes de diseñarla: eso es decidir por criterios.
- Para averiguar la causa de un fallo ya visto: eso es depurar.
- Para declarar que un producto está listo: eso lo decide el usuario, no la revisión.

## Excusas → realidad

| Excusa | Realidad |
|---|---|
| "Es un cambio pequeño." | Los cambios pequeños en validaciones y en formatos guardados causan los fallos más caros. |
| "Los tests pasan." | Los tests muestran que el código cumple lo que el test espera. Falta saber si el test espera lo correcto. |
| "Lo revisó quien lo escribió." | Quien escribe tiene la misma idea en la cabeza. En lo delicado hace falta otra lectura. |
| "Se revierte fácil." | Se revierte el código, no los datos ya escritos. Hay que comprobarlo. |

## Errores comunes

- Comentar el estilo y no seguir el flujo de los datos.
- Aprobar porque el diff parece ordenado.
- Dar hallazgos sin archivo, sin línea o sin decir cómo reproducirlos.
- Mezclar un hallazgo confirmado con una sospecha sin separarlos.

## Verificación

- Cada hallazgo cita archivo y línea y dice si se reprodujo o es sospecha.
- El veredicto dice qué se recorrió y qué quedó sin revisar.
- Una prueba nueva propuesta se comprueba: debe fallar con el error que pretende detectar.
- Ver regla `verificar` para el nivel de evidencia de cada afirmación.

## Qué se ajusta por proyecto

- Qué cuenta como cambio delicado en ese dominio.
- Quién hace la segunda lectura y cuándo es obligatoria.
- Dónde se registran los hallazgos (informe, registro de cambios, lista de pendientes).
