---
name: arbitrar-planes
description: Usar cuando hay dos o más planes, propuestas o enfoques y hay que elegir uno, combinarlos o justificar la decisión, por ejemplo "compara estas dos propuestas", "cuál de los tres planes conviene", "mezcla lo bueno de cada uno", "decide entre estas opciones" con criterios explícitos.
---

# Arbitrar planes

Compara dos o más planes con criterios escritos antes de mirarlos, descarta los que fallan una restricción dura y decide: elegir uno, combinar piezas concretas o pedir la decisión al usuario. La puntuación sirve para ordenar la evidencia, no para ocultar un juicio.

## Pasos

1. Enumera las propuestas con una letra (A, B, C) y una frase que diga qué promete cada una.
2. Extrae el objetivo y las restricciones del pedido: plazo, presupuesto, datos que no pueden perderse, riesgo aceptable. Si el objetivo no está escrito, pregúntalo antes de comparar.
3. Define los criterios y su peso antes de leer las propuestas. Máximo cinco. Anótalos.
4. Separa restricciones duras (si fallan, la propuesta queda descartada) de criterios blandos (se puntúan).
5. Aplica primero las restricciones duras. Una propuesta que incumple una no se rescata con buena puntuación en lo demás.
6. Puntúa cada propuesta en cada criterio citando la parte del plan que lo sostiene. Sin evidencia, escribe "sin verificar", no un número.
7. Si ninguna propuesta gana, examina una combinación: toma piezas concretas de cada una y comprueba que no se contradicen entre sí.
8. Escribe la decisión: cuál se elige o qué se combina, por qué, qué se descartó y por qué, y qué riesgos se asumen.
9. Marca lo que decide el usuario (presupuesto, plazos externos, datos personales) y lo que queda abierto.

## Cuándo NO usar

- Cuando hay una sola propuesta: es una revisión, no un arbitraje.
- Cuando la decisión ya la tomó el usuario y solo pide ejecutarla.
- Cuando faltan los objetivos y el usuario no quiere definirlos: primero se aclaran.

## Excusas → realidad

| Excusa | Realidad |
|---|---|
| "La A parece la mejor, sigamos" | Sin criterios escritos, la preferencia pesa más que la evidencia. |
| "Sumo los puntos y gana el más alto" | Si una restricción dura falla, la suma no importa. |
| "Las tres tienen cosas buenas, las mezclo todas" | Las piezas combinadas pueden contradecirse. Hay que comprobarlo. |
| "Todas son iguales de buenas" | Eso se demuestra con criterios; si no se demuestra, se dice. |

## Errores comunes

- Definir los criterios después de leer, ajustándolos a la propuesta preferida.
- Dar la misma puntuación sin evidencia y presentarla como medida.
- Olvidar el coste de cambiar: una opción barata de hoy puede ser cara de mantener.
- Presentar la recomendación como decisión final cuando depende de un dato que solo tiene el usuario.

## Verificación

- Los criterios y pesos aparecen escritos antes de las puntuaciones.
- Cada puntuación cita la parte del plan que la respalda o dice "sin verificar".
- Las restricciones duras se aplicaron y se nombra la propuesta descartada por cada una.
- Si hay combinación, se comprobó que las piezas no se contradicen (regla `pedidos`, regla `verificar`).

Ejemplo ilustrativo: un sistema de reservas se migra. Plan A: rápido, sin pruebas automáticas. Plan B: dos semanas con pruebas. Plan C: por fases. Restricción dura: no perder reservas activas. A queda descartada por esa restricción. Entre B y C, los criterios son plazo y riesgo; B gana en riesgo, C en plazo. La decisión de plazo es del usuario.

## Qué se ajusta por proyecto

- Qué restricciones son duras en ese dominio (dinero, datos personales, plazos legales).
- Quién decide cada tipo de asunto (regla `verificar`).
- Dónde se registra la decisión elegida (regla `planes`, regla `documentar`).
- Cómo se presentan las preguntas abiertas al usuario (regla `pedidos`).
