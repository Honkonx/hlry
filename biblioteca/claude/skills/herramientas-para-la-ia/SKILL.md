---
name: herramientas-para-la-ia
description: Usar cuando se diseña una herramienta, orden o servidor MCP que va a usar un modelo, y hay que decidir nombre, parámetros, respuestas y errores para que la use bien. Frases típicas, el modelo no la usa, la llama mal, qué debe devolver.
---

# Herramientas que la IA usa bien

El modelo solo conoce el nombre, la descripción y lo que la herramienta le contesta.

## Diseño
- **Una intención por herramienta.** Mejor una que resuelve el caso completo que cinco que hay que encadenar.
- La descripción dice **cuándo** usarla y cuándo no, con las palabras que usaría la persona.
- Pocos parámetros, con nombres que se entiendan solos y valores cerrados cuando se pueda.
- La respuesta trae lo necesario para el siguiente paso, resumida; el volcado completo, solo si se pide.
- El error dice qué pasó y qué hacer distinto. "Falló" hace que reintente igual.
- Lo que cambia o borra va separado de lo que solo lee, y puede simularse.

## Probar
Dale a una sesión limpia varios pedidos escritos como los escribiría una persona, sin nombrar la herramienta. Cuenta cuántas veces la elige y la llama bien. Si falla, corrige el nombre o la descripción antes que el modelo.
