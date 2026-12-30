---
name: detectar-tests-inestables
description: Usar cuando una prueba a veces pasa y a veces falla, cuando el resultado cambia entre ejecuciones o entre equipos, o cuando alguien propone volver a lanzarla sin mirar por qué. Palabras típicas como a veces falla, en mi equipo sí pasa, vuelve a correrla o es intermitente. Confirma repitiendo.
---

# Confirmar, localizar y arreglar pruebas que fallan a veces

Una prueba inestable no es una prueba que pasa: es una que oculta un defecto o una dependencia no controlada. Esta skill exige confirmar el fallo con un número, encontrar la fuente de la variación y arreglarla. Volver a lanzar la prueba hasta que salga verde no cuenta como arreglo.

## Pasos

1. Anota el fallo exacto: nombre de la prueba, mensaje textual, y en qué ejecución y en qué entorno apareció. Nada de "a veces".
2. Confirma repitiendo. Ejecuta la prueba aislada veinte veces seguidas y registra cuántas pasan. Si no reproduces el fallo, anótalo como "no reproducido", nunca como "arreglado".
3. Repite en el conjunto completo y, si la herramienta lo permite, en otro orden. Comprueba si el fallo depende del orden o de otra prueba.
4. Busca fuentes de variación: fecha u hora actual, orden de colecciones sin orden garantizado, generadores aleatorios sin semilla, red o servicios externos, puertos fijos, archivos temporales compartidos, estado global, concurrencia y esperas con tiempo fijo.
5. Aísla una fuente cada vez: sustitúyela por un valor fijo o un doble y vuelve a repetir. La que hace desaparecer el fallo es la causa probable.
6. Confírmala reintroduciendo la fuente: el fallo debe volver. Solo entonces se considera causa.
7. Arregla la causa, no el síntoma: fija la semilla, inyecta el reloj, espera una condición en lugar de un tiempo fijo, aísla el estado. No subas el tiempo de espera a ciegas ni añadas reintentos automáticos sin entender el origen.
8. Verifica: repite el arreglo cincuenta veces seguidas y el conjunto completo varias veces, todo en verde. Deja el caso como prueba permanente con un comentario que diga la causa.
9. Si no encuentras la causa, pon la prueba en cuarentena con una marca visible y una fecha, y registra el fallo con su dato exacto. Nunca la desactives en silencio.

## Cuándo NO usar

- Un fallo que aparece siempre: es un defecto normal, se depura directamente.
- Fallos de compilación o de instalación del entorno.
- Lentitud sin fallo: eso es rendimiento, no inestabilidad.

## Excusas → realidad

| Excusa | Realidad |
|---|---|
| "Vuelve a correrla y pasa" | Volver a lanzarla esconde el defecto. Se cuenta cuántas veces falló. |
| "Es el entorno" | Si el entorno es la causa, se describe cuál: ese también es el fallo. |
| "Subimos el tiempo de espera" | Un tiempo mayor solo oculta la carrera un rato más. |
| "Es rara, no vuelve a pasar" | Sin repetición no se sabe que está arreglada. |

## Errores comunes

- Declarar arreglado tras una sola ejecución en verde.
- Añadir reintentos que devuelven el verde sin causa conocida.
- Usar la fecha real o un número aleatorio sin fijarlos.
- Compartir archivos temporales o puertos entre pruebas que corren en paralelo.

## Verificación

- Antes del arreglo, el fallo se reprodujo con un número: por ejemplo "3 de 20".
- Después del arreglo: 50 de 50 en la prueba aislada, y varias ejecuciones en verde del conjunto.
- La causa se confirmó reintroduciéndola y viendo que el fallo vuelve.
- El caso queda como prueba permanente con la causa escrita.

Criterio de fondo: regla `verificar` y regla `qa`.

## Ejemplos

- Una prueba de reservas compara la hora de fin con la hora actual y falla cerca de medianoche. Se inyecta un reloj fijo y el fallo desaparece.
- Una prueba de inventario dependía del orden de un diccionario. Se ordena la salida antes de comparar.
- Dos pruebas de una biblioteca escriben en el mismo archivo fijo y, en paralelo, se pisan. Cada una usa su propio directorio temporal.

## Qué se ajusta por proyecto

- Comando de repetición del proyecto y número de repeticiones exigido.
- Herramienta de paralelismo y si las pruebas corren en orden aleatorio.
- Política de cuarentena: cuánto tiempo puede estar una prueba fuera y quién la revisa.
