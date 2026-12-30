---
name: guardia-de-documentacion
description: Usar cuando cambies código y haya que comprobar que la documentación, los comentarios y los ejemplos siguen siendo ciertos, o cuando alguien diga "revisa si el README sigue bien", "los ejemplos ya no funcionan", "la doc está desactualizada", "antes de subir comprueba los docs".
---

# Guardia de documentación

Mantiene la documentación alineada con el código. Localiza cada afirmación que el cambio pudo volver falsa, la contrasta con el comportamiento real y ejecuta los ejemplos en vez de leerlos. Un ejemplo que no se ha ejecutado no cuenta como documentación verificada.

## Pasos

1. Lista lo que cambió: `git diff --stat` o la lista de archivos tocados. Anota nombres de funciones, parámetros, rutas, variables de entorno y formatos de salida que cambiaron.
2. Busca esos nombres en la documentación: README, carpeta `docs/`, comentarios de cabecera, docstrings y bloques de ejemplo. Usa búsqueda literal, no memoria.
3. Clasifica cada coincidencia en tres grupos: sigue cierta, quedó falsa, no aplica. Anota archivo y línea.
4. Ejecuta cada ejemplo tal como está escrito, en un directorio temporal y con datos ficticios. Registra el comando y la salida real.
5. Si un ejemplo falla o su salida no coincide con la escrita, corrige el ejemplo o el texto. Si el error está en el código, no lo arregles aquí: repórtalo aparte.
6. Revisa los comentarios que describen comportamiento junto a las líneas modificadas. Si mienten, reescríbelos.
7. Comprueba que los enlaces internos a archivos y secciones apuntan a un destino que existe.
8. Anota en el registro de cambios qué documentos se actualizaron y con qué comando se comprobó cada uno.
9. Informa en tres listas separadas: comprobado y ejecutado, corregido, no comprobado y por qué.

## Cuándo NO usar

- Cambios que no alteran ningún nombre, comportamiento ni formato visible, como un renombre interno sin efecto externo.
- Documentos fechados (informes de auditoría, bitácoras): no se reescriben; se añade una nota nueva que enlaza al anterior.
- Cuando lo que se pide es escribir documentación nueva desde cero. Eso es otra tarea.

## Excusas → realidad

| Excusa | Realidad |
|---|---|
| "El ejemplo es obvio, no hace falta correrlo" | Los ejemplos fallan justo cuando algo cambió. Se ejecutan. |
| "Solo cambié un comentario" | Un comentario que describe mal el comportamiento engaña igual que un README. |
| "Los tests pasan, la doc debe estar bien" | Los tests no leen la documentación. |
| "Lo actualizo luego" | Sin registro, la siguiente persona sigue un ejemplo roto. |

## Errores comunes

- Buscar solo en el README y olvidar `docs/` o los docstrings.
- Ejecutar el ejemplo con un entorno configurado a mano que el lector no tendrá.
- Cambiar la salida esperada del ejemplo para que coincida con un error del código.
- Dejar en un ejemplo datos reales de una persona. Se usan siempre datos ficticios.

## Verificación

- Cada ejemplo revisado tiene su comando y su salida real anotados.
- La búsqueda literal de nombres cambiados se repitió tras las correcciones y ya no devuelve restos.
- Los enlaces internos apuntan a archivos existentes.
- El informe separa lo ejecutado de lo solo leído (regla `verificar`, regla `pedidos`).

Ejemplo ilustrativo: en una app de reservas se renombra `fecha_inicio` a `inicio`. Hay que buscar `fecha_inicio` en el README, en el ejemplo de `curl` y en el docstring de `crear_reserva`. El ejemplo se ejecuta con una reserva ficticia y la salida se compara con la escrita.

## Qué se ajusta por proyecto

- Qué documentos son vigentes y cuáles son fotos fechadas (regla `documentar`).
- Cómo se ejecuta cada tipo de ejemplo (comando, script, bloque de consola).
- Dónde se registran los cambios (regla `documentar`).
- Si la falla de un ejemplo es recurrente y debe automatizarse (regla `verificar`).
