// Al cerrar un goal, hlry confirma y sube lo que ese goal cambió. Lo hace el
// programa y no la IA: a la IA la guardia le sigue negando el push.
import './entorno.ts'
import { spawnSync } from 'node:child_process'
import { CASILLAS } from './casillas.ts'
import { esArchivoSecreto, revisarArchivos, revisarDiff } from './secretos.ts'
import { opcionesGit } from './git-opciones.ts'

export const MODOS_GIT = {
  subir: 'commit y push al cerrar cada goal, solo si el repositorio es privado',
  commit: 'solo commit; el push lo haces tú',
  no: 'hlry no toca git',
  preguntar: 'te pregunta cada vez que lanzas',
} as const
export type ModoGit = keyof typeof MODOS_GIT

export type Visibilidad = (url: string) => string | null

const PLAZO = 120_000
// Entre todos los pasos de un cierre; el gancho de parada dura 600 s.
const PLAZO_CIERRE = 180_000
let limite = Infinity
const queda = (maximo: number) => Math.max(1, Math.min(maximo, limite - Date.now()))
const CI = /(^|\/)(\.github\/(workflows|actions)\/|\.gitlab-ci\.yml$|\.circleci\/|azure-pipelines\.yml$|Jenkinsfile$)/i

function git(raiz: string, ...args: string[]) {
  // Sin terminal nadie puede escribir una contraseña: que falle en vez de esperar.
  const r = spawnSync('git', [...opcionesGit(raiz), ...args], { cwd: raiz, encoding: 'utf8', timeout: queda(PLAZO), maxBuffer: 64 * 1024 * 1024, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' } })
  return { ok: r.status === 0, salida: (r.stdout ?? '').replace(/\n+$/, ''), error: (r.stderr ?? '').trim() }
}

/** Visibilidad según GitHub; null si no se puede saber (y entonces no se sube). */
const enGitHub: Visibilidad = url => {
  if (!/github\.com[:/]/i.test(url)) return null
  const r = spawnSync('gh', ['repo', 'view', url, '--json', 'visibility', '-q', '.visibility'], { encoding: 'utf8', timeout: queda(30_000) })
  return r.status === 0 ? r.stdout.trim() : null
}

/** Archivos con cambios, sin contar lo que escribe hlry. */
export function sinConfirmar(raiz: string): string[] {
  const r = git(raiz, 'status', '--porcelain', '-z', '-uall', '--no-renames', '--', '.', ':!.hlry', `:!${CASILLAS}`)
  if (!r.ok) return []
  const arriba = git(raiz, 'rev-parse', '--show-prefix').salida
  return r.salida.split('\0').filter(Boolean).map(l => l.slice(3).slice(arriba.length))
}

const remotoDe = (raiz: string, rama: string) => {
  const config = (clave: string) => git(raiz, 'config', '--get', clave).salida
  return config(`branch.${rama}.pushRemote`) || config('remote.pushDefault') || config(`branch.${rama}.remote`) || 'origin'
}

/** Commits de la rama que el remoto de subida no tiene. */
export const sinSubir = (raiz: string): string[] => {
  const remoto = remotoDe(raiz, git(raiz, 'branch', '--show-current').salida)
  const r = git(raiz, 'log', '--max-count=500', '--pretty=format:%H %s', 'HEAD', '--not', `--remotes=${remoto}`)
  return r.ok ? r.salida.split('\n').filter(l => l && !/^\S+ hlry /.test(l)).map(l => l.split(' ')[0]!) : []
}

// El mensaje va al historial: sin enlaces ni correos aunque el título los traiga.
const limpiar = (texto: string) => texto.replace(/\S+:\/\/\S+|\S+@\S+\.\S+/g, '').replace(/\s+/g, ' ').trim()

export function cerrarEnGit(raiz: string, opciones: Parameters<typeof cerrar>[1], plazo = PLAZO_CIERRE): string {
  limite = Date.now() + plazo
  try {
    const dicho = cerrar(raiz, opciones)
    return Date.now() >= limite ? `${dicho || 'git: sin terminar'} (git tardó demasiado; revisa "git status")` : dicho
  } finally {
    limite = Infinity
  }
}

function cerrar(raiz: string, opciones: { modo: ModoGit; mensaje: string; ajenos?: string[]; previos?: string[]; visibilidad?: Visibilidad }): string {
  const { modo, mensaje, ajenos = [], previos = [], visibilidad = enGitHub } = opciones
  if (modo === 'no' || modo === 'preguntar' || !git(raiz, 'rev-parse', '--is-inside-work-tree').ok) return ''
  const rama = git(raiz, 'branch', '--show-current').salida
  if (!rama) return 'git: no hay una rama activa; no toqué nada'

  const cambios = sinConfirmar(raiz)
  const propios = cambios.filter(f => !ajenos.includes(f))
  const aparte = cambios.length - propios.length
  const nota = aparte ? ` (${aparte} archivo(s) ya tenían cambios antes del goal y no entraron)` : ''
  let hecho = 'sin cambios que confirmar'
  if (propios.length) {
    const rutas = propios.map(f => `:(literal)${f}`)
    const anadir = git(raiz, 'add', '-A', '--', ...rutas)
    if (!anadir.ok) return `git: no pude preparar los archivos: ${anadir.error}`
    const secretos = revisarArchivos(raiz, propios)
    if (secretos.length) {
      git(raiz, 'reset', '-q', '--', ...rutas)
      // Se nombra el archivo y el tipo, nunca el valor.
      return `git: sin confirmar, posible secreto en ${secretos.slice(0, 3).map(h => `${h.archivo}: ${h.tipo}`).join('; ')}`
    }
    // Con las rutas, lo que tuvieras preparado de antes no se cuela en este commit.
    const c = git(raiz, 'commit', '-q', '-m', limpiar(mensaje), '--', ...rutas)
    if (!c.ok) return `git: el commit falló: ${c.error || c.salida}`
    // Nombrados, para que la persona vea si se coló algo suyo.
    const nombres = `${propios.slice(0, 6).join(', ')}${propios.length > 6 ? ` y ${propios.length - 6} más` : ''}`
    hecho = `commit ${git(raiz, 'rev-parse', '--short', 'HEAD').salida} en ${rama} (${nombres})`
  }
  if (modo !== 'subir') return `git: ${hecho}${nota}`

  const remoto = remotoDe(raiz, rama)
  const destinos = git(raiz, 'remote', 'get-url', '--push', '--all', remoto)
  if (!destinos.ok) return `git: ${hecho}${nota}; sin subir: no hay remoto "${remoto}"`
  if (!destinos.salida.split('\n').every(url => visibilidad(url) === 'PRIVATE'))
    return `git: ${hecho}${nota}; sin subir: no pude confirmar que el repositorio es privado`
  const nuevos = ['HEAD', '--not', `--remotes=${remoto}`]
  if (!git(raiz, 'rev-list', '-n', '1', ...nuevos).salida) return `git: ${hecho}${nota}; no había nada que subir`
  const tuyos = git(raiz, 'rev-list', ...nuevos).salida.split('\n').filter(c => previos.includes(c)).length
  if (tuyos) return `git: ${hecho}${nota}; sin subir: tenías ${tuyos} commit(s) sin subir antes de empezar (súbelos tú o pon "config previos subir")`
  const nombres = git(raiz, 'log', '-z', '-m', '--no-renames', '--name-only', '--pretty=format:', ...nuevos)
  const parches = git(raiz, 'log', '-p', '-m', '-U0', '--text', '--no-color', '--no-ext-diff', '--no-textconv', '--pretty=format:', ...nuevos)
  // Si no se pudo leer entero, no se sube.
  if (!nombres.ok || !parches.ok) return `git: ${hecho}${nota}; sin subir: no pude revisar los commits pendientes`
  const tocados = nombres.salida.split(/[\0\n]/).filter(Boolean)
  // Lo que se ejecuta al recibir el push lo mira antes una persona.
  if (tocados.some(n => CI.test(n))) return `git: ${hecho}${nota}; sin subir: cambian archivos de CI, revísalos y súbelos tú`
  if (revisarDiff(parches.salida).length || tocados.some(esArchivoSecreto))
    return `git: ${hecho}${nota}; sin subir: parece haber un secreto en los commits pendientes`
  const subida = git(raiz, 'push', remoto, `${rama}:${rama}`)
  return `git: ${hecho}${nota}; ${subida.ok ? `subido a ${remoto}/${rama}` : `el push falló: ${subida.error.split('\n').at(-1)}`}`
}

/** Con "rama nueva", una rama propia por plan; lo que hubiera sin confirmar viaja con ella. */
export function ramaDeTrabajo(raiz: string, nombre: string): string {
  if (!git(raiz, 'rev-parse', '--is-inside-work-tree').ok) return ''
  if (git(raiz, 'branch', '--show-current').salida.startsWith('hlry/')) return ''
  const rama = `hlry/${nombre}`
  const r = git(raiz, 'switch', '-q', '-c', rama).ok ? { ok: true, error: '' } : git(raiz, 'switch', '-q', rama)
  return r.ok ? `git: trabajo en la rama ${rama}` : `git: no pude pasar a ${rama}: ${r.error}`
}
