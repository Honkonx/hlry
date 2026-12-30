---
name: leer-la-documentacion-oficial
description: Usar cuando vayas a usar una API, una función, una opción de configuración o un formato de archivo que no dominas del todo, o cuando algo falla por un parámetro que no esperabas. Palabras típicas como mira la documentación de esta versión, no sé si este parámetro existe o cómo se usa esta función.
---

# Leer la documentación oficial de la versión instalada antes de usar algo

Esta skill evita escribir llamadas de memoria. Una API, una opción o un formato cambian entre versiones, y lo que se recuerda puede pertenecer a una versión anterior. Antes de escribir el código, se localiza la documentación que corresponde a la versión realmente instalada y se copian de ahí el nombre exacto, los parámetros y el formato.

## Pasos

1. Identifica qué no dominas: nombre de la función, opción, campo del formato o comando. Escríbelo en una línea.
2. Averigua la versión instalada en este entorno con el gestor de paquetes o con la opción de versión de la herramienta. No uses la versión que recuerdas.
3. Localiza la documentación de esa versión. Prefiere la que viene con el paquete instalado (ayuda integrada, comentarios de código, `--help`) antes que la web. Si usas la web, que sea la de la versión coincidente.
4. Busca el elemento exacto y anota su firma, los parámetros obligatorios, los valores por defecto, lo que devuelve y las excepciones. Cita la página o el archivo.
5. Escribe una prueba mínima de una línea que llame al elemento tal como lo documenta, y ejecútala.
6. Si la documentación y el comportamiento no coinciden, manda lo que ocurre al ejecutar, y anota la discrepancia con su fecha.
7. Solo después integra el código en el proyecto. Si el proyecto lo exige, deja escrita en el área de código la versión usada.
8. Si no existe documentación para la versión instalada, dilo. Usa la prueba mínima como única fuente y marca el riesgo en el informe.

## Cuándo NO usar

- Para algo que ya existe en el proyecto y se usa igual en otro sitio: basta con leer ese código.
- Para lógica propia del proyecto que no depende de ninguna dependencia externa.
- Para preguntas conceptuales que no dependen de una versión, por ejemplo qué es una tabla de dispersión.

## Excusas → realidad

| Excusa | Realidad |
|---|---|
| "Esta función siempre fue así" | Los nombres y parámetros cambian entre versiones; se comprueba en la instalada. |
| "Ya lo usé en otro proyecto" | Ese proyecto pudo usar otra versión. Se confirma aquí. |
| "Lo busco si da error" | Un error tardío cuesta más que una lectura de dos minutos. |
| "La documentación es muy larga" | Basta la sección del elemento; no hace falta leer todo. |

## Errores comunes

- Copiar un ejemplo de un foro sin mirar a qué versión corresponde.
- Usar la documentación de la última versión cuando el proyecto fija otra.
- Dar por bueno un parámetro porque "no da error": algunos se ignoran en silencio.
- Confundir el nombre del paquete instalado con el del módulo que se importa.

## Verificación

- El elemento usado aparece en la documentación de la versión instalada, con cita.
- La prueba mínima se ejecuta y su salida coincide con lo documentado. Se mira el resultado, no solo el código de salida.
- Si un parámetro se ignora en silencio, hay una comprobación del efecto que lo demuestra.
- El informe dice contra qué versión se verificó: "verificado contra la versión X del paquete Y".

Criterio de fondo: regla `verificar` y regla `pedidos`.

## Ejemplos

- En una librería de reservas cambió el nombre del parámetro de fecha. Se leyó la ayuda de la versión instalada, se ejecutó una llamada de prueba y el parámetro nuevo sí aplicó el filtro.
- Un formato de exportación de inventario exige una cabecera. Se consultó el esquema oficial y se comprobó con un archivo de dos filas.
- Una herramienta para catálogos de biblioteca tiene una opción de sobrescritura. Se leyó su ayuda local antes de escribir el script.

## Qué se ajusta por proyecto

- Dónde están las fuentes oficiales de cada dependencia y si se permite consultar la web.
- Qué versiones fija el proyecto y en qué archivo se declaran.
- Si el proyecto exige dejar la versión citada en el código o en la documentación del área.
