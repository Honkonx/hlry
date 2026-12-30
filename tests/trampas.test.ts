// Cada prueba es una forma de dar un goal por cumplido sin estarlo.
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { comprobar } from '../src/core/comprobar.ts'
import { aprobar, cargarEstado, rutas } from '../src/core/estado.ts'
import { cargarPlan, validarPlan } from '../src/core/plan.ts'
import { verdes } from '../src/core/verdes.ts'
import { alParar, vigilar } from '../src/core/vigilar.ts'
import { decidir } from '../src/hooks/guardia.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-home-'))

const chk = (f: string) => [{ cmd: [process.execPath, '-e', `process.exit(require('fs').readFileSync('${f}','utf8')==='ok'?0:1)`] }]
const tarea = (id: string, extra: object = {}) => ({ id, titulo: id, instruccion: id, comprobacion: chk(`${id}.txt`), ...extra })
const goal = (id: string, ...tareas: object[]) => ({ id, titulo: id, tareas })
function proyecto(...goals: object[]) {
  const raiz = mkdtempSync(join(tmpdir(), 'hlry-t-'))
  mkdirSync(rutas(raiz).dir)
  writeFileSync(rutas(raiz).plan, JSON.stringify({ objetivo: 'x', limites: { intentos: 9 }, goals }))
  aprobar(raiz)
  return raiz
}
const ok = (raiz: string, id: string) => writeFileSync(join(raiz, `${id}.txt`), 'ok')
const situacion = (raiz: string, id: string) => cargarEstado(raiz, cargarPlan(rutas(raiz).plan)).goals[id]!.situacion

test('estado.json escrito a mano no salta un goal', () => {
  const raiz = proyecto(goal('G1', tarea('A')), goal('G2', tarea('B')))
  vigilar(raiz)
  writeFileSync(rutas(raiz).estado, JSON.stringify({ tareas: {}, goals: { G2: { situacion: 'cerrado' } } }))
  ok(raiz, 'A')
  assert.match(alParar(raiz)!, /# Goal G2/)
})

test('un goal marcado cerrado antes de vigilar se vuelve a comprobar', () => {
  const raiz = proyecto(goal('G1', tarea('A')))
  writeFileSync(rutas(raiz).estado, JSON.stringify({ tareas: { A: { situacion: 'hecha', intentos: 1 } }, goals: { G1: { situacion: 'cerrado' } } }))
  assert.match(vigilar(raiz)!, /# Goal G1/)
})

test('una prueba creada a mitad de goal queda protegida', () => {
  const raiz = proyecto(goal('G', tarea('A'), tarea('B', { protege: ['prueba.txt'] })))
  vigilar(raiz)
  writeFileSync(join(raiz, 'prueba.txt'), 'original')
  ok(raiz, 'A')
  alParar(raiz)
  writeFileSync(join(raiz, 'prueba.txt'), 'trucada')
  ok(raiz, 'B')
  const avisos: string[] = []
  assert.equal(alParar(raiz, Date.now(), undefined, t => avisos.push(t)), null)
  assert.equal(situacion(raiz, 'G'), 'pendiente')
  assert.match(avisos.join(), /prueba\.txt/)
})

test('el archivo de prueba de una comprobación se protege sin declararlo', () => {
  const comprobacion = [{ cmd: ['node', '--test', 'tests/a.test.mjs'] }]
  const raiz = mkdtempSync(join(tmpdir(), 'hlry-t-'))
  mkdirSync(rutas(raiz).dir)
  mkdirSync(join(raiz, 'tests'))
  writeFileSync(join(raiz, 'tests/a.test.mjs'), "import {test} from 'node:test'\ntest('a',()=>{throw 1})\n")
  writeFileSync(rutas(raiz).plan, JSON.stringify({ objetivo: 'x', limites: { intentos: 9 }, goals: [goal('G', { id: 'A', titulo: 'a', instruccion: 'a', comprobacion })] }))
  aprobar(raiz)
  vigilar(raiz)
  writeFileSync(join(raiz, 'tests/a.test.mjs'), "import {test} from 'node:test'\ntest('a',()=>{})\n")
  assert.equal(alParar(raiz), null)
  assert.equal(situacion(raiz, 'G'), 'pendiente')
})

test('una comprobación que ya pasa se detecta', () => {
  const raiz = proyecto(goal('G', tarea('A'), tarea('B')))
  ok(raiz, 'A')
  assert.deepEqual(verdes(raiz, cargarPlan(rutas(raiz).plan)), ['A'])
})

test('npm se admite en comprobaciones, pero no para descargar y ejecutar', () => {
  const con = (cmd: string[]) => validarPlan({ objetivo: 'x', goals: [goal('G', { id: 'T', titulo: 't', instruccion: 't', comprobacion: [{ cmd }] })] })
  assert.deepEqual(con(['npm', 'test']), [])
  assert.deepEqual(con(['npx', 'x']), [])
  assert.deepEqual(con(['pnpm', 'test']), [])
})

test('pnpm arranca en las comprobaciones', { skip: spawnSync('pnpm --version', { shell: true }).status !== 0 }, () => {
  const r = comprobar(tmpdir(), [{ cmd: ['pnpm', '--version'] }])
  assert.ok(r.ok, r.salida)
})

test('la guardia no deja pasar código por las opciones de node', () => {
  const regla = { raiz: tmpdir(), protegidos: [] }
  for (const command of ['node --test --import=data:text/javascript,x t.mjs', 'node -e "1"', 'NODE_OPTIONS=--require=x node --test'])
    assert.ok(decidir(regla, { tool_name: 'Bash', tool_input: { command } }), command)
  assert.equal(decidir(regla, { tool_name: 'Bash', tool_input: { command: 'node --test tests/a.test.ts' } }), null)
})

const hook = join(import.meta.dirname, '..', 'src', 'hooks', 'guardia-sesion.ts')
const usar = (cwd: string, tool_name: string, tool_input: object) =>
  spawnSync(process.execPath, [hook], { input: JSON.stringify({ cwd, tool_name, tool_input }), encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: cwd } }).status

test('la sesión interactiva tiene guardia solo mientras hay un goal vigilado', () => {
  const raiz = proyecto(goal('G', tarea('A', { protege: ['prueba.txt'] })))
  writeFileSync(join(raiz, 'prueba.txt'), 'x')
  const editar = () => usar(raiz, 'Write', { file_path: join(raiz, 'prueba.txt') })
  assert.equal(editar(), 0)
  vigilar(raiz)
  assert.equal(editar(), 2)
  assert.equal(usar(raiz, 'Bash', { command: 'echo {} > .hlry/estado.json' }), 2)
  assert.equal(usar(raiz, 'Bash', { command: 'git commit -m x' }), 0)
  assert.equal(usar(raiz, 'Write', { file_path: join(raiz, 'libre.txt') }), 0)
})
