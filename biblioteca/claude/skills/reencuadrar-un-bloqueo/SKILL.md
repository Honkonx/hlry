---
name: reencuadrar-un-bloqueo
description: Usar cuando todos los intentos fallan o un requisito parece imposible y hay que cambiar la pregunta, por ejemplo "no hay manera de que funcione", "llevo horas con este error", "esto no se puede hacer", "prueba otra forma", con supuestos, restricciones reales y otra ruta.
---

# Reencuadrar un bloqueo

Cuando el camino previsto no funciona, deja de insistir en él. Separa las restricciones reales de los supuestos, reformula la pregunta en términos del resultado que se necesita y propone rutas distintas, probando la más barata primero. Un bloqueo se declara solo con la lista de intentos delante.

## Pasos

1. Escribe el bloqueo en una frase, con el error exacto o el requisito tal como lo dijo el usuario.
2. Lista los intentos hechos: qué se probó y qué resultado dio cada uno. Si son menos de tres, prueba al menos uno más antes de seguir.
3. Anota los supuestos: cada "esto tiene que ser así" que aparece en la conversación o en el código. Ejemplo: "la base debe ser la misma", "el cliente tiene que hacer clic".
4. Separa restricciones reales (física, legal, contractual, dinero, decisión del usuario) de supuestos. Solo las reales son fijas.
5. Para cada supuesto no real, pregunta qué cambiaría si fuera falso y qué ruta se abre.
6. Reformula la pregunta: en lugar de "cómo hacer X", pregunta "qué resultado necesita el usuario de X" y "qué otras rutas dan ese resultado".
7. Propón al menos dos rutas distintas: una que cambia un supuesto, otra que rodea el bloqueo. Cada una con coste, riesgo y qué queda sin cubrir.
8. Prueba la ruta más barata primero, con una prueba pequeña que pueda fallar.
9. Si ninguna ruta avanza sin una decisión o recurso que solo tiene el usuario, informa qué falta exactamente y qué lo desbloquearía.

## Cuándo NO usar

- Cuando el error tiene una causa conocida y basta con corregirla: no hace falta cambiar la pregunta.
- Como excusa para saltarse una restricción real, como un permiso, un límite de dinero o una norma.
- Cuando todavía no se ha hecho ningún intento. Primero se intenta.

## Excusas → realidad

| Excusa | Realidad |
|---|---|
| "No se puede" | ¿Qué resultado se necesita y qué ruta lo daría? Esa es la pregunta. |
| "Ya lo intenté todo" | Se muestra la lista de intentos con sus resultados. Si no cabe en una tabla, faltan intentos. |
| "Tiene que ser exactamente así" | Pregunta por qué. Muchas veces el motivo admite otra forma. |
| "Hay que dejarlo como imposible" | El bloqueo se declara con evidencia y con el dato que lo desbloquearía. |

## Errores comunes

- Repetir el mismo intento con pequeños retoques y llamarlo intento nuevo.
- Tratar un supuesto de costumbre como restricción real.
- Cambiar la pregunta para llegar a una respuesta cómoda y no al resultado pedido.
- Proponer rutas que cambian el requisito sin decírselo al usuario.

## Verificación

- Cada ruta propuesta tiene su coste, su riesgo y lo que deja fuera.
- La ruta probada tiene su resultado real anotado, no solo su descripción.
- Cada supuesto eliminado tiene la evidencia o la respuesta del usuario que lo descarta.
- Lo no probado se escribe como "no verificado" (regla `verificar`, regla `pedidos`).

Ejemplo ilustrativo: un generador de recetas solo emite en A4 y el cliente pide tarjetas A6 para la cocina. Supuesto: "tiene que ser A6". Pregunta: ¿para qué? Respuesta: para que quepan en el soporte de la cocina. Rutas: exportar A4 con dos recetas por hoja, o generar A6 con una plantilla propia. La primera se prueba antes porque no toca el generador.

## Qué se ajusta por proyecto

- Qué restricciones son reales en ese dominio y quién puede levantarlas (regla `verificar`).
- Cuántos intentos se exigen antes de declarar un bloqueo.
- Dónde se anota el bloqueo para que la siguiente sesión lo vea (regla `documentar`).
- Qué decisiones deben pasar por el usuario antes de cambiar el requisito (regla `pedidos`).
