// Planes grandes: un resumen que permite decidir y comprobaciones aplazadas a cada goal.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { CABE, textoAprobacion } from '../src/core/dialogo.ts'
import { rutas } from '../src/core/estado.ts'
import { resumenFinal } from '../src/core/informe.ts'
import { cargarPlan } from '../src/core/plan.ts'
import { revisarAlLlegar, sinDemostrar, verdes } from '../src/core/verdes.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-home-'))

function proyecto(goals: number, tareas: number, cmd: (g: number, t: number) => string[], mas: object = {}) {
  const raiz = mkdtempSync(join(tmpdir(), 'hlry-grande-'))
  mkdirSync(rutas(raiz).dir)
  const lista = Array.from({ length: goals }, (_, i) => ({ id: `G${i + 1}`, titulo: 't', tareas: Array.from({ length: tareas }, (_, j) => ({ id: `G${i + 1}T${j}`, titulo: 't', instruccion: 'i', comprobacion: [{ cmd: cmd(i + 1, j) }] })) }))
  writeFileSync(rutas(raiz).plan, JSON.stringify({ objetivo: 'o', goals: lista, ...mas }))
  return raiz
}

const detalle = (raiz: string) => readFileSync(join(rutas(raiz).dir, 'aprobacion-detalle.md'), 'utf8')
const resumen = (raiz: string) => textoAprobacion(raiz, cargarPlan(rutas(raiz).plan))

test('el resumen dice lo esencial y dónde está lo demás', () => {
  const raiz = proyecto(100, 3, (g, t) => (g === 50 && t === 1 ? ['node', '-e', 'borrar()'] : ['node', 'meta.js', `G${g}`, `${t}`]), { supuestos: ['usa la base local'], permitidos: ['Bash(node --test:*)'] })
  const texto = resumen(raiz)
  assert.ok(texto.length <= CABE)
  for (const dato of ['100 goal(s), 300 tarea(s)', 'aprobacion-detalle.md', 'usa la base local', 'Bash(node --test:*)', 'node meta.js (×299)', 'borrar()', 'solo se comprueba el primer goal']) assert.ok(texto.includes(dato), dato)
  assert.ok(texto.indexOf('borrar()') < texto.indexOf('(×299)'))
  assert.match(detalle(raiz), /G100 G100T2: node meta\.js G100 2/)
})

test('por grande que sea cabe en una pregunta, y en el archivo está entero', () => {
  const largo = 'x'.repeat(3000)
  const raiz = proyecto(200, 1, g => [`programa${g}`, largo], { objetivo: largo, supuestos: [largo, largo, 'tercero'], permitidos: [`Bash(pytest ${largo})`] })
  const texto = resumen(raiz)
  assert.ok(texto.length <= CABE, String(texto.length))
  assert.match(texto, /aprobacion-detalle\.md/)
  assert.ok(detalle(raiz).includes('programa199 ') && detalle(raiz).includes('tercero'))
})

test('al aprobar se mira el primer goal; los demás, al llegar, y salen en el resumen', () => {
  const raiz = proyecto(3, 4, g => ['node', '-e', `process.exit(${g === 2 ? 0 : 1})`])
  const plan = cargarPlan(rutas(raiz).plan)
  const vistas: string[] = []
  assert.deepEqual(verdes(raiz, plan, t => vistas.push(t)), [])
  assert.deepEqual(vistas, ['G1T0', 'G1T1', 'G1T2', 'G1T3'])
  assert.deepEqual(sinDemostrar(raiz, plan).verdes, [])
  revisarAlLlegar(raiz, plan, plan.goals[1]!)
  assert.deepEqual(sinDemostrar(raiz, plan).verdes, ['G2T0', 'G2T1', 'G2T2', 'G2T3'])
  assert.match(resumenFinal(raiz), /ya pasaba antes de trabajar.*G2T0/)
})

test('lo que no da tiempo a comprobar se dice, y lo de otro plan no se arrastra', () => {
  const raiz = proyecto(2, 6, () => ['node', '-e', 'process.exit(0)'])
  const plan = cargarPlan(rutas(raiz).plan)
  revisarAlLlegar(raiz, plan, plan.goals[1]!, -1)
  assert.equal(sinDemostrar(raiz, plan).sinComprobar.length, 6)
  assert.match(resumenFinal(raiz), /no dio tiempo a comprobar.*G2T0/)
  const otro = proyecto(2, 6, () => ['node', '-e', 'process.exit(1)'])
  assert.deepEqual(sinDemostrar(raiz, cargarPlan(rutas(otro).plan)), { verdes: [], sinComprobar: [] })
})

test('el detalle no se escribe a través de un enlace', () => {
  const raiz = proyecto(200, 1, g => ['node', '-e', `paso${g}()`])
  const trampa = mkdtempSync(join(tmpdir(), 'hlry-enlace-'))
  symlinkSync(rutas(raiz).dir, join(trampa, '.hlry'), 'junction')
  assert.throws(() => textoAprobacion(trampa, cargarPlan(rutas(trampa).plan)), /enlace/)
  assert.equal(existsSync(join(rutas(raiz).dir, 'aprobacion-detalle.md')), false)
})

test('al aprobar desde el panel se anota por dónde va y se quita al acabar', () => {
  const raiz = proyecto(1, 2, () => ['node', '-e', `process.exit(require('fs').existsSync('.hlry/avance.txt') ? 1 : 0)`])
  const panel = (...a: string[]) => spawnSync(process.execPath, [resolve('src/panel/aprobar.ts'), raiz, ...a], { encoding: 'utf8' })
  const huella = /huella:(\w+)/.exec(panel('--ver').stdout)![1]
  assert.equal(panel(`--huella=${huella}`).status, 0)
  assert.equal(existsSync(join(rutas(raiz).dir, 'avance.txt')), false)
})

