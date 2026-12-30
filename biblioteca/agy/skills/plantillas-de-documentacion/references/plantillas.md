# Plantillas por tipo de documento

Copia solo los apartados que tengan contenido verificable. Los marcadores entre `<...>` se sustituyen; no se dejan como están. Todo ejemplo es ficticio.

## Presentación del proyecto

- **Qué es**: dos frases sobre el problema que resuelve.
- **Para quién es**: perfil de quien lo usa o lo mantiene.
- **Cómo se arranca**: comandos literales, en orden, con el resultado esperado de cada uno.
- **Estructura**: solo las carpetas que hace falta conocer, con una línea cada una.
- **Estado actual**: fecha, qué está verificado y contra qué (`SIN VERIFICAR` si no se comprobó).
- **Quién mantiene y dónde preguntar**: un responsable y un canal.
- **Otros documentos**: enlaces relativos a la guía de uso, decisiones y operación.

## Guía de uso de una interfaz

- **Qué se logra aquí**: el resultado, en una frase.
- **Antes de empezar**: lo que hace falta tener (cuenta, permiso, dato previo).
- **Pasos**: numerados, con el texto exacto de botones y campos.
- **Resultado esperado**: qué se ve o qué queda guardado al terminar.
- **Errores frecuentes**: el mensaje exacto y qué hacer con cada uno.
- **Lo que esta guía no cubre**: dos o tres casos vecinos, con el documento que sí los explica.

## Decisión técnica

- **Estado y fecha**: `propuesta`, `vigente` o `superada por <enlace>`.
- **Contexto**: el problema concreto y las restricciones reales.
- **Opciones consideradas**: de dos a cuatro, cada una con pros y contras observados.
- **Decisión**: la opción elegida y quién la tomó.
- **Consecuencias**: qué cambia, qué se compromete y qué queda abierto.
- **Cuándo revisarla**: condición medible (por ejemplo, un límite de volumen).
- **Fuentes**: archivos, mediciones o conversaciones registradas.

## Guía de operación

- **Qué cubre**: servicio, proceso o tarea.
- **Síntoma**: el texto exacto del error o el comportamiento observado.
- **Comprobación**: comando literal y resultado esperado; sin valores reales.
- **Acción de recuperación**: pasos numerados, con el riesgo de cada uno.
- **Cuándo escalar y a quién**: umbral concreto y contacto.
- **Datos sensibles**: los marcadores `<VARIABLE>` sustituyen a credenciales, rutas de equipo y direcciones.

## Registro de cambios

Una entrada por cambio, la más reciente arriba. Las entradas antiguas no se reescriben.

```text
## AAAA-MM-DD · <nombre corto del cambio>
- Cambio: <qué cambió y dónde, en una o dos líneas>
- Verificado: <comando o prueba> → <resultado observado>
- Sin verificar: <qué no se comprobó y por qué>
```

## Comentario en el código

Explica el porqué y la restricción que no se ve en el código. Ejemplo ficticio para una tienda de frutas:

```python
# Se redondea cada línea antes de sumar: el ticket se emite por línea,
# y sumar primero cambia el total en algunos casos con descuento.
# Detalle y ejemplo numérico: docs/decisiones/redondeo-lineas.md
total = sum(round(precio * cantidad, 2) for precio, cantidad in lineas)
```

No escribas lo que la línea ya dice (`# suma los precios`), ni fechas ni nombres de quien lo escribió.
