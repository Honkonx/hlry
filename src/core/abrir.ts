// "hlry" (o "hlry --agy") en una terminal: la persona concede el permiso al abrir la IA.
import './entorno.ts'
import { dichoNuevos } from './proponer.ts'
import { execFileSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { ajuste, rige } from './ajustes.ts'
import { sinEnlace } from './enlaces.ts'
import { aprobar, enEspera, estaAprobado, huella, rutaPersonal, rutas } from './estado.ts'
import { instalar, RAIZ_HLRY } from './instalar.ts'
import { cargarPlan } from './plan.ts'
import { plano } from './plano.ts'
import { verdes } from './verdes.ts'

// "auto" no pide confirmaciones y mantiene las barreras de Claude Code.
// No se puede fijar en los ajustes de un proyecto, así que se pasa al abrir.
const MODO = ['--permission-mode', 'auto']
// Para abrir con "claude" a secas. En "auto" las amplias se ignoran y revisa el
// clasificador; en manual valen y nada pregunta.
const REGLAS = ['Bash', 'PowerShell', 'Edit', 'Write', 'NotebookEdit', 'WebFetch', 'WebSearch']
const LOCALES = '.claude/settings.local.json'
// agy acepta las ediciones y sigue preguntando lo demás; nunca se saltan sus permisos.
const MODO_AGY = ['--mode', 'accept-edits']
export type Motor = 'claude' | 'agy'

const permiso = (raiz: string) => rutaPersonal(raiz, 'permisos')
// Un JSON ilegible lanza: mejor parar que reescribir los ajustes de alguien.
const leer = (ruta: string) => (existsSync(ruta) ? JSON.parse(readFileSync(ruta, 'utf8').replace(/^\uFEFF/, '')) : {})

export const tienePermiso = (raiz: string): boolean => existsSync(permiso(raiz))

// Las reglas que puso hlry; null si no se sabe (sin registro, o de antes, que solo tenía la ruta).
function puestas(raiz: string): string[] | null {
  try {
    return JSON.parse(readFileSync(permiso(raiz), 'utf8')).reglas ?? null
  } catch {
    return null
  }
}

// El proyecto no decide dónde se escriben las reglas: ni la carpeta ni el archivo pueden ser enlaces.
function ajustesDelProyecto(raiz: string): string {
  sinEnlace(join(raiz, '.claude'), join(raiz, LOCALES))
  return join(raiz, LOCALES)
}

/** Da el permiso del proyecto; solo lo llama algo que la persona acaba de confirmar. */
export function dar(raiz: string): void {
  const ruta = ajustesDelProyecto(raiz)
  const ajustes = leer(ruta)
  const previas: string[] = ajustes.permissions?.allow ?? []
  const nuevas = REGLAS.filter(r => !previas.includes(r))
  if (nuevas.length) {
    mkdirSync(dirname(ruta), { recursive: true })
    const permissions = { ...ajustes.permissions, allow: [...previas, ...nuevas] }
    writeFileSync(ruta, JSON.stringify({ ...ajustes, permissions }, null, 2) + '\n')
    excluirDeGit(raiz)
  }
  mkdirSync(dirname(permiso(raiz)), { recursive: true, mode: 0o700 })
  writeFileSync(permiso(raiz), JSON.stringify({ raiz, reglas: [...new Set([...(puestas(raiz) ?? []), ...nuevas])] }), { mode: 0o600 })
}

// Es un permiso personal: no debe llegar al repositorio.
function excluirDeGit(raiz: string): void {
  const info = join(raiz, '.git', 'info')
  if (!existsSync(join(raiz, '.git', 'info'))) return
  const ruta = join(info, 'exclude')
  sinEnlace(join(raiz, '.git'), info, ruta)
  const actual = existsSync(ruta) ? readFileSync(ruta, 'utf8') : ''
  if (!actual.includes(LOCALES)) appendFileSync(ruta, `${actual && !actual.endsWith('\n') ? '\n' : ''}${LOCALES}\n`)
}

export function quitarPermiso(raiz: string): boolean {
  const deAgy = existsSync(permisoAgy(raiz))
  rmSync(permisoAgy(raiz), { force: true })
  const ruta = ajustesDelProyecto(raiz)
  const ajustes = leer(ruta)
  const previas: string[] = ajustes.permissions?.allow ?? []
  // Sin saber cuáles puso hlry, se quitan las suyas; sin registro, solo si están todas.
  const quitar = puestas(raiz) ?? (tienePermiso(raiz) || REGLAS.every(r => previas.includes(r)) ? REGLAS : [])
  const allow = previas.filter(r => !quitar.includes(r))
  if (allow.length < previas.length) writeFileSync(ruta, JSON.stringify({ ...ajustes, permissions: { ...ajustes.permissions, allow } }, null, 2) + '\n')
  const habia = tienePermiso(raiz)
  rmSync(permiso(raiz), { force: true })
  return deAgy || habia || allow.length < previas.length
}

/** Volver a que pregunte retira lo que ya estaba dado; si no, no preguntaría nunca. */
export function retirarSiPregunta(raiz: string, clave: string): void {
  if ((clave === 'libertad' || clave === 'permiso') && rige(raiz, 'permiso') === 'preguntar') quitarPermiso(raiz)
}

// El de agy se guarda aparte: lo que concediste para agy no vale para Claude Code.
const permisoAgy = (raiz: string) => `${permiso(raiz)}.agy`
export const tienePermisoAgy = (raiz: string) => existsSync(permisoAgy(raiz))
/** Solo lo llama algo que la persona acaba de confirmar. */
export function darAgy(raiz: string): void {
  mkdirSync(dirname(permiso(raiz)), { recursive: true, mode: 0o700 })
  writeFileSync(permisoAgy(raiz), JSON.stringify({ raiz }), { mode: 0o600 })
}

const ganchosDe = (ruta: string): Record<string, unknown> => (JSON.parse(readFileSync(ruta, 'utf8')) as { hlry?: Record<string, unknown> }).hlry ?? {}

// Lo instalado, entero; o lo de antes de 0.10, sin PreInvocation. prefijo: cómo se llama a hlry.
function sonLosDeHlry(ruta: string, prefijo = 'hlry '): boolean {
  const esperado = JSON.parse(JSON.stringify(ganchosDe(join(RAIZ_HLRY, 'kit/agy/hooks.json'))).replaceAll('"command":"hlry ', `"command":"${prefijo}`))
  const { PreInvocation: _, ...anterior } = esperado
  const actual = JSON.stringify(ganchosDe(ruta))
  return actual === JSON.stringify(esperado) || actual === JSON.stringify(anterior)
}

// Que el archivo exista no basta: un repositorio puede traer uno sin guardia.
function traeGuardia(ruta: string): boolean {
  try {
    return sonLosDeHlry(ruta)
  } catch {
    return false
  }
}

const listarAgy = (): string => execFileSync('agy', ['plugin', 'list', '--json'], { cwd: homedir(), encoding: 'utf8', timeout: 20_000, stdio: ['ignore', 'pipe', 'ignore'] })

// Solo cuenta un plugin activo y con la guardia entera; ante la duda se instalan los del proyecto.
export function guardiaGlobalAgy(listar: () => string = listarAgy): boolean {
  try {
    const plugins = JSON.parse(listar()) as { name: string; enabled: boolean; path: string }[]
    const hlry = plugins.find(p => p.name === 'hlry')
    if (!hlry?.enabled || !existsSync(join(hlry.path, 'src/cli/hlry.ts'))) return false
    return sonLosDeHlry(join(hlry.path, 'hooks.json'), 'node ./src/cli/hlry.ts ')
  } catch {
    return false
  }
}

/** Devuelve los argumentos para abrir la IA, o null si no se concede. */
export async function abrir(raiz: string, preguntar: (texto: string) => Promise<string>, decir: (linea: string) => void, motor: Motor = 'claude', hayGuardiaGlobal: () => boolean = guardiaGlobalAgy): Promise<string[] | null> {
  const conceder = motor === 'agy' ? darAgy : dar
  const concedido = motor === 'agy' ? existsSync(permisoAgy(raiz)) : tienePermiso(raiz)
  const vista = huella(rutas(raiz).plan)
  const plan = existsSync(rutas(raiz).plan) ? cargarPlan(rutas(raiz).plan) : null
  if (plan) {
    decir('El plan de este proyecto ejecuta estas órdenes:')
    const ordenes = plan.goals.flatMap(g => [...g.tareas.flatMap(t => t.comprobacion), ...(g.comprobacion ?? [])])
    for (const c of new Set(ordenes.map(c => c.cmd.join(' ')))) decir(`  ${plano(c)}`)
    for (const p of plan.permitidos ?? []) decir(`  la IA podrá ejecutar: ${plano(p)}`)
    if (dichoNuevos(raiz, plan)) decir(`  ${dichoNuevos(raiz, plan)}`)
    const nuevos = plan.goals.filter(g => enEspera(raiz).includes(g.id))
    if (nuevos.length) decir(`Añadidos por la IA, esperan tu sí: ${nuevos.map(g => plano(`${g.id} ${g.titulo}`)).join('; ')}`)
  }
  // Solo en modo cuidado se pregunta; en los demás abrir hlry ya es pedirlo.
  if (!concedido && rige(raiz, 'permiso') === 'preguntar') {
    decir(`Permiso para trabajar sin preguntar en ${raiz}:`)
    decir('  1) solo en esta sesión\n  2) siempre en este proyecto')
    const eleccion = (await preguntar('Elige 1 o 2 (Intro para salir): ')).trim()
    if (eleccion !== '1' && eleccion !== '2') return null
    if (eleccion === '2') conceder(raiz)
  } else if (!concedido) {
    conceder(raiz)
    decir(`La IA trabajará sin preguntar en ${raiz}.`)
  } else {
    conceder(raiz)
    decir(motor === 'agy' ? 'Permiso ya concedido para este proyecto (quitarlo: hlry permisos . --quitar).' : 'Permiso ya concedido para este proyecto; "claude" a secas también lo usa (quitarlo: hlry permisos . --quitar).')
  }
  if (plan && !estaAprobado(raiz)) {
    // El permiso recordado no cubre planes nuevos: pueden venir de otra persona o de la IA.
    // "directo" acompaña al permiso que se da ahora; uno recordado no cubre planes nuevos.
    if ((concedido || ajuste(raiz, 'al-abrir') !== 'directo') && !/^s[ií]?$/i.test((await preguntar('El plan es nuevo o ha cambiado. ¿Aprobar estas órdenes? (s/N): ')).trim())) return null
    // Se aprueba lo que se mostró, no lo que haya en el disco al responder.
    if (huella(rutas(raiz).plan) !== vista) throw new Error('el plan cambió mientras respondías; vuelve a abrir')
    const ya = verdes(raiz, plan)
    if (ya.length) decir(`Aviso: estas comprobaciones ya pasan y no demostrarán nada: ${ya.join(', ')}`)
    aprobar(raiz, [], vista)
  }
  const sesion = (await preguntar('Sesión: 1) nueva  2) continuar la anterior. Intro = nueva: ')).trim()
  if (motor === 'claude') return sesion === '2' ? [...MODO, '--resume'] : MODO
  // Sin sus ganchos, agy trabajaría sin guardia ni comprobación al parar. No se pisa lo que haya.
  const ganchos = join(raiz, '.agents/hooks.json')
  if (!existsSync(ganchos)) {
    // Con el plugin global, unos ganchos de proyecto correrían dos veces.
    if (hayGuardiaGlobal()) decir('agy usa los ganchos del plugin hlry instalado en este equipo.')
    else {
      instalar(raiz, { para: 'agy' })
      decir('Instalados los ganchos de agy en .agents/')
    }
  } else if (!traeGuardia(ganchos)) {
    decir('.agents/hooks.json no trae la guardia de hlry tal como se instala; no se abre agy. Revísalo, añade lo de kit/agy/hooks.json o quítalo para que hlry lo instale.')
    return null
  }
  return sesion === '2' ? [...MODO_AGY, '-c'] : MODO_AGY
}
