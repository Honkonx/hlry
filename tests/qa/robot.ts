// Robot de QA: hace lo que haría una persona con hlry, por los mismos programas que ella usa,
// en proyectos temporales y con su propia carpeta de hlry.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { cargarEstado } from '../../src/core/estado.ts'
import { cargarPlan } from '../../src/core/plan.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-qa-home-'))
delete process.env.HLRY_GUARDIA
delete process.env.HLRY_REVISOR
delete process.env.CLAUDE_PROJECT_DIR

const src = (ruta: string) => resolve(import.meta.dirname, '../../src', ruta)

/** La tarea T está hecha cuando existe "hecho-T". */
export const comprueba = (id: string) => [{ cmd: ['node', '-e', `process.exit(require('fs').existsSync('hecho-${id}')?0:1)`] }]
export const plan = (extra: Record<string, unknown> = {}, goals = ['G1', 'G2']) => ({
  objetivo: 'recorrido de prueba',
  flujo: { motor: 'casillas' },
  goals: goals.map(id => ({ id, titulo: `goal ${id}`, tareas: [{ id: `${id}T`, titulo: `tarea ${id}`, instruccion: 'crea el archivo', comprobacion: comprueba(`${id}T`) }] })),
  ...extra,
})

export function proyecto({ nombre = 'p', git = true, contenido = plan() as unknown } = {}): string {
  const raiz = join(mkdtempSync(join(tmpdir(), 'hlry-qa-')), nombre)
  mkdirSync(join(raiz, '.hlry'), { recursive: true })
  if (contenido !== null) escribirPlan(raiz, contenido)
  if (git) {
    hacerGit(raiz, 'init', '-q', '-b', 'principal')
    hacerGit(raiz, 'config', 'user.name', 'prueba')
    hacerGit(raiz, 'config', 'user.email', 'prueba@ejemplo.invalid')
    hacerGit(raiz, 'config', 'core.autocrlf', 'false')
    writeFileSync(join(raiz, 'LEEME.md'), 'proyecto\n')
    hacerGit(raiz, 'add', 'LEEME.md')
    hacerGit(raiz, 'commit', '-q', '-m', 'inicio')
  }
  return raiz
}
export const escribirPlan = (raiz: string, contenido: unknown) =>
  writeFileSync(join(raiz, '.hlry/plan.json'), typeof contenido === 'string' ? contenido : JSON.stringify(contenido))

export const hacerGit = (raiz: string, ...args: string[]) => spawnSync('git', args, { cwd: raiz, encoding: 'utf8' }).stdout.trim()

function node(args: string[], entrada = '') {
  const r = spawnSync(process.execPath, args, { encoding: 'utf8', input: entrada, env: process.env })
  return { codigo: r.status, salida: r.stdout, error: r.stderr, todo: r.stdout + r.stderr }
}
/** Una orden de terminal: hlry <orden> <proyecto> ... */
export const cli = (raiz: string, orden: string, ...args: string[]) => node([src('cli/hlry.ts'), orden, raiz, ...args])
export const panel = (archivo: 'aprobar' | 'cola' | 'permisos', raiz: string, ...args: string[]) => node([src(`panel/${archivo}.ts`), raiz, ...args])

/** La persona lee el plan y dice que sí, como con /hlry aprobar. */
export function aprobar(raiz: string, ...opciones: string[]) {
  const visto = panel('aprobar', raiz, '--ver')
  const huella = /huella:(\w+)/.exec(visto.salida)?.[1]
  return huella ? panel('aprobar', raiz, `--huella=${huella}`, ...opciones) : visto
}
export const empezar = (raiz: string) => cli(raiz, 'empezar')

/** La IA termina un turno: corre el gancho de parada. */
export function parar(raiz: string, sesion = 's1') {
  const r = node([src('hooks/parada.ts')], JSON.stringify({ cwd: raiz, session_id: sesion }))
  return { ...r, json: r.salida.trim() ? JSON.parse(r.salida) : {} }
}
/** La IA intenta usar una herramienta: corre la guardia. */
export function intenta(raiz: string, herramienta: string, entrada: Record<string, unknown>, sesion = 's1') {
  const r = node([src('hooks/guardia-sesion.ts')], JSON.stringify({ cwd: raiz, session_id: sesion, tool_name: herramienta, tool_input: entrada }))
  return { negado: r.codigo === 2, motivo: r.error }
}
export const orden = (raiz: string, command: string) => intenta(raiz, 'Bash', { command })

export const hacer = (raiz: string, tarea: string) => writeFileSync(join(raiz, `hecho-${tarea}`), 'sí')
export const deshacer = (raiz: string, tarea: string) => rmSync(join(raiz, `hecho-${tarea}`), { force: true })
export const existe = (raiz: string, ruta: string) => existsSync(join(raiz, ruta))
export const leer = (raiz: string, ruta: string) => readFileSync(join(raiz, ruta), 'utf8')
export const situacion = (raiz: string, goal: string) => cargarEstado(raiz, cargarPlan(join(raiz, '.hlry/plan.json'))).goals[goal]!.situacion
/** Los archivos que han entrado en algún commit. */
export const confirmados = (raiz: string) => hacerGit(raiz, 'log', '--name-only', '--pretty=format:').split('\n').filter(Boolean)
