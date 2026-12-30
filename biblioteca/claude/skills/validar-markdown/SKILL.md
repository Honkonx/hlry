---
name: validar-markdown
description: Usar cuando haya que entregar o revisar un documento Markdown antes de darlo por bueno; frases como "revisa que no haya enlaces rotos", "la tabla se ve mal", "comprueba las anclas", "¿se dibuja el diagrama?" o "valida el documento". Comprueba enlaces, anclas, tablas, bloques de código, títulos y diagramas Mermaid.
---

# Validar un documento Markdown antes de entregarlo

Un documento está listo para entregar cuando sus enlaces apuntan a algo que existe, sus tablas y bloques de código se cierran bien, sus títulos tienen jerarquía y sus diagramas se dibujan. Esta skill comprueba cada punto con búsqueda y lectura, arregla lo roto y vuelve a comprobar lo arreglado.

## Pasos

1. Lista solo los archivos `.md` que se entregan o se tocaron; no revises el repositorio entero.
2. Enlaces relativos: para cada `[texto](ruta)`, comprueba que el archivo existe. La ruta se resuelve desde la carpeta del documento, no desde la raíz del proyecto.
3. Anclas (`ruta.md#seccion`): compáralas con el identificador que genera cada título del archivo de destino. Usa las reglas de la plataforma donde se publica. En GitHub: minúsculas, espacios a guiones, signos de puntuación fuera, acentos conservados y títulos repetidos con `-1`, `-2`. Si no se puede confirmar la regla, se marca "no verificado".
4. Enlaces externos: se listan. Solo se comprueban si la persona lo pide y hay conexión; en ese caso se anota la fecha de la comprobación.
5. Tablas: cada fila tiene las mismas celdas que la cabecera; el separador `|---|` va justo debajo; una barra dentro de una celda se escribe `\|`; hay una línea en blanco antes de la tabla.
6. Bloques de código: cada apertura de tres comillas invertidas se cierra con otras tres. Cuenta aperturas y cierres con búsqueda. Cada bloque lleva lenguaje (`mermaid`, `python`, `text`).
7. Títulos: un solo `#` por documento; no se salta de `##` a `####`; sin punto final.
8. Diagramas: cada bloque `mermaid` se renderiza con el renderizador disponible. Si no hay ninguno, el informe dice "no renderizado", nunca "se ve bien".
9. Arregla los fallos típicos de Mermaid: pon entre comillas las etiquetas con paréntesis, comas o dos puntos; renombra nodos con palabras reservadas (`end`, `subgraph`, `style`, `class`, `click`); quita el punto y coma dentro de los mensajes de secuencia.
10. Vuelve a correr los pasos 2 a 8 sobre lo que cambiaste y, al final, sobre el documento completo una vez.
11. Informa por separado: comprobado (con el comando o la búsqueda), no comprobado (y por qué) y arreglado (`archivo:línea`).

## Cuándo NO usar

- Documentos de un párrafo sin enlaces, tablas ni diagramas.
- Revisión de estilo o de ortografía: esta skill mira la estructura, no la redacción.
- Archivos que no son Markdown.

## Excusas → realidad

| Excusa | Realidad |
|---|---|
| "El enlace debe de existir, lo vi antes" | Los archivos se mueven; se comprueba ahora. |
| "Se ve bien en mi editor" | Cada visor interpreta distinto; la prueba es el render de la plataforma o de un renderizador. |
| "Es un fallo menor, no lo arreglo" | Un enlace roto en un documento entregado es lo primero que encuentra el lector. |
| "Lo arreglo y ya" | Un arreglo sin volver a comprobarlo es una suposición. |

## Errores comunes

- Enlace relativo calculado desde la raíz del proyecto en vez de desde la carpeta del documento.
- Ancla con mayúsculas o acentos mal escritos: el destino genera otro identificador.
- Bloque de código sin cerrar dentro de una lista: todo lo que sigue sale como código.
- Tabla sin línea en blanco previa, o con una barra `|` sin escapar dentro de una celda.
- Dos títulos `#` en el mismo documento.
- Mermaid con texto sin comillas (paréntesis, dos puntos, comas).

## Verificación

- Cada enlace relativo resuelve a un archivo existente; la lista de comprobados va en el informe.
- Cada ancla coincide con un título del destino según la regla de la plataforma.
- Aperturas y cierres de bloques de código son iguales, por archivo.
- Todas las filas de cada tabla tienen las mismas celdas que la cabecera.
- Cada bloque Mermaid está renderizado o marcado "no renderizado".
- El informe separa comprobado, no comprobado y arreglado (regla `verificar`).

## Qué se ajusta por proyecto

- Plataforma donde se publica (reglas de anclas y de tablas).
- Renderizador disponible para Mermaid y dónde está instalado.
- Carpetas de documentación que se revisan por defecto.
- Si los enlaces externos se comprueban y con qué frecuencia.
