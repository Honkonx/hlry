---
name: auditoria-integral
description: Usar cuando haya que revisar un proyecto entero por áreas sin cambiar nada, por ejemplo "audita todo el proyecto", "haz un repaso general", "qué está mal en el sistema", "revisión completa de seguridad, calidad y documentación", con hallazgos ordenados por severidad.
---

# Auditoría integral

Revisa un proyecto completo, área por área, en modo solo lectura. Cada hallazgo lleva archivo y línea, evidencia y severidad, y se marca como confirmado, inferido o sin verificar. El resultado es un informe; no se aplica ningún arreglo.

## Pasos

1. Fija el alcance: carpetas incluidas, excluidas y nivel de madurez declarado si existe. Si no se dice, pregunta una vez.
2. Anota el estado de partida con `git status` (o equivalente) y confirma que solo se usarán comandos de inspección: listar, contar, buscar y leer. Nada se instala, compila, ejecuta ni modifica.
3. Divide en áreas: código de la aplicación, datos y configuración, seguridad (secretos, permisos, entradas), pruebas, documentación, dependencias y operación (despliegue, registros). Una tabla con el alcance de cada área.
4. Recorre cada área con una lista de comprobaciones concretas. Registra cada hallazgo con archivo y línea, lo observado y la evidencia (texto o salida del comando).
5. Asigna severidad: crítica (dato real expuesto o pérdida de datos posible), alta (fallo en un flujo principal), media (fallo en un caso raro o deuda que bloquea cambios), baja (estilo o mejora menor).
6. Marca el estado de cada hallazgo: confirmado (visto en código o salida), inferido (deducido, no reproducido) o sin verificar.
7. Elimina duplicados y agrupa los hallazgos con la misma causa.
8. Ordena por severidad y después por área. Cada hallazgo lleva una propuesta de arreglo, no un arreglo aplicado.
9. Cierra con un resumen: cantidad por severidad, áreas que no se revisaron y por qué, y lo que no se pudo comprobar sin ejecutar.
10. Repite `git status` al final y confirma que no cambió nada.

## Cuándo NO usar

- Cuando se pide corregir algo concreto: eso es un cambio, no una auditoría.
- Cuando se pide una revisión de un solo cambio o de una sola función: basta una revisión dirigida.
- Cuando el alcance no se puede fijar y el usuario no quiere fijarlo.

## Excusas → realidad

| Excusa | Realidad |
|---|---|
| "Para ver bien hay que ejecutarlo" | La auditoría es de lectura. Lo que solo se ve ejecutando se marca "sin verificar". |
| "Revisé todo" | Se dice qué áreas se revisaron, con qué lista, y cuáles no. |
| "Este hallazgo es obvio, no hace falta citarlo" | Sin archivo y línea nadie puede comprobarlo ni arreglarlo. |
| "Pego el valor del secreto para que se vea" | Nunca. Se cita archivo y línea y el tipo de secreto, sin el valor. |

## Errores comunes

- Dar por revisado un área con solo leer el README.
- Mezclar hallazgos confirmados con sospechas en la misma lista sin marcarlos.
- Subir la severidad sin la evidencia que la justifique.
- Copiar en el informe el contenido de un archivo de configuración con credenciales.

## Verificación

- Cada área tiene su lista de comprobaciones y su estado: revisada, parcial o no revisada.
- Todo hallazgo crítico o alto tiene archivo, línea y evidencia citada.
- El informe no contiene ningún valor de secreto (regla `seguridad`).
- El `git status` inicial y el final coinciden: la auditoría no modificó nada (regla `verificar`, regla `pedidos`).

Ejemplo ilustrativo: en una app de biblioteca, `config/ejemplo.json:12` guarda una clave de servicio en texto claro. Severidad crítica, estado confirmado, propuesta: moverla a una variable de entorno y rotarla. El informe no reproduce el valor.

## Qué se ajusta por proyecto

- Qué áreas existen y cuáles son prioritarias para ese negocio.
- Las comprobaciones propias de cada área (por ejemplo, datos personales o dinero).
- Dónde se guarda el informe y si es una foto fechada (regla `documentar`).
- Qué hallazgos pasan a pendientes y quién decide su orden (regla `planes`, regla `verificar`).
