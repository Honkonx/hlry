// Varios planes en fila. Cada uno lo aprueba una persona al ponerlo; se guarda fuera del proyecto.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { anotar, aprobar, cargarEstado, rutaPersonal, rutas } from './estado.ts'
import { cargarPlan, validarPlan } from './plan.ts'
import { conCerrojo, escribirEntero } from './seguro.ts'

export type Encolado = { objetivo: string; texto: string; huella: string }

const sha = (s: string) => createHash('sha256').update(s).digest('hex')

export function cola(raiz: string): Encolado[] {
  const ruta = rutaPersonal(raiz, 'colas')
  return existsSync(ruta) ? JSON.parse(readFileSync(ruta, 'utf8')) : []
}

function guardar(raiz: string, lista: Encolado[]): void {
  escribirEntero(rutaPersonal(raiz, 'colas'), JSON.stringify(lista))
}

// Leer, cambiar y guardar es una sola operación.
const solo = <T>(raiz: string, fn: () => T): T => conCerrojo(rutaPersonal(raiz, 'colas'), fn)

/** El texto que se guarda es el que la persona acaba de ver: cambiar el archivo después no afecta. */
export function encolar(raiz: string, texto: string): number {
  const errores = validarPlan(JSON.parse(texto), raiz)
  if (errores.length) throw new Error(`plan no válido:\n- ${errores.join('\n- ')}`)
  return solo(raiz, () => {
    const lista = cola(raiz)
    lista.push({ objetivo: JSON.parse(texto).objetivo, texto, huella: sha(texto) })
    guardar(raiz, lista)
    return lista.length
  })
}

function sacar(raiz: string, n: number): { lista: Encolado[]; uno: Encolado } {
  const lista = cola(raiz)
  if (!Number.isInteger(n) || n < 1 || n > lista.length) throw new Error(`no hay un plan número ${n} en la cola`)
  return { lista, uno: lista.splice(n - 1, 1)[0]! }
}

export function quitar(raiz: string, n: number): void {
  solo(raiz, () => guardar(raiz, sacar(raiz, n).lista))
}

export function subir(raiz: string, n: number): void {
  solo(raiz, () => {
    const { lista, uno } = sacar(raiz, n)
    lista.splice(Math.max(0, n - 2), 0, uno)
    guardar(raiz, lista)
  })
}

/** Si el plan actual está terminado, pone el siguiente de la cola. */
export function avanzarCola(raiz: string): boolean {
  return solo(raiz, () => avanzar(raiz))
}

function avanzar(raiz: string): boolean {
  const [siguiente, ...resto] = cola(raiz)
  if (!siguiente || sha(siguiente.texto) !== siguiente.huella) return false
  const r = rutas(raiz)
  if (existsSync(r.plan)) {
    const plan = cargarPlan(r.plan)
    const estado = cargarEstado(raiz, plan)
    if (plan.goals.some(g => estado.goals[g.id]!.situacion !== 'cerrado')) return false
    const anteriores = join(r.dir, 'anteriores')
    mkdirSync(anteriores, { recursive: true })
    const marca = Date.now()
    writeFileSync(join(anteriores, `plan-${marca}.json`), readFileSync(r.plan))
    // Las evidencias de lo terminado no se pierden.
    writeFileSync(join(anteriores, `estado-${marca}.json`), JSON.stringify(estado, null, 2))
  }
  mkdirSync(r.dir, { recursive: true })
  for (const f of [r.estado, rutaPersonal(raiz, 'estados')]) rmSync(f, { force: true })
  writeFileSync(r.plan, siguiente.texto)
  aprobar(raiz)
  guardar(raiz, resto)
  anotar(raiz, 'plan_siguiente', { objetivo: siguiente.objetivo, quedan: resto.length })
  return true
}
