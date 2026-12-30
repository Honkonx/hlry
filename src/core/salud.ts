// Por qué no anda: lo que se puede comprobar desde fuera de la sesión, de una vez.
import './entorno.ts'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { leerRegistro } from './diagnostico.ts'
import { estaAprobado, rutaPersonal, rutas } from './estado.ts'
import { RAIZ_HLRY } from './instalar.ts'
import { cargarPlan } from './plan.ts'
import { edadDelUso, gastado } from './uso.ts'

const hay = (programa: string) => spawnSync(programa, ['--version'], { encoding: 'utf8', timeout: 15_000 }).status === 0

export function diagnosticar(raiz: string): string {
  const lineas: string[] = []
  const linea = (bien: boolean | null, texto: string) => lineas.push(`${bien === null ? '·' : bien ? '✔' : '✖'} ${texto}`)
  const version = JSON.parse(readFileSync(join(RAIZ_HLRY, 'package.json'), 'utf8')).version
  linea(null, `hlry ${version} en ${RAIZ_HLRY}`)
  linea(Number(process.versions.node.split('.')[0]) >= 24, `Node ${process.versions.node} (hace falta 24 o más)`)
  linea(hay('git'), 'git')
  linea(hay('gh') || null, hay('gh') ? 'gh, para saber si el repositorio es privado antes de subir' : 'sin gh: hlry no hará push')

  const r = rutas(raiz)
  if (!existsSync(r.plan)) linea(false, 'sin plan en este proyecto: /hlry nuevo')
  else
    try {
      const plan = cargarPlan(r.plan)
      linea(true, `plan legible: ${plan.goals.length} goal(s), ${plan.goals.flatMap(g => g.tareas).length} tarea(s)`)
      linea(estaAprobado(raiz), estaAprobado(raiz) ? 'plan aprobado' : 'plan sin aprobar: /hlry aprobar')
    } catch (error) {
      linea(false, `plan no válido: ${(error as Error).message.slice(0, 200)}`)
    }
  const vigilancia = rutaPersonal(raiz, 'vigilancias')
  if (!existsSync(vigilancia)) linea(null, 'ningún goal vigilado ahora')
  else {
    let v: { desde: number; goal: string; espera?: string }
    try {
      v = JSON.parse(readFileSync(vigilancia, 'utf8'))
    } catch {
      v = { desde: Date.now(), goal: '(vigilancia ilegible: /hlry empezar la rehace)' }
    }
    const horas = ((Date.now() - v.desde) / 3_600_000).toFixed(1)
    linea(null, v.espera ? `en espera de ${v.espera} (corrida de ${horas} h): /hlry empezar` : `vigilando ${v.goal} (corrida de ${horas} h)`)
  }
  if (existsSync(r.parar)) linea(null, 'detenido por ti; /hlry empezar lo reanuda')
  if (existsSync(vigilancia + '.lock')) linea(null, 'otra comprobación en marcha (o cortada a medias; se recupera sola)')

  const edad = edadDelUso()
  const gasto = gastado(raiz)
  linea(edad === null ? null : edad <= 30, edad === null ? 'sin dato de tu límite de uso: el tope de uso no puede actuar' : `dato de uso de hace ${edad} min${gasto === undefined ? '' : `; gasto de la sesión $${gasto.toFixed(2)}`}`)

  const fallo = leerRegistro(raiz).split('\n').filter(l => /fall|no se pudo|error/i.test(l)).at(-1)
  linea(fallo ? null : true, fallo ? `último error anotado: ${fallo.slice(0, 200)}` : 'sin errores anotados')
  return lineas.join('\n')
}
