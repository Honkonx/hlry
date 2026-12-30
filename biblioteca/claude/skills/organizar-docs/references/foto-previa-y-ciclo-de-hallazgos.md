# Foto previa a un cambio grande y ciclo de vida de los hallazgos

## Foto previa
Antes de un cambio de arquitectura grande, congelar el estado exacto anterior en un documento fechado (`docs/<carpeta de referencias>/<área>-estado-previo.md`, con la fecha dentro). No se actualiza después: es una foto; el estado actual vive en el documento vigente. Secciones:
- **Por qué se cambió:** el problema concreto que el estado anterior no resolvía.
- **Modelo de datos antes:** tablas, columnas y relaciones tal como estaban.
- **Puntos de llamada:** qué código leía y escribía ese modelo.
- **Brecha que exponía:** qué fallaba o era frágil, con precisión.

## Hallazgos de auditoría
Cada ronda de auditoría numera sus hallazgos con un prefijo propio. Viven en tres documentos de rol distinto: el **histórico** (foto de una ronda con el porcentaje resuelto por área), la **lista de pendientes** (lo que sigue abierto hoy) y el **registro de cambios** (lo ya resuelto, con su versión). Al cerrar un hallazgo se marca en los tres, no solo en la lista de pendientes, para que el histórico no quede desfasado.
