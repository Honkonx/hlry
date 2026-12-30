# Qué cambia por herramienta

Lo propio de cada herramienta vive solo aquí; el resto de las piezas del flujo es universal. **Verificado el 2026-12-03** con la documentación oficial de cada una (Claude Code: página de `/goal`; agy: página del comando `/goal`). Nada se probó con agy instalado: revisa la versión antes de depender de un dato.

| Aspecto | Claude Code | agy (Antigravity CLI) | Otra IA |
|---|---|---|---|
| Comando | `/goal <condición>` (también `claude -p "/goal …"`) | `/goal` (documentado; el uso sin interfaz no está confirmado) | no hay: se pega el prompt corto como primer mensaje |
| Quién juzga el término | un modelo pequeño aparte, sin herramientas: solo ve lo que se mostró en la conversación | el propio agente | el propio agente |
| Longitud de la condición | hasta 4000 caracteres | no confirmada | la del prompt |
| Tope | ninguno configurable: cláusula escrita en la condición; la herramienta vigila el atasco (varios turnos sin herramientas) | ninguno documentado (sin tope de iteraciones) | cláusula escrita |
| Control | `/goal` (estado) y `/goal clear`; sin pausa; se reanuda con `--continue` | cancelar con un mensaje | cerrar la sesión |
| Activar o desactivar | no disponible si `disableAllHooks` es `true` o hay `allowManagedHooksOnly` | no documentado | no aplica |
| Errores | los de autenticación, saldo o modelo borran el objetivo; otros lo pausan o reintentan | no verificado | no aplica |

## Cómo se redacta el objetivo (síntesis oficial, vale para las dos)
1. **Estado final medible**, no una actividad.
2. **Comprobación visible en la conversación** (comando y su salida); donde juzga un modelo aparte, lo que no se muestra no existe.
3. **Restricciones que no cambian** y las fronteras (archivos y herramientas).
4. **Qué hacer entre iteraciones** (cómo elegir el siguiente paso).
5. **Condición de bloqueo**: qué reportar y qué desbloquearía, para no insistir en bucle.
6. **Tope**: turnos, tiempo o tokens; donde la herramienta no lo ofrece, va escrito.

Plantilla corta: «<estado final> verificado con <evidencia> preservando <restricciones>. Usa <límites>. Entre iteraciones <cómo elegir>. Si hay bloqueo, <qué reportar>.»

## Atajos del evaluador que conviene prohibir por escrito
Borrar la prueba en vez de arreglar el fallo, comprobar solo un subconjunto, saltar pruebas o declarar la victoria sin la salida a la vista. Quien juzga con poca información los acepta; la condición debe nombrarlos y excluirlos.

Notas:
- El comando se pega en una sesión de la herramienta; esta skill no puede lanzarlo.
- En modo manual la herramienta sigue pidiendo permisos; para trabajo desatendido hace falta un modo de permisos que lo permita, y eso conviene fijarlo con cuidado (regla `seguridad`).
- Un subagente o comando en segundo plano aún en marcha aplaza la evaluación de ese turno en Claude Code.
- Detalle y fuentes: la investigación del comando `/goal` del proyecto, si la tiene en su carpeta de investigaciones.
