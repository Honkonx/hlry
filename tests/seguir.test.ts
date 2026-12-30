// Un goal que no sale no detiene la corrida: se sigue con lo que se pueda y se reintenta al final.
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fijarAjuste, rige } from '../src/core/ajustes.ts'
import { aprobar, cargarEstado, rutas } from '../src/core/estado.ts'
import { informe } from '../src/core/informe.ts'
import { cargarPlan, cumplida, validarPlan } from '../src/core/plan.ts'
import { alParar, vigilar } from '../src/core/vigilar.ts'
import { tarea } from './apoyo.ts'

function proyecto(goals: object[]) {
  const raiz = mkdtempSync(join(tmpdir(), 'hlry-seguir-'))
  mkdirSync(rutas(raiz).dir)
  writeFileSync(rutas(raiz).plan, JSON.stringify({ objetivo: 'x', limites: { intentos: 1 }, goals }))
  aprobar(raiz)
  return raiz
}
const goal = (id: string, tareas: object[], extra: object = {}) => ({ id, titulo: id, tareas, ...extra })
const estado = (raiz: string) => cargarEstado(raiz, cargarPlan(rutas(raiz).plan))
const hecha = (raiz: string, id: string) => writeFileSync(join(raiz, `${id}.txt`), 'ok')

test('lo que no se pudo hacer se reintenta una vez, y lo que no depende de ello sigue antes', () => {
  const raiz = proyecto([goal('G1', [tarea('A')]), goal('G2', [tarea('B')])])
  vigilar(raiz)
  assert.match(alParar(raiz)!, /G1 bloqueado[\s\S]*B/)
  hecha(raiz, 'B')
  const vuelta = alParar(raiz)!
  assert.match(vuelta, /segunda vuelta[\s\S]*otro enfoque/i)
  assert.equal(estado(raiz).goals.G1!.situacion, 'pendiente')
  // Una sola vez: si vuelve a fallar, se acaba.
  assert.equal(alParar(raiz), null)
  assert.equal(estado(raiz).goals.G1!.situacion, 'bloqueado')
  assert.equal(estado(raiz).goals.G2!.situacion, 'cerrado')
})

test('si falla la comprobación del goal entero también hay segunda vuelta, y el dependiente espera', () => {
  const entero = tarea('Z').comprobacion
  const raiz = proyecto([goal('G1', [tarea('A')], { comprobacion: entero }), goal('G2', [tarea('B')], { depende: ['G1'] })])
  vigilar(raiz)
  hecha(raiz, 'A')
  // A pasa: es avance y hay otro intento antes de darlo por bloqueado.
  assert.ok(alParar(raiz))
  assert.match(alParar(raiz)!, /segunda vuelta/i)
  assert.equal(alParar(raiz), null)
  assert.equal(estado(raiz).goals.G1!.situacion, 'bloqueado')
  assert.equal(estado(raiz).goals.G2!.situacion, 'pendiente')
})

test('un goal corre si lo que necesita del anterior está hecho', () => {
  const planDe = (depende: string[]) => ({ goals: [goal('G1', [tarea('A'), tarea('B')]), goal('G2', [tarea('C', { depende })], { depende: ['G1'] })] })
  const con = (b: string) => ({ goals: { G1: { situacion: 'bloqueado' } }, tareas: { A: { situacion: 'hecha' }, B: { situacion: b } } }) as never
  const cabe = (depende: string[], b: string) => {
    const plan = planDe(depende) as never as Parameters<typeof cumplida>[0]
    return cumplida(plan, con(b), plan.goals[1]!, 'G1')
  }
  // Solo lo paró la revisión: está todo hecho.
  assert.equal(cabe([], 'hecha'), true)
  // Pide solo A, que salió; no le afecta que B fallara.
  assert.equal(cabe(['A'], 'bloqueada'), true)
  assert.equal(cabe(['B'], 'bloqueada'), false)
  // No dice qué necesita: espera a que el anterior salga.
  assert.equal(cabe([], 'bloqueada'), false)
  assert.deepEqual(validarPlan({ objetivo: 'x', ...planDe(['A']) }), [])
})

test('si el revisor no puede correr, se cierra diciendo que quedó sin revisar; "exigir" lo bloquea', () => {
  for (const exige of [false, true]) {
    const raiz = proyecto([goal('G', [tarea('A')], { revision: true })])
    // La ventana de ajustes tiene que decir lo que de verdad pasa.
    assert.equal(rige(raiz, 'revisor'), 'normal')
    if (exige) fijarAjuste(raiz, 'revisor', 'exigir')
    vigilar(raiz)
    hecha(raiz, 'A')
    alParar(raiz)
    alParar(raiz)
    assert.equal(estado(raiz).goals.G!.situacion, exige ? 'bloqueado' : 'cerrado')
    if (!exige) assert.match(informe(raiz), /cerrado \(comprobaciones\)\. sin revisar/)
  }
})
