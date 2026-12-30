// La única lista de órdenes: de aquí salen la ayuda en texto y el tutorial.
import './entorno.ts'
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

type Orden = { orden: string; hace: string; cuando: string }

export const GRUPOS: { titulo: string; ordenes: Orden[] }[] = [
  {
    titulo: 'El día a día',
    ordenes: [
      { orden: 'nuevo [idea]', hace: 'entiende el proyecto, te pregunta y propone los goals', cuando: 'para empezar un plan' },
      { orden: 'aprobar', hace: 'resume el plan y lo aprueba con tu sí', cuando: 'antes de lanzar; solo lo haces tú' },
      { orden: 'empezar', hace: 'lanza el goal que toca ("goal" o "casillas" cambian el motor)', cuando: 'con el plan aprobado' },
      { orden: 'seguir', hace: 'continúa con el siguiente goal', cuando: 'tras una pausa' },
      { orden: 'parar', hace: 'detiene la cadena', cuando: 'quieres cortar' },
    ],
  },
  {
    titulo: 'Mirar',
    ordenes: [
      { orden: '', hace: 'panel pequeño (en agy, esta ayuda)', cuando: 'un vistazo' },
      { orden: 'tablero', hace: 'panel grande en otra pestaña', cuando: 'seguir un trabajo largo' },
      { orden: 'estado', hace: 'goals y tareas con su situación', cuando: 'saber por dónde va' },
      { orden: 'resumen', hace: 'lo hecho y lo que te toca', cuando: 'al volver' },
      { orden: 'registro', hace: 'últimos pasos y errores', cuando: 'algo falló' },
      { orden: 'diagnostico', hace: 'Node, git, plan, uso y último error', cuando: 'no arranca' },
      { orden: 'ayuda', hace: 'abre este tutorial', cuando: 'no recuerdas una orden' },
    ],
  },
  {
    titulo: 'Ajustar',
    ordenes: [
      { orden: 'biblioteca', hace: 'encuesta corta e instala en el proyecto solo las reglas y skills que elijas', cuando: 'al empezar un proyecto' },
      { orden: 'config [ajuste valor]', hace: 'ver o cambiar ajustes', cuando: 'límites, revisor, avisos' },
      { orden: 'modelos [haiku|sonnet|no-tocar]', hace: 'modelo de los subagentes', cuando: 'gastar menos, rendir más o que hlry no lo toque' },
      { orden: 'git [no|commit|subir|preguntar]', hace: 'qué hace hlry con git al cerrar cada goal', cuando: 'una vez por proyecto' },
    ],
  },
  {
    titulo: 'Ordenar',
    ordenes: [
      { orden: 'reintentar [goal|tarea]', hace: 'rehacer lo bloqueado', cuando: 'corregiste la causa' },
      { orden: 'corregir [texto]', hace: 'anotar lo que viste mal; va en el siguiente goal', cuando: 'al probar el resultado' },
      { orden: 'cola [anadir|quitar|subir]', hace: 'planes en fila', cuando: 'varios planes seguidos' },
      { orden: 'archivar', hace: 'guarda el plan y deja el proyecto limpio', cuando: 'al terminar' },
    ],
  },
]

export const textoAyuda = (): string =>
  GRUPOS.map(g => `${g.titulo}\n${g.ordenes.map(o => `  ${`/hlry ${o.orden}`.padEnd(32)}${o.hace}`).join('\n')}`).join('\n\n')

const escapar = (t: string) => t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!)

export function htmlAyuda(): string {
  const tabla = GRUPOS.map(g => `<h2>${g.titulo}</h2>\n<table><tr><th>Orden</th><th>Qué hace</th><th>Cuándo</th></tr>\n${g.ordenes
    .map(o => `<tr><td><code>${escapar(`/hlry ${o.orden}`.trim())}</code></td><td>${escapar(o.hace)}</td><td>${escapar(o.cuando)}</td></tr>`)
    .join('\n')}\n</table>`).join('\n')
  return `<!doctype html>
<html lang="es">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>hlry · cómo se usa</title>
<style>
body{background:#0c0c0c;color:#e6e6e6;font:16px/1.55 system-ui,sans-serif;max-width:860px;margin:0 auto;padding:32px 20px}
h1{font-size:2rem;margin:0}h2{margin-top:2.2rem;border-bottom:1px solid #4a4a4a;padding-bottom:.3rem}
p.lema{color:#8a8a8a;margin-top:.3rem}code,pre{background:#1a1a1a;border-radius:6px;font-family:Consolas,monospace}
code{padding:.1rem .35rem;white-space:nowrap}pre{padding:12px 16px;overflow:auto}
table{width:100%;border-collapse:collapse}td,th{text-align:left;vertical-align:top;padding:7px 10px 7px 0;border-bottom:1px solid #222}
th{color:#8a8a8a;font-weight:500}td:first-child{width:36%}td:nth-child(2){width:40%}ol li{margin:.5rem 0}b{color:#3b9ce2}
</style>
<h1>hlry</h1>
<p class="lema">Tu IA trabaja sola sobre un plan que tú apruebas. Una tarea solo se marca hecha cuando una comprobación lo demuestra.</p>
<h2>Tres pasos</h2>
<p>Abre Claude Code o agy en la carpeta de tu proyecto (con git).</p>
<ol>
<li><b>Planifica.</b> Escribe <code>/hlry nuevo quiero un formulario de contacto con validación</code>. Contesta lo que pregunte.</li>
<li><b>Aprueba.</b> <code>/hlry aprobar</code> enseña qué se hará y qué órdenes se ejecutarán en tu equipo. En Claude Code contestas en un diálogo; en agy escribes la línea <code>/hlry aprobar si código</code> que te muestra.</li>
<li><b>Lanza.</b> <code>/hlry empezar</code>. Puedes mirar con <code>/hlry tablero</code> y cortar con <code>/hlry parar</code>.</li>
</ol>
${tabla}
<h2>En agy</h2>
<p>Las órdenes son las mismas. hlry las contesta sin gastar tokens; agy las pinta como si fueran un aviso de error, pero no lo son. Con <code>/goal hlry</code> corre en el modo goal de agy. No hay panel pequeño ni <code>/goal</code>: hlry entrega las tareas él mismo.</p>
<h2>Si algo falla</h2>
<table>
<tr><td><code>/hlry diagnostico</code></td><td>comprueba Node, git, el plan y el último error</td></tr>
<tr><td><code>/hlry reintentar</code></td><td>vuelve a dejar pendiente lo bloqueado</td></tr>
<tr><td><code>/hlry registro</code></td><td>enseña qué pasó, sin tus mensajes ni claves</td></tr>
</table>
<h2>Seguridad</h2>
<p>La guardia de hlry frena descuidos; <strong>no es una barrera de seguridad</strong>. No la uses para trabajar sin mirar sobre datos reales, dinero o servidores.</p>
</html>
`
}

/** Escribe el tutorial y, si se pide, lo abre en el navegador. */
export function tutorial(abrir: boolean): string {
  const casa = process.env.HLRY_HOME ?? join(homedir(), '.hlry')
  mkdirSync(casa, { recursive: true })
  const ruta = join(casa, 'ayuda.html')
  writeFileSync(ruta, htmlAyuda())
  if (abrir) {
    const orden = process.platform === 'win32' ? 'explorer.exe' : process.platform === 'darwin' ? 'open' : 'xdg-open'
    // cwd fuera del proyecto: así no se ejecuta un "explorer.exe" que traiga la carpeta.
    spawn(orden, [ruta], { cwd: casa, detached: true, stdio: 'ignore' }).on('error', () => {}).unref()
  }
  return ruta
}
