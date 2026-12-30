// Corre en una copia de trabajo de git aparte: la carpeta de la persona no se toca.
import '../core/entorno.ts'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { aprobar, cargarEstado, guardarEstado, rutaPersonal, rutas } from '../core/estado.ts'
import { sinEnlace } from '../core/enlaces.ts'
import type { Plan } from '../core/plan.ts'
import { opcionesGit } from '../core/git-opciones.ts'

// Fuera de ~/.hlry: la guardia cierra esa carpeta entera.
export const carpetaAislada = (raiz: string) =>
  join(process.env.HLRY_TRABAJO ?? join(homedir(), 'hlry-trabajo'), createHash('sha256').update(realpathSync.native(raiz)).digest('hex').slice(0, 12))

export function prepararAislado(raiz: string, plan: Plan): string {
  const dir = carpetaAislada(raiz)
  const git = (...a: string[]) => spawnSync('git', [...opcionesGit(raiz), ...a], { cwd: raiz, encoding: 'utf8' })
  if (!existsSync(dir)) {
    mkdirSync(dirname(dir), { recursive: true })
    const rama = plan.git!.rama
    const existe = git('rev-parse', '--verify', '--quiet', `refs/heads/${rama}`).status === 0
    const r = git('worktree', 'add', ...(existe ? [dir, rama] : ['-b', rama, dir]))
    if (r.status !== 0) throw new Error(`no pude crear la copia aislada: ${r.stderr.trim()}`)
  }
  mkdirSync(rutas(dir).dir, { recursive: true })
  for (const f of ['plan.json', 'mapa.json']) if (existsSync(join(rutas(raiz).dir, f))) copyFileSync(join(rutas(raiz).dir, f), join(rutas(dir).dir, f))
  rmSync(rutas(dir).parar, { force: true })
  // Si una corrida se cortó, manda lo más reciente: no se repite lo ya hecho.
  const fecha = (r: string) => {
    const f = rutaPersonal(r, 'estados')
    return existsSync(f) ? String(JSON.parse(readFileSync(f, 'utf8')).actualizado) : ''
  }
  if (fecha(raiz) >= fecha(dir)) guardarEstado(dir, cargarEstado(raiz, plan))
  // El visto bueno vale porque el plan es byte a byte el que la persona aprobó.
  aprobar(dir)
  rmSync(rutaPersonal(dir, 'proyectos'), { force: true })
  return dir
}

/** Devuelve a la carpeta de la persona lo que se sabe de la corrida. */
export function recogerAislado(raiz: string, dir: string, plan: Plan): void {
  guardarEstado(raiz, cargarEstado(dir, plan))
  for (const f of ['diario.jsonl', 'decisiones.md', 'preguntas.md']) {
    const origen = join(rutas(dir).dir, f)
    if (!existsSync(origen)) continue
    sinEnlace(rutas(raiz).dir, join(rutas(raiz).dir, f))
    appendFileSync(join(rutas(raiz).dir, f), readFileSync(origen))
    rmSync(origen)
  }
}
