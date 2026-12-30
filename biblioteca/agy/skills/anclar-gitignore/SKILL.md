---
name: anclar-gitignore
description: Usar cuando un archivo o carpeta nuevo no aparece en git, cuando git ignora algo que no debería, o cuando hay que añadir reglas al .gitignore sin tapar código ni dejar ver secretos. Frases como "por qué git no ve mi carpeta", "ignora logs pero no los de src", "añade esto al gitignore".
---

# Anclar reglas de .gitignore

Un patrón sin barra inicial coincide con ese nombre en cualquier nivel del árbol. Por eso una regla pensada para una carpeta de la raíz puede esconder carpetas homónimas dentro del proyecto. Esta skill localiza la regla que ignora un archivo y la ajusta para que afecte solo a lo que se pretende, sin destapar secretos ni artefactos.

## Pasos

1. Confirma el síntoma con `git status --short --ignored` y anota la ruta exacta del archivo que no aparece, o que aparece ignorado.
2. Pregunta a git qué regla lo ignora: `git check-ignore -v -- <ruta>`. La salida indica el archivo de `.gitignore`, la línea, el patrón y la ruta. Si no imprime nada, el archivo no está ignorado y el problema es otro (ver Errores comunes).
3. Abre solo la línea que indica la salida. No revises todas las reglas si esa línea ya explica el caso.
4. Decide la intención: ¿la regla debía afectar solo a la raíz, solo a una ruta concreta, solo a carpetas, o a cualquier nivel a propósito?
5. Ajusta el patrón según la intención:
   - Solo la raíz: `/logs` en lugar de `logs`.
   - Una ruta concreta: `datos/exportados` (una barra en medio ancla la regla al archivo `.gitignore` que la contiene).
   - Solo carpetas: `logs/` con barra final; no afecta a un archivo que se llame `logs`.
   - Cualquier nivel, a propósito: deja `logs` y escribe un comentario en una línea propia que lo diga.
6. Antes de guardar, repite `git check-ignore -v` sobre el archivo que motivó el cambio y sobre dos archivos que no deben cambiar: uno que debe seguir ignorado y otro que debe seguir visible.
7. Revisa `git status --short`. Debe aparecer lo esperado y ningún archivo sensible: `.env*`, claves, bases de datos, respaldos.
8. Si la regla nueva deja visible algo sensible, revierte el cambio antes de tocar nada más y trátalo como incidente según regla `seguridad`.
9. Si el archivo ya estaba versionado, la regla no lo saca del repositorio: git sigue sus cambios. Propón al usuario una de estas opciones: dejarlo, quitarlo del índice sin borrarlo del disco, o conservarlo y documentarlo.

Ejemplo: en una app de inventario, el patrón `fotos` pensado para la carpeta `fotos/` de la raíz también oculta `catalogo/static/fotos/`, que sí contiene código. La solución es `/fotos`.

## Cuándo NO usar

- Si el archivo ya está en el índice (`git ls-files -- <ruta>` lo lista), el problema no es el `.gitignore`.
- Para borrar algo del historial o del remoto: es otra operación y necesita orden explícita del usuario.
- Para ocultar una credencial que ya se filtró: primero se rota, y luego se ajusta la regla (regla `seguridad`).
- Para reglas de `core.excludesFile` o `.git/info/exclude`: `check-ignore -v` las muestra igual, pero la regla vive en otro sitio y se cambia ahí.

## Excusas → realidad

| Excusa | Realidad |
|---|---|
| "Lo ignoro con `*` y listo" | Esconde también el código que se añadirá después. Cada regla amplia oculta algo futuro. |
| "Pongo la carpeta al final y funciona" | Puede ignorar carpetas homónimas en otros niveles. Hay que comprobarlo con `check-ignore`. |
| "Ya no sale en git, así que está protegido" | Ignorado no es cifrado ni borrado: el archivo sigue en disco y otra herramienta puede copiarlo. |
| "Git no lo ve, debe ser un fallo de git" | Casi siempre es una regla que coincide. La salida de `check-ignore -v` lo dice en un paso. |
| "Quito la regla y ya" | Si el archivo tiene secretos, quitarla los deja listos para el siguiente `git add`. |

## Errores comunes

- Creer que `.gitignore` afecta a archivos ya versionados. Solo afecta a los que no están rastreados.
- Escribir rutas con barra invertida (`datos\exportados`). En `.gitignore` se usa `/`.
- Poner un comentario en la misma línea del patrón. Los comentarios van en línea propia, empezando por `#`.
- Intentar reincluir un archivo con `!` cuando una carpeta padre sigue excluida. Git no lo permite: en una prueba, `logs/` seguida de `!logs/keep.txt` seguía ignorando `logs/keep.txt`. Hay que excluir la carpeta de forma más fina.
- Olvidar que un `.gitignore` dentro de una subcarpeta también aplica a esa subcarpeta.

## Verificación

- `git check-ignore -v` del archivo afectado muestra la regla nueva, no la anterior.
- Los dos archivos de control mantienen su estado.
- `git status --short` no lista ningún archivo sensible ni ningún artefacto que deba ignorarse.
- El informe pega la salida de los comandos, no una frase del tipo "debería funcionar".

## Qué se ajusta por proyecto

- Qué carpetas se ignoran siempre: artefactos de compilación, entornos virtuales, datos locales, caché.
- Qué patrones de secretos deben seguir ignorados en cualquier caso.
- Si el proyecto usa `.gitignore` solo en la raíz o también en subcarpetas.
- Quién aprueba quitar algo del índice.
