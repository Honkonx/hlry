// Meta: la IA puede añadir el siguiente goal solo dentro del permiso que dio la persona.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { aprobar, estaAprobado, rutas } from '../src/core/estado.ts'
import { alParar, vigilar } from '../src/core/vigilar.ts'
import { proyecto, tarea } from './apoyo.ts'

const cli = join(import.meta.dirname, '..', 'src', 'cli', 'hlry.ts')
const goal = (id: string, extra: object = {}) => ({ id, titulo: id, tareas: [tarea(`T-${id}`, extra)] })
const goals = (raiz: string): string[] => JSON.parse(readFileSync(rutas(raiz).plan, 'utf8')).goals.map((g: any) => g.id)

function conPermiso(maxGoals?: number) {
  const raiz = proyecto([tarea('A')], { intentos: 9 })
  if (maxGoals) {
    const plan = JSON.parse(readFileSync(rutas(raiz).plan, 'utf8'))
    writeFileSync(rutas(raiz).plan, JSON.stringify({ ...plan, continuacion: { maxGoals } }))
    aprobar(raiz)
  }
  return raiz
}
function proponer(raiz: string, propuesta: object) {
  const ruta = join(raiz, 'propuesta.json')
  writeFileSync(ruta, JSON.stringify(propuesta))
  return spawnSync(process.execPath, [cli, 'proponer', raiz, ruta], { encoding: 'utf8' })
}

test('sin permiso en el plan no se añade nada', () => {
  const raiz = conPermiso()
  const r = proponer(raiz, goal('N1'))
  assert.notEqual(r.status, 0)
  assert.match(r.stderr, /continuacion/)
  assert.deepEqual(goals(raiz), ['G'])
})

test('con permiso se añade hasta el tope y el plan sigue aprobado', () => {
  const raiz = conPermiso(1)
  assert.equal(proponer(raiz, goal('N1')).status, 0)
  assert.ok(estaAprobado(raiz))
  assert.notEqual(proponer(raiz, goal('N2')).status, 0)
  assert.deepEqual(goals(raiz), ['G', 'N1'])
})

test('no admite comprobaciones con un programa que la persona no aprobó', () => {
  const raiz = conPermiso(3)
  assert.notEqual(proponer(raiz, goal('N1', { comprobacion: [{ cmd: ['cmd', '/c', 'exit 0'] }] })).status, 0)
  assert.deepEqual(goals(raiz), ['G'])
})

test('un plan cambiado a mano no se vuelve a aprobar al proponer', () => {
  const raiz = conPermiso(3)
  const plan = JSON.parse(readFileSync(rutas(raiz).plan, 'utf8'))
  writeFileSync(rutas(raiz).plan, JSON.stringify({ ...plan, objetivo: 'otro' }))
  assert.notEqual(proponer(raiz, goal('N1')).status, 0)
  assert.ok(!estaAprobado(raiz))
})

test('el goal propuesto se encadena, y al acabar se pide el siguiente una sola vez', () => {
  const raiz = conPermiso(2)
  vigilar(raiz)
  assert.equal(proponer(raiz, goal('N1')).status, 0)
  writeFileSync(join(raiz, 'A.txt'), 'ok')
  assert.match(alParar(raiz)!, /# Goal N1/)
  writeFileSync(join(raiz, 'T-N1.txt'), 'ok')
  assert.match(alParar(raiz)!, /hlry proponer/)
  assert.equal(alParar(raiz), null)
})
