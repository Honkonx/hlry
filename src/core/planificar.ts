import { tamanoGoal } from './ajustes.ts'
// De una idea a un borrador de definición, mapa y plan. Nunca aprueba: eso es del usuario.
import { existsSync, mkdirSync, readFileSync, copyFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Adaptador } from '../adapters/tipos.ts'
import { rutas } from './estado.ts'
import { validarMapa } from './mapa.ts'
import { validarPlan } from './plan.ts'

export const BORRADOR = 'hlry-borrador'
const ARCHIVOS = ['definicion.md', 'mapa.json', 'plan.json']

export function revisarBorrador(raiz: string, carpeta = BORRADOR): { errores: string[]; avisos: string[] } {
  const dir = join(raiz, carpeta)
  const faltan = ARCHIVOS.filter(f => !existsSync(join(dir, f)))
  if (faltan.length) return { errores: faltan.map(f => `falta ${carpeta}/${f}`), avisos: [] }
  try {
    const plan = JSON.parse(readFileSync(join(dir, 'plan.json'), 'utf8'))
    const errores = validarPlan(plan, raiz)
    if (errores.length) return { errores, avisos: [] }
    return validarMapa(JSON.parse(readFileSync(join(dir, 'mapa.json'), 'utf8')), plan)
  } catch (error) {
    return { errores: [`JSON ilegible: ${(error as Error).message}`], avisos: [] }
  }
}

function pedido(idea: string, errores: string[], contexto: string, tamano = { min: 10, max: 20, largas: 4 }): string {
  return [
    'Prepara el plan de un proyecto. No construyas el producto.',
    `Idea del usuario: ${idea}`,
    contexto,
    `Escribe solo en ${BORRADOR}/:`,
    '1. definicion.md: qué se quiere lograr, qué se necesita, restricciones, cómo se sabrá que terminó y dudas para el usuario.',
    '2. mapa.json: {"capas":[{"id","nombre","areas":[{"id","nombre"}]}]} con las capas del proyecto y las áreas de cada una.',
    '3. plan.json: {"objetivo","limites":{"intentos":3},"goals":[{"id","titulo","depende":[],"revision":true,"tareas":[{"id","titulo","instruccion","area","depende":[],"comprobacion":[{"cmd":["node","--test","tests/x.test.js"]}],"protege":["tests/x.test.js"]}]}]}',
    `Un goal es un trabajo de horas: agrupa entre ${tamano.min} y ${tamano.max} tareas, o menos si al menos ${tamano.largas} son largas ("larga": true). Empieza por las de diseño (documento o decisión comprobable) y termina con las de prueba de extremo a extremo. Marca "revision": true.`,
    'Cada tarea es pequeña, lleva un área del mapa y una comprobación ejecutable (argumentos sueltos, sin shell) que hoy falle.',
    'Si la comprobación necesita un archivo de prueba, la primera tarea del goal lo crea y las siguientes lo protegen.',
    errores.length ? `El borrador anterior tiene estos errores, corrígelos:\n- ${errores.join('\n- ')}` : '',
  ].filter(Boolean).join('\n\n')
}

export async function planificar(raiz: string, idea: string, adaptador: Adaptador, intentos = 3, contexto = '') {
  mkdirSync(join(raiz, BORRADOR), { recursive: true })
  let resultado = { errores: [] as string[], avisos: [] as string[] }
  for (let i = 0; i < intentos; i++) {
    const res = await adaptador.ejecutar({ raiz, prompt: pedido(idea, resultado.errores, contexto, tamanoGoal(raiz)), minutos: 20, archivos: [`${BORRADOR}/`] })
    resultado = revisarBorrador(raiz)
    if (res.limite) resultado.errores.push('límite de uso alcanzado')
    if (!resultado.errores.length || res.limite) break
  }
  return resultado
}

/** Copia a .hlry un borrador válido. Sigue haciendo falta "hlry aprobar". */
export function adoptar(raiz: string): void {
  const { errores } = revisarBorrador(raiz)
  if (errores.length) throw new Error(`el borrador no es válido:\n- ${errores.join('\n- ')}`)
  const destino = rutas(raiz).dir
  if (existsSync(rutas(raiz).plan)) throw new Error('ya hay un .hlry/plan.json; muévelo antes de adoptar otro')
  mkdirSync(destino, { recursive: true })
  for (const f of ARCHIVOS) copyFileSync(join(raiz, BORRADOR, f), join(destino, f))
}
