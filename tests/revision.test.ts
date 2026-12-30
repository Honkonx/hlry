// Meta: un goal con "revision" no se cierra sin pedir antes una revisión aparte.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { fijarAjuste } from '../src/core/ajustes.ts'
import { anotar, aprobar, rutas } from '../src/core/estado.ts'
import { encargo } from '../src/core/revisar.ts'
import { alParar, vigilar } from '../src/core/vigilar.ts'
import { proyecto, tarea } from './apoyo.ts'

test('vigilar pide revisión a un subagente antes de cerrar', () => {
  const raiz = proyecto([tarea('A')], { intentos: 9 })
  const plan = JSON.parse(readFileSync(rutas(raiz).plan, 'utf8'))
  plan.goals[0].revision = true
  writeFileSync(rutas(raiz).plan, JSON.stringify(plan))
  mkdirSync(rutas(raiz).dir, { recursive: true })
  aprobar(raiz)
  vigilar(raiz)
  writeFileSync(join(raiz, 'A.txt'), 'ok')
  assert.match(alParar(raiz)!, /revisi[oó]n[\s\S]*subagente/i)
  assert.equal(JSON.parse(readFileSync(rutas(raiz).estado, 'utf8')).goals.G.situacion, 'pendiente')
  anotar(raiz, 'subagente_fin', {})
  assert.equal(alParar(raiz), null)
  assert.equal(JSON.parse(readFileSync(rutas(raiz).estado, 'utf8')).goals.G.situacion, 'cerrado')
})

test('si nadie revisó y la persona lo exige, el goal no se cierra', () => {
  const raiz = proyecto([tarea('A')], { intentos: 9 })
  const plan = JSON.parse(readFileSync(rutas(raiz).plan, 'utf8'))
  plan.goals[0].revision = true
  writeFileSync(rutas(raiz).plan, JSON.stringify(plan))
  fijarAjuste(raiz, 'revisor', 'exigir')
  aprobar(raiz)
  vigilar(raiz)
  writeFileSync(join(raiz, 'A.txt'), 'ok')
  alParar(raiz)
  alParar(raiz)
  assert.equal(JSON.parse(readFileSync(rutas(raiz).estado, 'utf8')).goals.G.situacion, 'bloqueado')
})

function hastaElTope(revisor?: 'opcional') {
  const raiz = proyecto([tarea('A')], { intentos: 9 })
  const plan = JSON.parse(readFileSync(rutas(raiz).plan, 'utf8'))
  plan.goals[0].revision = true
  writeFileSync(rutas(raiz).plan, JSON.stringify(plan))
  if (revisor) fijarAjuste(raiz, 'revisor', revisor)
  aprobar(raiz)
  vigilar(raiz)
  writeFileSync(join(raiz, 'A.txt'), 'ok')
  const avisos: string[] = []
  const pideCambios = () => ({ aprueba: false, texto: 'falta X\nVEREDICTO: CAMBIOS' })
  for (let i = 0; i < 3; i++) alParar(raiz, Date.now(), undefined, a => avisos.push(a), pideCambios)
  return { situacion: JSON.parse(readFileSync(rutas(raiz).estado, 'utf8')).goals.G.situacion, avisos: avisos.join('\n') }
}

test('a la tercera negativa bloquea y dice que las pruebas pasaban', () => {
  const r = hastaElTope()
  assert.equal(r.situacion, 'bloqueado')
  assert.match(r.avisos, /las comprobaciones pasan, lo detuvo la revisión/)
})

test('con "revisor opcional" se cierra y lo pendiente queda anotado', () => {
  assert.equal(hastaElTope('opcional').situacion, 'cerrado')
})

test('la segunda revisión recibe la primera, sin su veredicto', () => {
  const plan = { objetivo: 'o', goals: [] } as any
  const goal = { id: 'G', titulo: 't', tareas: [{ titulo: 'a' }] } as any
  const texto = encargo(plan, goal, 'falta X\nVEREDICTO: CAMBIOS')
  assert.match(texto, /Ya revisaste este goal[\s\S]*falta X/)
  assert.doesNotMatch(texto.split('Revisa sin modificar')[0]!, /VEREDICTO/)
  assert.doesNotMatch(encargo(plan, goal), /Ya revisaste/)
})
