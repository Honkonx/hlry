---
name: seguridad-secretos
description: Usar cuando algo está a punto de subirse a un repositorio o compartirse (antes de commit o push), o cuando una clave, contraseña o token se ha filtrado, con frases como «¿puedo subir esto?», «he pegado una clave», «¿hay secretos aquí?», «se filtró un token», «limpia el historial».
---

# Antes de subir, buscar secretos; si uno se filtró, rotar primero

Un secreto que sale del equipo (en un commit, un push, un registro o un chat) se da por comprometido. Esta skill revisa lo que va a subirse con un escáner de patrones y una revisión humana de los nombres de archivo, y dice qué hacer si ya hubo una filtración. El escáner nunca muestra el valor encontrado.

## Pasos

1. Listar lo que entra: los archivos del cambio que se va a subir. Revisar también los nombres: `.env`, claves `.pem` o `.key`, bases de datos, respaldos, exportaciones reales, capturas y registros.
2. Ejecutar el escáner sobre esas rutas: `python scripts/escanear_secretos.py RUTA...`, desde la carpeta de esta skill o con la ruta a su archivo. Añadir `--datos-personales` si lo que se publica sale del entorno de trabajo.
3. Si sale código 1: abrir el archivo en la línea indicada, mirar el contexto sin copiar el valor a ningún sitio y tratarlo como secreto salvo prueba en contrario.
4. Quitar el valor del archivo: pasarlo a una variable de entorno o a un archivo local que git ignore. En su lugar queda el nombre de la variable o el marcador `[credencial omitida]`.
5. Si sale código 2: la revisión no está completa. Corregir el error (ruta inexistente, permisos) y repetir.
6. Si sale código 0: aun así revisar a mano los nombres y los archivos binarios. Un escáner solo ve patrones. Los avisos de "omitido" se revisan a mano.
7. Si el secreto ya se filtró (commit, remoto, registro o chat): rotarlo o revocarlo en el proveedor antes que nada. Después, si hace falta, limpiar el historial. Borrar el archivo no invalida nada.
8. Avisar a quien deba saberlo con archivo, fecha y tipo de secreto. Nunca el valor.
9. Anotar el incidente en el registro de fallas, sin el valor.

## Escáner: códigos de salida

| Código | Significado |
|---|---|
| 0 | Sin hallazgos en lo revisado |
| 1 | Hay hallazgos: revisar cada línea indicada |
| 2 | Error de uso o de lectura: la revisión no está completa |

La salida es `archivo:línea: regla`. Línea 0 significa hallazgo por nombre de archivo.

## Cuándo NO usar

- Para auditar un sistema ya desplegado por dentro: eso es una auditoría de seguridad.
- Para crear credenciales nuevas: eso lo hace el proveedor del servicio.

## Excusas → realidad

| Excusa | Realidad |
|---|---|
| "Es solo un token de prueba." | Un token con formato real da acceso real. Tratarlo como real. |
| "El repositorio es privado." | Los repositorios se clonan, se copian y a veces se hacen públicos por error. |
| "Ya borré el archivo." | Sigue en el historial y en cualquier copia que se hizo. |
| "Lo rotaré después." | Mientras no se rote, quien lo tenga puede usarlo. |

## Ejemplos

- Salida del escáner: `config/app.txt:3: token-github`. Acción: quitar el valor, usar una variable de entorno y rotar si ya salió del equipo.
- No: pegar la clave en el chat "para ver si funciona".
- Sí: "Hay una clave en la línea 3; la quité y la rotaré en el proveedor antes del push."

## Errores comunes

- Revisar solo lo nuevo y olvidar el historial en el primer push.
- Confiar en que el `.gitignore` protege algo ya versionado.
- Copiar el valor encontrado a un informe "para documentarlo".

## Verificación

- El escáner se ejecutó sobre las rutas que entran, y su salida se cita sin valores.
- Cada hallazgo tiene una acción: quitado, rotado o descartado con motivo.
- Un secreto filtrado se marca como rotado solo cuando el proveedor lo confirma. Ver regla `seguridad`.

## Qué se ajusta por proyecto

- Patrones propios del proyecto (formatos internos de claves).
- Dónde viven las variables de entorno y el archivo local ignorado.
- Quién recibe el aviso de una filtración.
