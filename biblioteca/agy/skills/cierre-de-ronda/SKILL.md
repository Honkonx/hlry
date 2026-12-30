---
name: cierre-de-ronda
description: Usar cuando una tarea o sesión produjo un resultado y toca cerrarla, dejarlo documentado, guardar o subir los cambios y entregar un resumen; o cuando la persona pide opinión, propuesta o plan, o dice haz todo.
---

# Cierre de ronda

La regla `cierre-y-commits` dice **qué** se cumple; esta skill es el checklist para ejecutarlo. Apoyos: regla `verificar`, regla `verificar`, regla `seguridad`, regla `cierre-y-commits`, regla `seguridad`, regla `seguridad`. Enlaza con las skills `plan-con-casillas`, `bitacora-humana`, `memoria-del-proyecto` y `escribir-mensaje-de-commit`.

## 0. ¿Hay cierre?
No hay cierre (ni escrituras, ni commit, ni push) si la ronda fue una pregunta, opinión o auditoría solo lectura. En ese caso solo el informe y, si procede, el plan del paso 8.

## 1. Verificar el efecto
1. Ejecuta pruebas, linters o build proporcionales al riesgo y mira el **efecto**, no que el comando se invocó.
2. Un fallo impide hablar de cierre correcto, pero no obliga a esconder el avance ni a borrar cambios. Anótalo.
3. Separa lo verificado de lo no verificado.

## 2. Documentar
1. Actualiza el documento vigente afectado, los índices y los pendientes abiertos o cerrados; corrige lo desfasado en esta ronda.
2. **Registro de cambios en la raíz de `docs/`** (por defecto `docs/changelog.md`): una entrada nueva arriba con la fecha, qué cambió (por área), cómo se verificó y qué quedó sin verificar. Si el proyecto no lo tiene, créalo con esa forma. Es una foto fechada: no se reescriben entradas viejas.
3. Plan con casillas: fichas al día con evidencia; Hecho y Listo los marcas tú al cerrar cada meta (skill `plan-con-casillas`). Que el producto esté bien lo declara solo el usuario.
4. Bitácora al día: el mensaje de esta ronda registrado con cita e interpretación; ejecuta el verificador de la skill `bitacora-humana` (`verificar_bitacora.py`). Sin eso no hay cierre.
5. Artefactos entregables: reconstruye los vigentes; si uno no se pudo, decláralo desactualizado, no lo presentes como vigente y no publiques una versión parcial como final.

## 3. Memoria
Guarda solo lo durable: decisiones, hallazgos que otra sesión necesitaría, lecciones. Nada deducible del código ni secretos. Actualiza `.memory/` (skill `memoria-del-proyecto`): reescribe el bloque único `Para retomar`, añade las decisiones y lecciones nuevas con fecha y estado, y corre `verificar_memoria.py .memory`.

## 4. ¿Repositorio privado o público?
Aplica la skill `distinguir-repo-privado-y-publico`: comprueba la visibilidad con `scripts/estado_del_remoto.py` (en esta carpeta) y elige el régimen. Privado confirmado (`AUTOMATICO`): haz los pasos 5 y 6 sin pedir permiso. Público o dudoso (`PREGUNTAR`): ya hiciste todo lo anterior; prepara el commit (lista de archivos, escaneo de secretos, mensaje) y **pregunta** antes del commit y del push. `SIN-REMOTO` o `SIN-GIT`: no hay push.

## 5. Commit (solo si hay trabajo real y verificaciones en verde)
1. Revisa `git status` y `git diff --stat`; solo lo propio, nunca cambios ajenos. No vuelques el diff completo al informe (puede traer claves).
2. Escanea secretos de lo que entra (regla `seguridad`) y mira también los nombres (`.env*`, claves, bases, respaldos).
3. `git add` por nombre de archivo (o por carpeta propia), mensaje técnico y específico sin enlaces ni correos (skill `escribir-mensaje-de-commit`).
4. No hagas commit si las verificaciones relevantes fallan o si se pidió solo análisis.

## 6. Push
A la rama actual y a su remoto, solo si el paso 4 dio `AUTOMATICO` o si el dueño dijo que sí en esta ronda. Nunca `--force`, `--no-verify` ni reescribir historial sin orden aparte. Si el push falla (archivo grande, valor con forma de secreto, sin red), informa el estado exacto y no digas que se publicó. Un commit solo de docs no se despliega. Una autorización de push a una rama no se extiende a otra, a repos públicos, a release ni a despliegue.

## 7. Informe en pantalla con opinión y propuestas
Usa `references/plantilla-informe-cierre.md`. Va **en el texto de la respuesta**, no solo en un archivo: hecho, verificado, no verificado, pendientes, **tu opinión honesta** y **propuestas concretas** con esfuerzo y riesgo. Di también qué se subió (commit y rama) o qué se dejó preparado para preguntar. Nunca digas "listo": lo declara el usuario.

## 8. Si piden opinión, propuesta o plan
Termina con: (a) opinión completa y honesta; (b) plan por fases y puntos numerados (qué, quién, esfuerzo, impacto, riesgo, qué queda sin tocar); (c) decisiones que necesitas; (d) espera la luz verde. No ejecutes nada del plan mientras esperas. El plan y las preguntas van en el texto de la respuesta; el archivo con el detalle es complemento, con una línea final que indica dónde está. Una luz verde parcial cubre solo esa parte. Los hallazgos laterales van en una línea al final y no reemplazan el plan. Plan complejo: ver `plan-con-casillas` (el comando el atajo de plan y el ayudante `planificador` lo redactan). El comando el atajo de cerrar ejecuta esta skill.

## 9. "Haz todo"
Significa todo el backlog pendiente. No se cierra con «el siguiente paso sería…» ni se pide permiso para continuar. Las únicas paradas son los puntos de cierre; tras cada uno sigues de inmediato. Terminas cuando no queda nada o cada resto tiene un bloqueo real demostrado. No concede permisos nuevos.

## Cuándo NO usar
- Ronda de pregunta, opinión o auditoría solo lectura: no hay cierre, solo el informe (paso 0).
- Si el usuario pidió solo análisis, no se crean documentos ni se hace commit para "cerrar".
- Un cierre no concede permisos fuera del commit y el push de un repositorio privado: despliegue, migraciones, dinero, archivos protegidos, crear repositorios, cambiar visibilidad y `--force` conservan su autorización propia.

## Excusas → realidad
| Excusa | Realidad |
|---|---|
| "Pasan las pruebas, ya está" | El cierre separa compilación, pruebas automáticas y QA real; y nunca dice "listo": lo declara el usuario. |
| "El repositorio seguro es privado, subo sin mirar" | La visibilidad se comprueba cada vez con el script; un repositorio puede haberse hecho público. |
| "Es público pero es solo documentación, subo" | En un repositorio público (o dudoso) se pregunta siempre. |
| "Documento después, ahora subo" | Verificar, documentar (con el changelog), memoria y commit van en ese orden dentro de la misma ronda. |
| "El informe sin opinión es más corto" | El informe siempre cierra con la opinión y las propuestas: es lo que el dueño usa para decidir el siguiente paso. |

## Errores comunes
- "Listo, todo subido" sin pruebas.
- Push a un repositorio público o de visibilidad no comprobada porque "el cierre lo incluye".
- Olvidar el changelog de la raíz de `docs/` o la memoria.
- Informe solo como enlace a un `.md`, o sin opinión ni propuestas.
- Mezclar lo verificado con lo supuesto.
- Pedir permiso para continuar tras "haz todo".
- Cerrar con la bitácora sin escribir.

## Verificación
- `estado_del_remoto.py` se corrió en esta ronda y su veredicto se citó en el informe.
- El changelog tiene la entrada de hoy; `verificar_bitacora.py` y `verificar_memoria.py` dan OK.
- `git status` queda limpio de lo propio y, si era privado, `git log origin/<rama>` incluye el commit.
