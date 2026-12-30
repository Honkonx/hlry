---
name: decidir-por-criterios-y-registrar
description: Usar cuando el usuario delega una elección o cuando hay que escoger entre opciones técnicas con consecuencias, para comparar con criterios como compatibilidad, escalabilidad y reversibilidad, elegir una, y dejar escrito por qué y cuál fue la segunda opción.
---

# Decidir por criterios y dejar el registro

> Reglas: regla `pedidos`, regla `pedidos`, regla `autonomia`, regla `documentar`.

Propósito: cuando la elección es del asistente, que no sea un gusto: se comparan opciones reales con criterios dichos de antemano, se elige una y queda por escrito por qué ganó y cuál quedó segunda, para que otra persona (o el usuario mañana) pueda revisarla o cambiarla.

## 1. Comprobar que la decisión es tuya
Es del asistente si el usuario la delegó con palabras claras o si cae dentro del alcance ya concedido. **No es del asistente** (se pregunta una vez, con recomendación): dinero o cuota, credenciales, publicar o borrar sin vuelta atrás, archivos protegidos, contenido creativo del usuario, nivel de madurez del proyecto y cualquier cosa que él haya reservado. Una frase de ejemplo ("algo tipo X") no es delegación: ver `interpretar-ejemplos`.

## 2. Reunir opciones reales
- Mínimo dos que de verdad se podrían usar, más "dejarlo como está" si aplica. Una opción de relleno no cuenta.
- Si solo hay una viable, se dice y se registra por qué las demás se descartaron.
- Antes de comparar, verificar lo que se pueda en el proyecto (versiones, lo ya instalado, lo que otras piezas usan): lo verificado se marca así; lo supuesto se rotula "supuesto".

## 3. Criterios (4 a 6 de los que importen, fijados antes de puntuar)
| Criterio | Pregunta |
|---|---|
| Compatibilidad | ¿encaja con lo que ya hay (stack, versiones, reglas, formato de datos)? |
| Escalabilidad | ¿aguanta 10 veces más piezas, datos o usuarios sin rehacerse? |
| Mantenimiento | ¿cuánto cuesta mantenerlo y quién lo entiende? |
| Reversibilidad | ¿cuánto cuesta volver atrás si me equivoco? |
| Riesgo y seguridad | ¿qué puede salir mal y con qué efecto? |
| Costo y licencia | ¿cuesta dinero, cuota o tiene condiciones? |
| Esfuerzo | ¿cuánto trabajo hasta tenerlo funcionando y verificado? |
Los criterios de **veto** (licencia incompatible, riesgo de seguridad, incompatible con lo existente) se aplican primero: una opción vetada no puntúa. Se pesan solo si los pesos cambian el resultado; si no, no se inventan.

## 4. Elegir
1. Puntuar cada opción por criterio con una frase de evidencia (verificado o supuesto), no con un número suelto.
2. Si dos opciones quedan a menos de un criterio de distancia, gana la más reversible y simple; se dice que fue un empate.
3. Fijar el **disparador de revisión**: qué hecho haría elegir la segunda opción (por ejemplo, "si el volumen pasa de X" o "si la versión Y deja de soportarse").

## 5. Registrar (en el mismo turno)
- Un archivo por decisión con la plantilla `references/plantilla-decision.md`, en la carpeta de decisiones del proyecto (regla `documentar`): fecha dentro, estado `vigente`, opciones, tabla de criterios, **elegida y por qué**, **segunda opción y cuándo se cambiaría**, lo no verificado y cómo volver atrás.
- Comprobarlo con `python scripts/validar_decision.py <archivo.md>` (solo lectura).
- Si es durable, una línea en la memoria del proyecto que enlace al archivo (regla `memoria`); no se copia la tabla.
- Decirlo al usuario en una frase en la respuesta: qué se eligió, la alternativa y dónde está el registro. Una decisión cambiada después no se reescribe: la anterior pasa a `superada por …` y se añade una nueva.

Para una decisión grande o una migración: antes de elegir, interrogar el plan (`references/interrogar-un-plan-grande.md`).

## Cuándo NO usar
- Elecciones triviales y reversibles de un minuto (nombre de una variable, orden de dos secciones): se decide y ya.
- Decisiones del usuario o que él ya tomó: se ejecutan sin reabrirlas.
- Cuando faltan datos que se pueden averiguar con una lectura segura: primero se averigua.

## Excusas → realidad
| Excusa | Realidad |
|---|---|
| "Es obvio cuál es mejor" | Lo obvio se escribe en tres líneas; si no cabe, no era obvio. |
| "Ya lo expliqué en el chat" | El chat no lo ve la próxima sesión; el registro sí. |
| "La segunda opción no importa" | Es la que se usará si la primera falla: sin ella no hay plan B. |
| "Me llevó mucho elegir, registro después" | Después se reconstruye de memoria y se pierde el porqué: se escribe al elegir (regla `documentar`). |

## Errores comunes
- Puntuar con números sin evidencia: da apariencia de rigor y esconde el supuesto.
- Elegir primero y buscar criterios que lo justifiquen.
- Registrar solo la ganadora, sin la segunda ni el disparador de revisión.

## Verificación
- El archivo pasa `validar_decision.py` y nombra la opción elegida, la segunda y el disparador.
- Cada afirmación de la tabla dice si es verificada o supuesta, y lo verificado se puede reproducir con un comando o `archivo:línea`.
- La respuesta al usuario menciona la alternativa y el lugar del registro.
