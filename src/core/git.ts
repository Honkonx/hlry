// Rama propia y un commit por tarea. Nunca hace push ni reescribe historial.
import './entorno.ts'
import { spawnSync } from 'node:child_process'
import { CASILLAS } from './casillas.ts'
import { opcionesGit } from './git-opciones.ts'

// El plan con casillas lo reescribe hlry: no cuenta como cambio ni entra en los commits.
const FUERA = ['--', '.', ':!.hlry', `:!${CASILLAS}`]

const ARCHIVO_SECRETO = /(^|\/)\.env(\.(?!example$)[\w.-]+)?$|\.(pem|key|pfx|p12)$/i
const VALOR_SECRETO = /^\+.*(ghp_[A-Za-z0-9]{20}|github_pat_\w{20}|sk-[A-Za-z0-9_-]{20}|AIzaSy[\w-]{20}|-----BEGIN [A-Z ]*PRIVATE KEY)/m

function git(raiz: string, ...args: string[]) {
  const r = spawnSync('git', [...opcionesGit(raiz), ...args], { cwd: raiz, encoding: 'utf8', timeout: 60_000, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' } })
  return { ok: r.status === 0, salida: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() }
}
function exigir(raiz: string, ...args: string[]): string {
  const r = git(raiz, ...args)
  if (!r.ok) throw new Error(`git ${args[0]}: ${r.salida}`)
  return r.salida
}

export const esRepo = (raiz: string) => git(raiz, 'rev-parse', '--is-inside-work-tree').ok
export const limpio = (raiz: string) => git(raiz, 'status', '--porcelain', ...FUERA).salida === ''

export function prepararRama(raiz: string, rama: string): void {
  if (git(raiz, 'branch', '--show-current').salida === rama) return
  const existe = git(raiz, 'rev-parse', '--verify', '--quiet', `refs/heads/${rama}`).ok
  exigir(raiz, 'switch', ...(existe ? [rama] : ['-c', rama]))
}

export function commit(raiz: string, mensaje: string): string | null {
  if (limpio(raiz)) return null
  exigir(raiz, 'add', '-A', ...FUERA)
  const nombres = exigir(raiz, 'diff', '--cached', '--name-only').split('\n').filter(n => ARCHIVO_SECRETO.test(n))
  const contenido = VALOR_SECRETO.test(exigir(raiz, 'diff', '--cached', '-U0', '--no-ext-diff', '--no-textconv'))
  if (nombres.length || contenido) {
    exigir(raiz, 'reset', '-q')
    // Se nombra el archivo, nunca el valor.
    throw new Error(`posible secreto sin subir a git: ${nombres.join(', ') || 'revisa los cambios'}`)
  }
  exigir(raiz, 'commit', '-q', '-m', mensaje)
  return exigir(raiz, 'rev-parse', '--short', 'HEAD')
}

/** Guarda en un stash lo que dejó una tarea bloqueada, para no contaminar la siguiente. */
export function apartar(raiz: string, mensaje: string): boolean {
  if (limpio(raiz)) return false
  exigir(raiz, 'stash', 'push', '-u', '-m', mensaje, ...FUERA)
  return true
}
