---
name: documentar-desde-el-codigo
description: Usar cuando haya que entender y documentar un sistema sin documentación, heredado o escrito por otra persona; frases como "qué hace este código", "reconstruye la documentación", "no hay docs", "entiende esto antes de tocarlo" o "documenta lo que hace el módulo".
---

# Reconstruir qué hace un sistema leyendo su código

Cuando no hay documentación fiable, el código es la única fuente verificable. Esta skill recorre el sistema desde sus entradas hasta sus datos, saca reglas y casos límite, y deja escrito qué se vio, qué se dedujo y qué pregunta debe responder una persona.

## Pasos

1. Delimita el alcance: qué módulo o flujo, y qué entrega (un documento, una lista de reglas). Si la persona no lo dijo, pregunta una vez, con una propuesta concreta.
2. Localiza los puntos de entrada: `main`, rutas HTTP, comandos de consola, manejadores de eventos, tareas programadas, consumidores de colas. Búscalos con patrones del lenguaje (por ejemplo `def main`, `router.`, `@app.route`) y anota cada uno con `archivo:línea`.
3. Mapea los datos: modelos, esquemas, migraciones y constantes de estado. Anota campos y relaciones tal como están escritos en el código, no como suena su nombre.
4. Recorre un caso de punta a punta: desde la entrada hasta el dato guardado y la respuesta. Cada `if`, validación y cálculo del recorrido es una regla candidata.
5. Extrae las reglas de negocio de las condiciones, constantes, validaciones y mensajes de error. Cada regla lleva enunciado, `archivo:línea` y su estado (visto o inferido).
6. Busca los casos límite: valores nulos, vacíos, duplicados, límites numéricos, fechas y zonas horarias, reintentos, errores de red. Las pruebas existentes muestran lo que se espera; que no existan es un hallazgo, no una prueba de que el caso no ocurre.
7. Separa en tres etiquetas: **Visto** (leído en una línea concreta, y comprobado si se pudo ejecutar), **Inferido** (deducido de nombres o patrones; se dice qué lo sugiere) y **Preguntar** (lo sabe solo la persona: por qué existe, qué es normal en producción, qué pasa cuando falla).
8. No ejecutes contra datos reales ni imprimas secretos. Si hay que correr algo, usa datos ficticios en un entorno aislado. De la configuración anota si una variable existe, nunca su valor.
9. Escribe el documento con fecha y alcance en la cabecera, las reglas en tabla y las preguntas numeradas al final.
10. Revisa la separación: ninguna afirmación "visto" sin cita, ningún "inferido" presentado como cita, y ninguna pregunta escondida dentro del texto.
11. Si el recorrido se puede ejecutar de forma segura, ejecútalo y anota el resultado obtenido; si no, di que no se ejecutó.

## Cuándo NO usar

- Una sola función con una pregunta concreta: basta leerla y responder.
- Existe documentación vigente: compárala con el código en lugar de rehacerla.
- Auditoría de seguridad: es otro trabajo, con otro alcance.

## Excusas → realidad

| Excusa | Realidad |
|---|---|
| "El nombre de la función dice lo que hace" | El nombre es una intención; el código es el comportamiento. |
| "El README lo explica" | Un README puede estar desactualizado; se contrasta con el recorrido. |
| "Es un comentario viejo, así que es así" | Los comentarios envejecen; cuenta lo que el código ejecuta. |
| "Es obvio que esto no pasa" | Sin prueba ni cita es una inferencia y se etiqueta como tal. |

## Errores comunes

- Mezclar lo visto con lo inferido en el mismo párrafo.
- Documentar lo que el código debería hacer en lugar de lo que hace.
- Olvidar el camino de error: se documenta el éxito y se pierde la regla más útil.
- Copiar valores de configuración o credenciales de ejemplo al documento.
- Contar como regla un bloque de depuración o código muerto sin comprobarlo.

## Verificación

- Cada regla "visto" tiene su `archivo:línea` abierto en esta ronda.
- Cada "inferido" dice qué lo sugiere y qué prueba lo confirmaría.
- Hay una lista de preguntas numeradas dirigida a una persona concreta.
- No aparece ningún secreto, valor de configuración real ni dato personal (regla `seguridad`).
- El documento dice qué no se leyó ni se ejecutó (regla `verificar`).
- Lo que responda la persona se registra en el documento; hasta entonces no se da por cierto (regla `pedidos`).

## Qué se ajusta por proyecto

- Lenguajes y patrones de búsqueda para encontrar los puntos de entrada.
- Carpeta donde se guarda el documento de estado actual (regla `documentar`).
- Quién responde las preguntas y por qué canal.
- Entorno seguro disponible para ejecutar el recorrido.
