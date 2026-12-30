import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { guardarEstado, cargarEstado } from '../src/core/estado.ts'
import { cargarPlan } from '../src/core/plan.ts'
import { tablero } from '../src/core/tablero.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-home-'))

test('con un plan grande se ve el goal actual, cuántos hay y el resumen de cada uno', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'hlry-tablero-'))
  mkdirSync(join(raiz, '.hlry'))
  const goals = Array.from({ length: 300 }, (_, i) => ({ id: `G${i + 1}`, titulo: `Goal ${i + 1}`, contexto: `Frase del goal ${i + 1}. Sobra.`, tareas: Array.from({ length: 30 }, (_, j) => ({ id: `G${i + 1}T${j}`, titulo: `tarea ${j}`, instruccion: 'i', comprobacion: [{ cmd: ['node', '-v'] }] })) }))
  writeFileSync(join(raiz, '.hlry/plan.json'), JSON.stringify({ objetivo: 'o', goals }))
  const plan = cargarPlan(join(raiz, '.hlry/plan.json'))
  const estado = cargarEstado(raiz, plan)
  for (let i = 1; i <= 150; i++) estado.goals[`G${i}`] = { situacion: 'cerrado' }
  guardarEstado(raiz, estado)
  const salida = tablero(raiz)
  assert.ok(salida.split('\n').length <= 60)
  for (const dato of ['300 goals: 150 cerrados', 'G151', 'Frase del goal 151.', 'y 18 tareas más']) assert.ok(salida.includes(dato), dato)
  assert.doesNotMatch(salida, /Sobra|G200/)
})
