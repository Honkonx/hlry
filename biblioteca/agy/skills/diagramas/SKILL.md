---
name: diagramas
description: Usar cuando pidan dibujar arquitectura, flujo, secuencia, estados o datos, o un diagrama en Mermaid; frases como "haz un diagrama", "dibuja cómo funciona", "muéstrame el flujo", "esquema de tablas" o "diagrama de estados". Elige el tipo según la pregunta, incluye el camino de fallo y comprueba contra el código.
---

# Diagramas en texto (Mermaid)

Un diagrama contesta una pregunta concreta. Antes de dibujar se escribe esa pregunta en una frase, se elige el tipo que la responde y cada elemento se comprueba contra el código o el comportamiento real, no contra la memoria.

## Pasos

1. Escribe la pregunta que debe responder (por ejemplo: "¿qué ocurre al reservar mesa si el pago falla?").
2. Elige el tipo según la pregunta:
   - Partes y conexiones de un sistema: `flowchart` agrupado por capas.
   - Quién llama a quién y en qué orden: `sequenceDiagram`.
   - Decisiones con ramas: `flowchart` con rombos de decisión.
   - Estados válidos de un objeto y sus transiciones: `stateDiagram-v2`.
   - Entidades, claves y cardinalidad: `erDiagram`.
   - Clases solo si la pregunta trata de herencia o de contratos entre tipos.
3. Lista los elementos desde el código: funciones, tablas, valores de un campo de estado, llamadas externas, colas. Anota `archivo:línea` de cada uno en una nota junto al diagrama.
4. Dibuja primero el camino feliz y después el camino de fallo: validación rechazada, servicio externo caído, tiempo agotado, dato duplicado.
5. Si pasa de unos 15 nodos, parte en dos: una vista general y una de detalle.
6. Pon entre comillas dobles toda etiqueta que tenga paréntesis, dos puntos, comas, comillas o corchetes.
7. Renderiza el bloque con el renderizador disponible (la CLI oficial de Mermaid u otro visor). Si no hay ninguno, escribe "no renderizado" junto al diagrama.
8. Contrasta con el código: cada nodo, flecha o estado tiene fuente, y las fuentes citadas siguen existiendo.
9. Escribe una línea de lectura debajo: qué pregunta responde y qué deja fuera a propósito.

Ejemplos de los cuatro tipos más usados, con dominios ficticios, en `references/ejemplos.md`.

## Cuándo NO usar

- Una secuencia de pasos sin ramas ni tiempos: basta una lista numerada.
- Un concepto abstracto que no tiene elementos observables.
- Sustituir la tabla de datos o las reglas escritas: el diagrama resume, no reemplaza.

## Excusas → realidad

| Excusa | Realidad |
|---|---|
| "Es obvio, no hace falta contrastarlo" | Lo obvio es lo que cambia sin que nadie lo note; cada flecha necesita fuente. |
| "Un diagrama grande lo cubre todo" | Con muchos nodos nadie lo lee; se parte en vistas. |
| "Los fallos los dibujo después" | Sin camino de fallo el diagrama oculta lo que más se consulta. |
| "Se ve bien en el editor" | Sin renderizar no hay prueba: se escribe "no renderizado". |

## Errores comunes

- Nombres de nodo reservados como `end`, `subgraph`, `style`, `class` o `click`. Se renombran (`Fin`, `Grupo`).
- Etiqueta sin comillas con paréntesis o dos puntos: `A[Cobrar (tarjeta)]` falla; `A["Cobrar (tarjeta)"]` vale.
- Un nombre que empieza por `o` o `x` pegado a la flecha (`A-->oK`) puede leerse como extremo especial. Deja espacio y comprueba el render.
- Punto y coma dentro de un mensaje de secuencia: corta la línea. Usa coma.
- Estados con espacios sin alias: se declaran como `state "Texto con espacios" as s1`.
- Número de versión o fecha dentro del diagrama: se desfasa; va en la nota.
- Dos tipos de diagrama en el mismo bloque.

## Verificación

- El bloque renderiza sin error, o se dice "no renderizado".
- Cada elemento tiene `archivo:línea` en la nota.
- El camino de fallo aparece en el diagrama.
- La pregunta de la línea 1 se responde mirando solo el diagrama.
- Si el código cambia, el diagrama se revisa en la misma ronda (regla `documentar`).
- Lo que el diagrama no contesta se dice (regla `pedidos`).

## Qué se ajusta por proyecto

- Nombres de capas y componentes del proyecto (servicio, cola, base de datos).
- Carpeta donde viven los diagramas y si se generan desde el código (regla `documentar`).
- Renderizador que se usa para comprobar y dónde está instalado.
- Idioma de las etiquetas.
