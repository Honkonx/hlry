// Un plan nuevo no pisa al anterior, y el informe no cuenta las horas paradas.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { aprobar, cargarEstado, guardarEstado, rutas } from '../src/core/estado.ts'
import { informe } from '../src/core/informe.ts'
import { cargarPlan } from '../src/core/plan.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-home-'))

const escribir = (raiz: string, objetivo: string) => {
  const tarea = { id: 'T1', titulo: 't', instruccion: 'i', comprobacion: [{ cmd: ['node', '-v'] }] }
  writeFileSync(rutas(raiz).plan, JSON.stringify({ objetivo, goals: [{ id: 'G1', titulo: 'uno', tareas: [tarea] }] }))
}
const proyecto = (objetivo: string) => {
  const raiz = mkdtempSync(join(tmpdir(), 'hlry-historial-'))
  mkdirSync(rutas(raiz).dir)
  escribir(raiz, objetivo)
  return raiz
}

test('al aprobar otro plan, el terminado queda entero en el archivo y el nuevo empieza limpio', () => {
  const raiz = proyecto('temporizador')
  aprobar(raiz)
  const estado = cargarEstado(raiz, cargarPlan(rutas(raiz).plan))
  estado.goals.G1!.situacion = 'cerrado'
  guardarEstado(raiz, estado)
  writeFileSync(join(rutas(raiz).dir, 'informe.md'), 'informe viejo')

  escribir(raiz, 'calculadora')
  aprobar(raiz)
  const archivo = join(rutas(raiz).dir, 'archivo')
  const viejo = readdirSync(archivo).map(n => join(archivo, n)).find(d => readFileSync(join(d, 'plan.json'), 'utf8').includes('temporizador'))!
  assert.equal(readFileSync(join(viejo, 'informe.md'), 'utf8'), 'informe viejo')
  assert.match(readFileSync(join(viejo, 'estado.json'), 'utf8'), /cerrado/)
  assert.equal(existsSync(join(rutas(raiz).dir, 'informe.md')), false)
  assert.equal(cargarEstado(raiz, cargarPlan(rutas(raiz).plan)).goals.G1!.situacion, 'pendiente')
  assert.match(readFileSync(rutas(raiz).plan, 'utf8'), /calculadora/)
})

test('volver a aprobar el mismo plan no mueve nada', () => {
  const raiz = proyecto('mismo')
  aprobar(raiz)
  writeFileSync(join(rutas(raiz).dir, 'informe.md'), 'sigue')
  aprobar(raiz)
  assert.equal(readFileSync(join(rutas(raiz).dir, 'informe.md'), 'utf8'), 'sigue')
})

test('el tiempo parado no cuenta: un hueco de una hora no suma', () => {
  const raiz = proyecto('tiempo')
  const a = (minuto: number, evento: string, extra: object = {}) => JSON.stringify({ t: new Date(Date.UTC(2026, 0, 1, 10, minuto)).toISOString(), evento, ...extra })
  writeFileSync(rutas(raiz).diario, [a(0, 'goal_inicio', { goal: 'G1' }), a(3, 'subagente_fin'), a(71, 'actividad'), a(72, 'goal_cerrado', { goal: 'G1' })].join('\n') + '\n')
  assert.match(informe(raiz), /- G1: 1 tareas \(4 min\)\n- en total \(4 min\)/)
})
