// Estado en disco: aprobación del plan, situación de cada tarea y diario.
import { createHash } from 'node:crypto'
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, writeFileSync, lstatSync, rmSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { sinEnlace } from './enlaces.ts'
import { relevo } from './historial.ts'
import { cargarPlan, cumplida, type Plan } from './plan.ts'

export type Situacion = 'pendiente' | 'en_curso' | 'hecha' | 'bloqueada'
export type EstadoTarea = { situacion: Situacion; intentos: number; evidencia?: string; motivo?: string; ultimoFallo?: string }
export type EstadoGoal = { situacion: 'pendiente' | 'cerrado' | 'bloqueado'; motivo?: string }
export type Estado = {
  tareas: Record<string, EstadoTarea>
  goals: Record<string, EstadoGoal>
  actualizado: string
}

export const rutas = (raiz: string) => {
  const dir = join(raiz, '.hlry')
  // Todo lo de hlry pasa por aquí: ni la carpeta ni nada dentro puede llevar la escritura fuera.
  sinEnlace(dir)
  if (existsSync(dir)) sinEnlace(...readdirSync(dir).map(n => join(dir, n)))
  return {
    dir,
    plan: join(dir, 'plan.json'),
    estado: join(dir, 'estado.json'),
    diario: join(dir, 'diario.jsonl'),
    parar: join(dir, 'STOP'),
    vista: join(dir, 'plan.md'),
  }
}

export const huella = (ruta: string): string =>
  existsSync(ruta) ? createHash('sha256').update(readFileSync(ruta)).digest('hex') : 'no-existe'

// La aprobación se guarda fuera del proyecto: un repositorio ajeno (o la IA que
// trabaja en él) no puede traer su propio plan ya aprobado.
export function rutaPersonal(raiz: string, tipo: 'aprobados' | 'permisos' | 'proyectos' | 'estados' | 'vigilancias' | 'colas' | 'ajustes'): string {
  let real = realpathSync.native(raiz)
  if (process.platform === 'win32') real = real.toLowerCase()
  const base = process.env.HLRY_HOME ?? join(homedir(), '.hlry')
  return join(base, tipo, createHash('sha256').update(real).digest('hex'))
}

/** Apunta la carpeta para que "hlry proyectos" la encuentre. */
export function registrarProyecto(raiz: string): void {
  const destino = rutaPersonal(raiz, 'proyectos')
  mkdirSync(join(destino, '..'), { recursive: true, mode: 0o700 })
  writeFileSync(destino, realpathSync.native(raiz) + '\n', { mode: 0o600 })
}

const rutaEspera = (raiz: string) => `${rutaPersonal(raiz, 'aprobados')}.espera`

/** Goals que añadió la IA y esperan el sí de la persona. Vive fuera del proyecto. */
export function enEspera(raiz: string): string[] {
  try {
    const ids = JSON.parse(readFileSync(rutaEspera(raiz), 'utf8'))
    return Array.isArray(ids) ? ids : []
  } catch {
    return []
  }
}

/**
 * "espera" solo la pasa hlry al añadir un goal; cuando aprueba la persona queda vacía.
 * "vista" es la huella de lo que se le enseñó: si el archivo ya es otro, no hay sí que valga.
 */
export function aprobar(raiz: string, espera: string[] = [], vista?: string): string {
  const destino = rutaPersonal(raiz, 'aprobados')
  const h = huella(rutas(raiz).plan)
  if (vista !== undefined && h !== vista) throw new Error('el plan cambió desde que se enseñó; revísalo y apruébalo otra vez')
  mkdirSync(join(destino, '..'), { recursive: true, mode: 0o700 })
  writeFileSync(destino, h + '\n', { mode: 0o600 })
  writeFileSync(rutaEspera(raiz), JSON.stringify(espera), { mode: 0o600 })
  // El goal que tocaba al aprobar, por si la persona aprueba de uno en uno.
  writeFileSync(`${destino}.goal`, siguienteGoal(raiz) ?? '', { mode: 0o600 })
  registrarProyecto(raiz)
  // La copia es accesoria: si falla, la aprobación vale igual.
  try {
    relevo(raiz)
  } catch (error) {
    console.error(`hlry: no pude archivar el plan anterior: ${(error as Error).message}`)
  }
  return h
}

/** El goal pendiente que toca, o null. */
export function siguienteGoal(raiz: string): string | null {
  try {
    const plan = cargarPlan(rutas(raiz).plan)
    const estado = cargarEstado(raiz, plan)
    const espera = enEspera(raiz)
    return plan.goals.find(g => estado.goals[g.id]!.situacion === 'pendiente' && !espera.includes(g.id) && (g.depende ?? []).every(d => cumplida(plan, estado, g, d)))?.id ?? null
  } catch {
    return null
  }
}

export const estaAprobado = (raiz: string): boolean => {
  const destino = rutaPersonal(raiz, 'aprobados')
  return existsSync(destino) && readFileSync(destino, 'utf8').trim() === huella(rutas(raiz).plan)
}

/** Lee el estado y lo ajusta al plan; lo que quedó a medias vuelve a pendiente. */
export function cargarEstado(raiz: string, plan: Plan): Estado {
  const r = rutas(raiz)
  // Manda la copia de fuera del proyecto; la de .hlry es solo para mirarla.
  const confiable = rutaPersonal(raiz, 'estados')
  const origen = existsSync(confiable) ? confiable : r.estado
  let previo: Partial<Estado> = {}
  try {
    if (existsSync(origen)) previo = JSON.parse(readFileSync(origen, 'utf8'))
  } catch (error) {
    throw new Error(`el estado está dañado: ${origen}. Bórralo y lo ya hecho se vuelve a comprobar (${(error as Error).message})`)
  }
  const estado: Estado = { tareas: {}, goals: {}, actualizado: '' }
  for (const goal of plan.goals) {
    estado.goals[goal.id] = previo.goals?.[goal.id] ?? { situacion: 'pendiente' }
    for (const tarea of goal.tareas) {
      const t = previo.tareas?.[tarea.id] ?? { situacion: 'pendiente' as const, intentos: 0 }
      estado.tareas[tarea.id] = t.situacion === 'en_curso' ? { ...t, situacion: 'pendiente' } : t
    }
  }
  return estado
}

export function guardarEstado(raiz: string, estado: Estado): void {
  const r = rutas(raiz)
  mkdirSync(r.dir, { recursive: true })
  estado.actualizado = new Date().toISOString()
  const confiable = rutaPersonal(raiz, 'estados')
  mkdirSync(join(confiable, '..'), { recursive: true, mode: 0o700 })
  for (const destino of [confiable, r.estado]) {
    // Escritura atómica y con nombre propio: dos procesos no se pisan el temporal.
    const temporal = `${destino}.${process.pid}.tmp`
    writeFileSync(temporal, JSON.stringify(estado, null, 2))
    renameSync(temporal, destino)
  }
}

/** Los archivos de una corrida no se versionan. */
export function ignorarEstado(raiz: string): void {
  const r = rutas(raiz)
  const ruta = join(r.dir, '.gitignore')
  // Tampoco a través de un enlace.
  if (!existsSync(r.dir) || [r.dir, ruta].some(p => existsSync(p) && lstatSync(p).isSymbolicLink())) return
  const hay = existsSync(ruta) ? readFileSync(ruta, 'utf8') : ''
  // Se completa lo que falte: una versión anterior de hlry dejó la lista corta.
  const faltan = IGNORADOS.filter(l => !hay.split(/\r?\n/).includes(l))
  if (faltan.length) writeFileSync(ruta, hay + (hay && !hay.endsWith('\n') ? '\n' : '') + faltan.join('\n') + '\n')
}

const IGNORADOS = ['estado.json', 'estado.json.*.tmp', 'diario.jsonl', 'plan.md', 'STOP', 'correr.lock', 'vigilar.json', 'decisiones.md', 'preguntas.md', 'informe.md', 'goals/', 'revisiones/', 'sesion.json', 'resumen.md', 'ajustes.json', 'aprobacion-detalle.md', 'avance.txt', 'archivo/', 'registro.log']

/** Por dónde va la aprobación, para que el panel lo enseñe; null lo quita. */
export function avance(raiz: string, texto: string | null): void {
  const r = rutas(raiz)
  if (lstatSync(r.dir).isSymbolicLink()) return
  const ruta = join(r.dir, 'avance.txt')
  // Borrar antes y crear en exclusiva: nunca se escribe a través de un enlace.
  rmSync(ruta, { force: true })
  if (texto !== null) writeFileSync(ruta, texto, { flag: 'wx' })
}

/** Señal de que alguien trabaja: el informe no cuenta los huecos sin ella. Una por minuto como mucho. */
export function latido(raiz: string): void {
  try {
    const { diario } = rutas(raiz)
    if (existsSync(diario) && !lstatSync(diario).isSymbolicLink() && Date.now() - statSync(diario).mtimeMs > 60_000) anotar(raiz, 'actividad')
  } catch {}
}

export function anotar(raiz: string, evento: string, datos: Record<string, unknown> = {}): void {
  const r = rutas(raiz)
  mkdirSync(r.dir, { recursive: true })
  sinEnlace(r.dir, r.diario)
  appendFileSync(r.diario, JSON.stringify({ t: new Date().toISOString(), evento, ...datos }) + '\n')
}
