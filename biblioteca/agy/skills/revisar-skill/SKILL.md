---
name: revisar-skill
description: Usar cuando haya que auditar una skill existente antes de conservarla, retirarla, fusionarla o adoptarla de fuera, con preguntas como "¿esta skill sirve?", "revisa si se activa con lo que pide la gente", "hay dos skills que hacen lo mismo".
---

# Revisar una skill antes de conservarla, retirarla o adoptarla

Una skill mal descrita no se activa. Una que solapa con otra compite con ella. Una que trae scripts o instrucciones ajenas puede cambiar el comportamiento sin que nadie lo note. Esta revisión convierte esas sospechas en un veredicto con evidencia: conservar, mejorar, fusionar, archivar o rechazar.

## Pasos

1. Lee la skill completa: cabecera, cuerpo, subcarpetas y scripts. Anota qué archivos cita el cuerpo y cuáles existen de verdad.
2. Prueba la activación. Escribe de 8 a 10 frases como las diría una persona, sin nombrar la skill, que deberían activarla, y de 4 a 6 que no deberían. Comprueba si la descripción recoge las palabras de las frases positivas y si las negativas quedan fuera.
3. Prueba el comportamiento. Sigue el cuerpo en un caso real o de prueba y anota qué cambia en el trabajo: qué archivos toca, qué comandos ejecuta, qué pregunta al usuario. Un cambio que no se puede describir es un riesgo.
4. Busca solapes. Compara con las otras skills del mismo entorno cuyo nombre o descripción se parezca y anota qué frases activarían ambas. Si dos cubren lo mismo, se propone fusionar o archivar una.
5. Revisa dependencias y riesgos: herramientas externas que usa, comandos que escriben o borran, scripts que se ejecutan, rutas fijas, claves o direcciones incrustadas, descargas, e instrucciones que piden saltar controles. Cada hallazgo se cita con archivo y línea.
6. Determina la procedencia: si el texto es propio, adaptado o copiado. Una pieza copiada sin adaptar no pasa como propia: se marca para reescribir o retirar.
7. Escribe el veredicto con un solo valor (conservar, mejorar, fusionar con otra, archivar o rechazar) y la evidencia de cada punto. Lista lo que no pudiste comprobar.
8. No cambies la skill durante la revisión. Los cambios se proponen aparte y se aplican cuando quien decide lo apruebe.

Ejemplo: una skill de avisos de devolución de libros dice "Usar cuando el socio pida avisos" y otra de agenda de reservas dice "Usar cuando el socio pida recordatorios". Al probar diez frases, ambas se activan con las mismas. El veredicto es fusionar, y la evidencia es la tabla de frases.

## Cuándo NO usar

- Para escribir una skill nueva desde una necesidad: eso es crear, no revisar.
- Para una regla o un agente: se revisan con su propio criterio.
- Para una herramienta que no es una skill, como un script suelto o un plugin: primero se identifica qué es.

## Excusas → realidad

| Excusa | Realidad |
|---|---|
| "Se ve bien leída, la conservo" | Leer no prueba que se active ni que haga lo que dice. Hay que probar frases. |
| "Tiene muchas líneas, debe ser completa" | La longitud no es calidad. Lo que cuenta es lo que cambia el comportamiento. |
| "La tomé de otro repositorio y la retoqué" | Un cambio cosmético no la vuelve propia. Hay que revisar la procedencia. |
| "Si el script no hace daño hoy, no pasa nada" | Un script que borra o descarga cambia con el entorno. Hay que leer su código. |
| "Quedan dos, ya se usarán las dos" | Dos skills que compiten confunden la activación. Hay que decidir cuál queda. |

## Errores comunes

- Dar veredicto mirando solo la descripción, sin abrir el cuerpo.
- Probar solo con frases escritas por quien hizo la skill.
- Pasar por alto archivos que el cuerpo cita y que no existen.
- Confundir "no se activa" con "no sirve". A veces el problema es solo la descripción.
- Aplicar a esta skill el veredicto de otra parecida sin revisarla también.

## Verificación

- Hay una tabla de frases de activación con el resultado de cada una: activa, no activa y cuál.
- Cada riesgo tiene archivo y línea.
- El veredicto es uno solo y su evidencia está citada.
- El informe dice qué no se probó, por ejemplo un script que no se ejecutó.

## Qué se ajusta por proyecto

- Qué skills son propias, cuáles adaptadas y cuáles de fuera, y dónde se guarda esa procedencia.
- Qué comandos y rutas están permitidos o prohibidos en ese entorno.
- Quién aprueba conservar, fusionar o archivar.
- Qué skills de fuera no se admiten de ninguna forma.

Enlaces de referencia: regla `verificar`, regla `pedidos`, regla `verificar`, regla `seguridad`.
