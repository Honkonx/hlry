// Qué goal está vigilado en un proyecto y lo que protege. Vive fuera del proyecto.
import { existsSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { ajuste, conLimites } from './ajustes.ts'
import { type ModoGit } from './cierre-git.ts'
import { escribirEntero } from './seguro.ts'
import { anotar, estaAprobado, huella, rutaPersonal, rutas } from './estado.ts'
import { cargarPlan } from './plan.ts'
import { correcciones } from './correcciones.ts'

export type Vigilancia = { goal: string; intentos: number; desde: number; huellas: Record<string, string>; sesion?: string; pedido?: boolean; revisado?: boolean; rechazos?: number; motor?: Motor; forzado?: Motor; defecto?: Motor; espera?: string; git?: ModoGit; ajenos?: string[]; previos?: string[]; cerrados?: number; sinTiempo?: number; correcciones?: string[]; reintentados?: string[] }
export type Motor = 'goal' | 'casillas'
export type Eleccion = Pick<Vigilancia, 'forzado' | 'defecto'>

// Fuera del proyecto: la IA no puede rehacer las huellas después de tocar una prueba.
export const archivo = (raiz: string) => rutaPersonal(raiz, 'vigilancias')
export const hash = (p: string) => (existsSync(p) ? huella(p) : '')

export function huellasDe(raiz: string, rutasRelativas: string[]): Record<string, string> {
  return Object.fromEntries(rutasRelativas.map(p => [join(raiz, p), hash(join(raiz, p))]))
}

export function guardarVigilancia(raiz: string, v: Vigilancia): void {
  escribirEntero(archivo(raiz), JSON.stringify(v))
}

/** El goal vigilado de esta sesión y lo que protege, o null. Lo usa la guardia. */
export function vigilancia(raiz: string, sesion?: string): { protegidos: string[]; sinPreguntas: boolean; entreGoals?: boolean } | null {
  if (!existsSync(raiz) || !existsSync(archivo(raiz))) return null
  const v: Vigilancia = JSON.parse(readFileSync(archivo(raiz), 'utf8'))
  if (sesion && v.sesion && v.sesion !== sesion) return null
  return {
    protegidos: Object.keys(v.huellas).filter(p => p !== rutas(raiz).plan).map(p => relative(raiz, p)),
    // Esperando el siguiente goal no se está trabajando: se puede preguntar.
    sinPreguntas: !v.espera && sinSupervision(raiz),
    // Entre goals nadie trabaja: se espera a la persona.
    ...(v.espera ? { entreGoals: true } : {}),
  }
}

// Encadenando seguido nadie está mirando: una pregunta dejaría el goal parado.
function sinSupervision(raiz: string): boolean {
  if (existsSync(rutas(raiz).parar) || !estaAprobado(raiz)) return false
  const flujo = conLimites(raiz, cargarPlan(rutas(raiz).plan)).flujo
  const encadenar = ajuste(raiz, 'encadenar') ?? flujo?.encadenar ?? 'seguido'
  return (ajuste(raiz, 'preguntas') ?? flujo?.preguntas ?? (encadenar === 'seguido' ? 'anotar' : 'permitir')) === 'anotar'
}
