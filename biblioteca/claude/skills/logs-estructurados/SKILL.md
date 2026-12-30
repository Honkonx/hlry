---
name: logs-estructurados
description: Usar cuando haya que añadir registros para diagnosticar un fallo o seguir una operación, por ejemplo "no sé por qué falla el cobro", "añade logs para ver qué pasa", "quiero rastrear una petición", "los mensajes de error no sirven", con campos, niveles y sin datos personales.
---

# Logs estructurados

Diseña los registros para que respondan a una pregunta concreta: campos fijos, niveles con significado, un identificador que una todos los eventos de una misma operación y ningún dato sensible. Un registro que solo dice "error" no sirve para diagnosticar.

## Pasos

1. Escribe la pregunta que el registro debe responder. Ejemplo: "¿por qué se rechazó la reserva 123?".
2. Elige los puntos de registro: entrada de la operación, decisiones que cambian el resultado, llamadas a sistemas externos, salida con resultado y duración, y errores.
3. Fija el esquema común: `marca_de_tiempo`, `nivel`, `evento`, `id_peticion`, `componente`, más los campos propios del caso. El mismo nombre siempre para el mismo dato.
4. Asigna niveles con significado: `error` para lo que requiere acción, `warn` para lo degradado pero funcional, `info` para hitos de negocio, `debug` para detalle que se puede apagar.
5. Genera un identificador de petición al entrar y pásalo a todos los registros de esa operación y a las llamadas salientes.
6. Excluye los datos sensibles: contraseñas, tokens, números de tarjeta, correos y teléfonos reales. Registra un identificador o un valor enmascarado.
7. Escribe en formato estructurado (una línea JSON por evento o pares clave-valor), nunca en frases libres.
8. Ejecuta una operación real en un entorno de prueba y lee el registro producido: ¿responde a la pregunta del paso 1?
9. Introduce a propósito un dato sensible ficticio y busca su cadena en el registro. Si aparece, corrige antes de dar por terminado.

## Cuándo NO usar

- Para trazar el tiempo de una función concreta: eso es medición de rendimiento.
- Para registrar el contenido completo de una petición con datos personales. Si hace falta, se decide con el responsable antes.
- Para cambiar el nivel de registro de un sistema en producción sin autorización.

## Excusas → realidad

| Excusa | Realidad |
|---|---|
| "Ya imprimo el error, basta" | Sin el identificador de petición y los datos de entrada, el error no se sigue. |
| "Lo registro todo en debug, por si acaso" | Genera volumen, oculta lo importante y arrastra datos sensibles. |
| "Pongo el correo para ayudar a localizarlo" | Un correo es un dato personal. Se usa un identificador interno. |
| "Lo ajusto cuando falle en serio" | El diagnóstico se necesita justo antes de que falle. Se diseña antes. |

## Errores comunes

- Mezclar nombres de campo (`id`, `idPeticion`, `request_id`) para el mismo dato.
- Registrar el objeto completo, que arrastra campos secretos sin que nadie lo note.
- Usar `error` para cualquier cosa, de modo que las alertas dejan de significar algo.
- Olvidar la duración: sin ella no se distingue un cuello de un fallo.

## Verificación

- Una operación real produce eventos con los campos del esquema y el mismo `id_peticion` en todos.
- La búsqueda del dato sensible ficticio no devuelve nada en el registro.
- El registro responde a la pregunta del paso 1, con el caso que la provocó.
- Los campos y niveles quedan documentados donde el equipo los consulta (regla `verificar`, regla `seguridad`).

Ejemplo ilustrativo: en una biblioteca de libros, un préstamo rechazado genera un evento `prestamo_rechazado` con `id_peticion: a1b2`, `nivel: warn`, `motivo: limite_de_prestamos` y `socio_id: S-0042` (dato ficticio). Con eso se responde por qué falló sin imprimir el nombre ni el correo del socio.

## Qué se ajusta por proyecto

- Qué datos son sensibles en ese dominio y cuáles se enmascaran (regla `seguridad`).
- Dónde se guardan los registros y durante cuánto tiempo.
- Qué nivel está activo en cada entorno.
- Cómo se documentan los campos para quien diagnostica (regla `documentar`).
