---
name: pruebas-y-qa
description: Usar cuando hay que decidir qué probar y cuánto, o si un cambio está listo para entregar, con frases como «qué tengo que probar», «cuántas pruebas hacen falta», «esto está para entregar», «qué riesgo queda»; sirve en cualquier lenguaje.
---

# Qué probar, cuánto y si un cambio está para entregar

Esta skill fija el alcance de las pruebas según el riesgo y saca una conclusión honesta de lo probado. No depende del lenguaje: habla de comportamiento observable, no de un framework concreto.

## Pasos

1. Fijar el nivel de exigencia que declara el proyecto (prueba de concepto, producto mínimo o producción). Si no está declarado, preguntar antes de decidir cuánto probar.
2. Listar los flujos que usa una persona (el camino feliz) y los que más duele que fallen. Ordenarlos por impacto multiplicado por probabilidad.
3. Elegir la capa para cada flujo: pruebas de reglas (cálculos y validaciones) para la lógica pura; pruebas con la base, archivos o servicios reales para la integración; y al menos un recorrido de punta a punta por cada flujo de persona.
4. Armar la matriz de estados: vacío, uno, muchos, límite, inválido, sin permiso, servicio caído, doble envío, sesión caducada. Priorizar por riesgo y anotar lo que queda fuera.
5. Preparar datos ficticios o anonimizados, escritos a mano o generados con una semilla fija que se anota. Nunca datos reales de personas ni de dinero.
6. Ejecutar y mirar el efecto: qué quedó guardado, qué se envió, qué se mostró. El código de salida y un mensaje de éxito no bastan.
7. Hacer la contraprueba: reintroducir el defecto en una copia y confirmar que la prueba falla. Si no falla, la prueba no protege nada.
8. Decidir si entrega: decir en qué peldaño está (escrito, arranca, funciona en pruebas, funciona en uso real controlado), qué se probó y qué no.

## Cuándo NO usar

- Para escribir un informe de un fallo concreto: eso es triaje de fallos.
- Para redactar la lista completa de casos con datos y resultados: eso es el plan de casos.
- Para recorrer una aplicación como lo haría una persona sin guion: eso es exploración.

## Excusas → realidad

| Excusa | Realidad |
|---|---|
| "Tiene cobertura alta, está bien." | La cobertura mide líneas ejecutadas, no si el resultado es correcto. |
| "Lo probé yo y funcionó." | Una prueba sin registro no se puede repetir ni comparar. |
| "Falta poco para entregar, lo probamos después." | Lo no probado se entrega como riesgo. Decir cuál. |
| "Es solo un cambio de texto." | Un texto cambia validaciones, búsquedas y pruebas que comparan cadenas. |

## Ejemplos

- No: "Probé el camino feliz; el flujo de reservas está verificado."
- Sí: "Reservas: camino feliz y dos límites (aforo completo, fecha pasada) ejecutados con datos ficticios. Sin probar: pago con tarjeta real, que no está permitido en este entorno."

## Errores comunes

- Probar solo el camino feliz y declarar el flujo verificado.
- Usar datos reales de personas o de dinero "porque son más realistas".
- Dar por pasada una prueba que no se ejecutó: un caso sin ejecutar no cuenta como aprobado.
- Anunciar "listo" sin decir en qué peldaño está.

## Verificación

- Cada afirmación de "probado" cita qué se ejecutó y el resultado observado.
- Cada defecto corregido tiene una prueba que falla con el defecto y pasa con la corrección.
- El informe separa lo verificado, lo no verificado y el riesgo residual. Ver regla `qa` y regla `verificar`.

## Qué se ajusta por proyecto

- Qué significa "uso real" y qué entorno es el de pruebas.
- Los comandos concretos de prueba de cada plataforma.
- El criterio de salida: qué casos deben pasar para entregar.
