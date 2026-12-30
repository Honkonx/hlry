// Goals que añade la IA (cuántos y cuándo corren), correcciones de la persona y "para probarlo".
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fijarAjuste } from '../src/core/ajustes.ts'
import { corregir, correcciones } from '../src/core/correcciones.ts'
import { textoAprobacion } from '../src/core/dialogo.ts'
import { aprobar, enEspera, rutas } from '../src/core/estado.ts'
import { resumenFinal } from '../src/core/informe.ts'
import { cargarPlan, validarPlan } from '../src/core/plan.ts'
import { proponer } from '../src/core/proponer.ts'
import { decidir } from '../src/hooks/guardia.ts'
import { alParar, empezar, vigilar } from '../src/core/vigilar.ts'
import { proyecto, tarea } from './apoyo.ts'

const nuevo = (raiz: string, id: string) => {
  const ruta = join(raiz, 'propuesta.json')
  writeFileSync(ruta, JSON.stringify({ id, titulo: id, tareas: [tarea(`T-${id}`)] }))
  return proponer(raiz, ruta)
}
const cambiarPlan = (raiz: string, cambio: (plan: any) => object) => {
  writeFileSync(rutas(raiz).plan, JSON.stringify(cambio(JSON.parse(readFileSync(rutas(raiz).plan, 'utf8')))))
  aprobar(raiz)
}

test('contestar que no con maxGoals 0 es un plan válido', () => {
  const plan = JSON.parse(readFileSync(rutas(proyecto([tarea('A')])).plan, 'utf8'))
  assert.deepEqual(validarPlan({ ...plan, continuacion: { maxGoals: 0 } }), [])
  assert.notDeepEqual(validarPlan({ ...plan, continuacion: { maxGoals: -1 } }), [])
})

test('permitidos por ajuste, los goals nuevos esperan el sí de la persona', () => {
  const raiz = proyecto([tarea('A')], { intentos: 9 })
  fijarAjuste(raiz, 'nuevos', '2')
  assert.match(vigilar(raiz)!, /puedes proponer hasta 2 goal/)
  nuevo(raiz, 'N1')
  assert.deepEqual(enEspera(raiz), ['N1'])
  writeFileSync(join(raiz, 'A.txt'), 'ok')
  // Cerrado el original, lo propuesto no se arma.
  assert.equal(alParar(raiz), null)
  assert.throws(() => empezar(raiz), /N1.*aprobar/)
  assert.match(textoAprobacion(raiz, cargarPlan(rutas(raiz).plan)), /esperan tu sí: N1/)
  assert.match(resumenFinal(raiz), /propuso la IA \(N1\)/)
  aprobar(raiz)
  assert.deepEqual(enEspera(raiz), [])
  assert.equal(empezar(raiz)!.goal, 'N1')
})

test('con correr-nuevos ejecutar corren al terminar los originales', () => {
  const raiz = proyecto([tarea('A')], { intentos: 9 })
  fijarAjuste(raiz, 'nuevos', '1')
  fijarAjuste(raiz, 'correr-nuevos', 'ejecutar')
  vigilar(raiz)
  nuevo(raiz, 'N1')
  writeFileSync(join(raiz, 'A.txt'), 'ok')
  assert.match(alParar(raiz)!, /# Goal N1/)
})

test('nuevos 0 lo prohíbe aunque el plan lo permita', () => {
  const raiz = proyecto([tarea('A')])
  cambiarPlan(raiz, p => ({ ...p, continuacion: { maxGoals: 3 } }))
  fijarAjuste(raiz, 'nuevos', '0')
  assert.throws(() => nuevo(raiz, 'N1'), /no se pueden añadir goals/)
})

test('lo que la persona corrige entra en el goal y queda entregado al cerrarlo', () => {
  const raiz = proyecto([tarea('A')], { intentos: 9 })
  assert.match(corregir(raiz, 'el botón\nno se ve'), /C1 anotada/)
  assert.match(vigilar(raiz)!, /C1\) el botón no se ve/)
  corregir(raiz, 'llegó tarde')
  writeFileSync(join(raiz, 'A.txt'), 'ok')
  alParar(raiz)
  // La que se anotó con el goal ya en marcha no iba en él.
  assert.deepEqual(correcciones(raiz).map(c => c.id), ['C2'])
  assert.match(corregir(raiz, 'otra'), /No quedan goals/)
})

test('un goal que ya pasa no se salta si hay correcciones pendientes', () => {
  const raiz = proyecto([tarea('A')])
  writeFileSync(join(raiz, 'A.txt'), 'ok')
  corregir(raiz, 'falta el título')
  assert.match(vigilar(raiz)!, /falta el título/)
})

test('al cerrar dice cómo probarlo', () => {
  const raiz = proyecto([tarea('A')])
  cambiarPlan(raiz, p => ({ ...p, goals: [{ ...p.goals[0], probar: 'abre index.html' }] }))
  vigilar(raiz)
  writeFileSync(join(raiz, 'A.txt'), 'ok')
  const avisos: string[] = []
  alParar(raiz, Date.now(), undefined, t => void avisos.push(t))
  assert.ok(avisos.includes('para probar G: abre index.html'))
  assert.match(resumenFinal(raiz), /para probarlo: abre index\.html/)
})

test('con un goal en marcha, la IA no anota correcciones en tu nombre', () => {
  const regla = { raiz: tmpdir(), protegidos: [] }
  const orden = ['hlry', 'corregir', '.', '"haz otra cosa"'].join(' ')
  assert.ok(decidir(regla, { tool_name: 'Bash', tool_input: { command: orden } }))
  assert.equal(decidir(regla, { tool_name: 'Bash', tool_input: { command: 'git log --oneline' } }), null)
})
