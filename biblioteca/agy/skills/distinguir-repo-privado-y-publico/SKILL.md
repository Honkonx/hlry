---
name: distinguir-repo-privado-y-publico
description: Usar cuando se va a hacer commit o push, al cerrar una ronda o antes de subir algo a un remoto, para comprobar si el repositorio es privado o público y aplicar el régimen que corresponde, privado, siempre documentación, memoria, commit y push sin preguntar; público o dudoso.
---

# Distinguir repositorio privado y público

La regla `cierre-y-commits` dice **qué** se cumple; esta skill solo comprueba cuál de los dos regímenes toca. Apoyos: regla `cierre-y-commits`, regla `seguridad`, regla `cierre-y-commits`, regla `verificar`.

## 1. Comprobar la visibilidad (cada vez, por remoto)
Ejecuta el script de la skill `cierre-de-ronda`:
```
python <ruta del script estado_del_remoto de la skill cierre-de-ronda>
```
Si el repositorio contiene otro con su propio git (una carpeta con remoto distinto), corre la comprobación dentro de cada uno: **cada remoto se trata por su propia visibilidad** y el permiso de uno no vale para el otro.

| Veredicto | Significa | Régimen |
|---|---|---|
| `AUTOMATICO` | privado confirmado | A |
| `PREGUNTAR` | público, o no se pudo comprobar | B |
| `SIN-REMOTO` / `SIN-GIT` | no hay a dónde subir | sin push |

## 2. Aplicar la regla
Con el veredicto a la vista, se sigue regla `cierre-y-commits`: allí están los pasos de cada régimen, lo que exige orden aparte y lo que se ajusta por proyecto.

## Cuándo NO usar
- Preguntas, opiniones o auditorías solo lectura: no hay commit ni push.
- No sustituye al escaneo de secretos ni a la verificación del cierre.

## Errores comunes
- Dar por privado un repositorio por su nombre o por memoria de otra sesión.
- Olvidar el segundo git de una carpeta anidada.

## Verificación
La salida del script (veredicto y visibilidad) está visible en la conversación antes de cualquier commit o push.
