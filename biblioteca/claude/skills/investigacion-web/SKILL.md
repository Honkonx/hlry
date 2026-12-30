---
name: investigacion-web
description: Usar cuando haya que investigar una librería, herramienta, servicio o dato externo antes de usarlo, con preguntas como "¿esta librería sigue mantenida?", "busca cómo se configura X", "qué versión mínima exige Y", "cuál es el límite de este servicio" o "compara dos herramientas antes de elegir".
---

# Investigación web de una librería o dato externo

Antes de usar algo de fuera hay que saber qué dice su fuente oficial, qué dice la práctica actual y qué no se pudo confirmar. Esta skill organiza la búsqueda para que cada afirmación decisiva tenga fuente y fecha, y para que lo no confirmado quede separado. Las fuentes y fechas van en el informe que se entrega, no dentro de la pieza.

## Pasos

1. Escribe de 3 a 5 preguntas concretas que la decisión necesita responder. Por ejemplo: "¿qué versión mínima de runtime exige?", "¿existe una función para X?", "¿tiene un límite de peticiones por minuto?". Sin preguntas concretas la búsqueda se dispersa.
2. Antes de buscar, quita de las consultas cualquier dato privado: nombres de clientes o de personas, claves, rutas de equipo, nombres internos de proyecto, fragmentos de código propio. Busca con los términos genéricos del problema.
3. Haz al menos tres búsquedas desde ángulos distintos: el nombre oficial con la palabra "documentación", el problema formulado como uso ("cómo hacer X con Y"), y una búsqueda de cambios o incidencias ("changelog", "deprecated", "issues").
4. Abre primero las fuentes oficiales: la documentación del proveedor, la página del paquete en su registro, el repositorio del autor, las notas de versión. Después consulta fuentes de terceros para contrastar.
5. Para cada afirmación que decida algo, anota la fuente (nombre del documento y sección), la fecha de consulta o la versión que documenta, y si la leíste en el texto completo o solo en un resumen.
6. Contrasta cada dato decisivo con al menos dos fuentes independientes. Si solo existe una fuente oficial, dilo expresamente.
7. Separa el resultado en tres bloques: **confirmado** (fuente leída y vigente), **afirmado por fuentes sin contrastar** y **no encontrado o contradictorio**. Un dato que parece antiguo se marca como tal.
8. Cierra con la recomendación, marcada como opinión, y con lo que queda por comprobar en el entorno real.

Ejemplo: en una app de recetas que quiere leer un formato de imagen, la pregunta concreta es "¿lo lee y desde qué versión?". Se responde con la nota de versión oficial del paquete, no con un tutorial escrito hace años.

## Cuándo NO usar

- Para entender el código propio o la arquitectura del proyecto: eso se lee en el código.
- Para revisar un repositorio clonado o un paquete ya descargado: va en la skill `investigacion-profunda`.
- Para un dato que el usuario ya dio por confirmado: se reporta como dicho por el usuario y no se vuelve a buscar.
- Para decisiones sobre dinero, cuentas o credenciales de un servicio: la búsqueda orienta, pero la decisión la confirma el usuario.

## Excusas → realidad

| Excusa | Realidad |
|---|---|
| "Lo vi en un blog, debe ser así" | Un blog puede estar desactualizado. La fuente oficial manda. |
| "Tiene muchas estrellas, está bien" | La popularidad no es mantenimiento ni seguridad. Hay que mirar la fecha de la última versión y las incidencias abiertas. |
| "Busqué una vez y no salió nada, no existe" | Puede tener otro nombre. Hay que probar sinónimos y el registro oficial antes de descartarla. |
| "Pego el error completo en el buscador, es más rápido" | Puede filtrar rutas, nombres o claves. Primero se generaliza la consulta. |
| "El resumen de la herramienta de búsqueda dice que sí" | Un resumen no es la fuente. Hay que abrir el texto original. |

## Errores comunes

- Dar por vigente una versión sin mirar su fecha ni la de la documentación.
- Mezclar lo que dice la fuente con lo que se deduce de ella, sin marcar la diferencia.
- Contar como confirmado algo que apareció solo en un fragmento de resultado.
- Olvidar la versión: una respuesta válida para una versión mayor puede no valer para la siguiente.
- Buscar solo en un idioma cuando la documentación oficial está en otro.

## Verificación

- Cada pregunta de la lista tiene una respuesta marcada como confirmada, sin contrastar o no encontrada.
- Cada dato decisivo tiene fuente, sección y fecha en el informe.
- Ninguna consulta enviada contiene datos privados: se revisa la lista de búsquedas antes de cerrar.
- Lo no confirmado aparece separado y no sirve de base para una decisión.

## Qué se ajusta por proyecto

- Qué fuentes oficiales son de confianza en el dominio y cuáles se descartan de entrada.
- Dónde se guarda el informe de investigación del proyecto.
- Qué datos son privados en ese proyecto y no pueden salir en una búsqueda.
- Si el usuario exige una fuente concreta o un idioma determinado.

Enlaces de referencia: regla `investigacion`, regla `pedidos`, regla `seguridad`, regla `documentar`.
