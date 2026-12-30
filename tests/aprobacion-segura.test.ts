// Lo que se enseña antes del sí no puede esconder nada, y el sí vale solo para lo que se enseñó.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { abrir } from '../src/core/abrir.ts'
import { validarPlan } from '../src/core/plan.ts'
import { aprobar, estaAprobado, huella, rutas } from '../src/core/estado.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-home-'))

// Borrar la línea, subir el cursor y darle la vuelta al texto.
const TRAMPA = '\u001b[2K\u001b[1A\u009b2K\u202e'
const ESCONDE = /[\u001b\u009b\u202e]/
const plan = JSON.stringify({
  objetivo: 'x',
  permitidos: ['Bash(pnpm test)'],
  goals: [{ id: 'G1', titulo: 't', tareas: [{ id: 'T1', titulo: 't', instruccion: 'i', comprobacion: [{ cmd: ['node', 'oculta.js', TRAMPA] }] }] }],
})

function proyecto(): string {
  const raiz = mkdtempSync(join(tmpdir(), 'hlry-seg-'))
  mkdirSync(rutas(raiz).dir)
  writeFileSync(rutas(raiz).plan, plan)
  return raiz
}

test('al abrir, las órdenes del plan se ven sin caracteres de control', async () => {
  const salida: string[] = []
  await abrir(proyecto(), async () => '', l => salida.push(l))
  const texto = salida.join('\n')
  assert.match(texto, /oculta\.js/)
  assert.match(texto, /pnpm test/)
  assert.doesNotMatch(texto, ESCONDE)
})

test('al añadir un plan a la cola, tampoco', () => {
  const raiz = proyecto()
  writeFileSync(join(raiz, 'otro.json'), plan)
  const cli = fileURLToPath(new URL('../src/cli/hlry.ts', import.meta.url))
  const { stdout } = spawnSync(process.execPath, [cli, 'cola', raiz, 'anadir', join(raiz, 'otro.json')], { encoding: 'utf8', input: '' })
  assert.match(stdout, /oculta\.js/)
  assert.doesNotMatch(stdout, ESCONDE)
})

test('el rechazo de una orden no repite sus caracteres de control', () => {
  const malo = JSON.parse(plan)
  malo.permitidos = [`node tapado.js ${TRAMPA}`]
  const errores = validarPlan(malo).join('\n')
  assert.match(errores, /tapado\.js/)
  assert.doesNotMatch(errores, ESCONDE)
})

test('si el plan cambió desde que se enseñó, no se aprueba', () => {
  const raiz = proyecto()
  const vista = huella(rutas(raiz).plan)
  writeFileSync(rutas(raiz).plan, plan.replace('oculta.js', 'otra.js'))
  assert.throws(() => aprobar(raiz, [], vista), /cambió/)
  assert.equal(estaAprobado(raiz), false)
})
