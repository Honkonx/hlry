---
name: escribir-comprobaciones
description: Usar cuando falte fijar la prueba de que una tarea quedó cumplida, al redactar planes o goals de código, webs, juegos, textos o investigación, o si preguntan cómo se comprueba.
---

# Comprobaciones que no se dejan engañar

## Tres preguntas
1. ¿Falla ahora, antes del trabajo? Si pasa, no mide nada.
2. ¿Cuál es la forma más perezosa de aprobarla? Ciérrala.
3. ¿Da lo mismo si se repite? Sin red, hora ni azar sin fijar.

## Según lo que sea
- **Código:** una prueba de comportamiento, con casos que no salgan del propio código.
- **Web o interfaz:** recorrer la acción y mirar lo que queda en pantalla y guardado.
- **Juego:** reglas probadas aparte y una partida simulada con semilla.
- **Libro o documentos:** `hlry texto <archivo>` con `--min-palabras`, `--max-palabras`, `--contiene`, `--no-contiene` o `--seccion`.
- **Investigación:** que cada afirmación tenga fuente y que las rutas citadas existan.

## Lo que no juzga un programa
Va en `revision`: criterios concretos que se contestan citando el texto. "Está bien escrito" no es un criterio; "ningún capítulo contradice la edad del protagonista" sí.

## Ponerlas a prueba
Con la tarea ya hecha, `hlry mutar .` estropea el resultado a propósito: si una comprobación sigue en verde, es floja.
