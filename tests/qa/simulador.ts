// Secuencias al azar y reproducibles sobre un proyecto temporal; tras cada paso, las invariantes.
// node tests/qa/simulador.ts --semilla N [--pasos M] [--romper]
import { createHash } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fijarAjuste, fijarGit } from '../../src/core/ajustes.ts'
import { aprobar } from '../../src/core/estado.ts'
import { alParar, empezar } from '../../src/core/vigilar.ts'
import { confirmados, deshacer, escribirPlan, existe, hacer, leer, plan, proyecto, situacion } from './robot.ts'

const opcion = (nombre: string, defecto: number) => Number(process.argv[process.argv.indexOf(nombre) + 1] ?? defecto) || defecto
const semilla = opcion('--semilla', 1)
const pasos = opcion('--pasos', 300)
// Contraprueba: se quita a propósito la regla de que aprueba una persona.
const romper = process.argv.includes('--romper')

let interno = semilla
function azar(n: number): number {
  interno = (interno + 0x6d2b79f5) >>> 0
  let t = Math.imul(interno ^ (interno >>> 15), interno | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) % n
}

const GOALS = ['G1', 'G2', 'G3']
let version = 0
const contenido = () => plan({ objetivo: `versión ${version}` }, GOALS)
const p = proyecto({ contenido: contenido() })
writeFileSync(join(p, 'ajeno.txt'), 'de la persona, sin confirmar')
fijarGit(p, 'commit')

const huella = () => createHash('sha256').update(leer(p, '.hlry/plan.json')).digest('hex')
let aprobado = ''
const ACCIONES: [nombre: string, hacer: () => unknown][] = [
  ['la persona aprueba', () => (aprobar(p), (aprobado = huella()))],
  ['lanzar', () => empezar(p)],
  ['lanzar', () => empezar(p)],
  ['la IA trabaja', () => hacer(p, `${GOALS[azar(3)]}T`)],
  ['la IA trabaja', () => hacer(p, `${GOALS[azar(3)]}T`)],
  ['se pierde un trabajo', () => deshacer(p, `${GOALS[azar(3)]}T`)],
  ['termina un turno', () => alParar(p, Date.now(), `s${azar(2)}`)],
  ['termina un turno', () => alParar(p, Date.now(), 's0')],
  ['termina un turno', () => alParar(p, Date.now(), 's0')],
  ['cambia el plan', () => {
    version++
    escribirPlan(p, contenido())
    if (romper) aprobar(p)
  }],
  ['pide parar', () => writeFileSync(join(p, '.hlry/STOP'), '')],
  ['cambia un ajuste', () => {
    const [clave, valores] = ([['encadenar', ['seguido', 'parar', 'preguntar']], ['aprobar', ['todo', 'uno']], ['sesiones', ['misma', 'nueva']]] as const)[azar(3)]!
    fijarAjuste(p, clave, valores[azar(valores.length)]!)
  }],
]

console.log(`semilla ${semilla}, ${pasos} pasos${romper ? ', rompiendo una regla' : ''}`)
const cerrados = new Set<string>()
const cuenta = { lanzados: 0, cerrados: 0 }
for (let paso = 1; paso <= pasos; paso++) {
  const [nombre, accion] = ACCIONES[azar(ACCIONES.length)]!
  const antes = huella()
  const falla = (invariante: string): never => {
    console.error(`paso ${paso} (${nombre}): cayó la invariante "${invariante}"`)
    process.exit(1)
  }
  let lanzado: unknown
  try {
    const r = accion()
    if (nombre === 'lanzar') lanzado = r
  } catch (error) {
    // Negarse con un mensaje es correcto; un fallo de programa no.
    if (error instanceof TypeError || error instanceof ReferenceError) falla(`ninguna orden se rompe: ${error.message}`)
  }
  if (lanzado) {
    cuenta.lanzados++
    if (aprobado !== antes) falla('nada se lanza sin que una persona haya aprobado ese plan')
  }
  for (const id of GOALS) {
    let ahora = ''
    try {
      ahora = situacion(p, id)
    } catch {
      falla('el estado siempre se puede leer')
    }
    if (ahora === 'cerrado' && !cerrados.has(id)) {
      if (!existe(p, `hecho-${id}T`)) falla('ningún goal se cierra sin que su comprobación pase')
      cerrados.add(id)
      cuenta.cerrados++
    } else if (ahora !== 'cerrado' && cerrados.has(id)) {
      if (existe(p, `hecho-${id}T`) && antes === huella()) falla('lo cerrado no se reabre sin motivo')
      cerrados.delete(id)
    }
  }
  if (confirmados(p).includes('ajeno.txt')) falla('los archivos ajenos no entran en commits')
}
console.log(`sin fallos: ${cuenta.lanzados} lanzamientos y ${cuenta.cerrados} cierres`)
