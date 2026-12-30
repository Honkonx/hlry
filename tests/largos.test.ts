// Un goal de muchas tareas y muchas horas no puede morir por parar a medias.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { aprobar, rutas } from '../src/core/estado.ts'
import { alParar, vigilar } from '../src/core/vigilar.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-home-'))
const cli = join(import.meta.dirname, '..', 'src', 'cli', 'hlry.ts')

const tarea = (id: string) => ({
  id,
  titulo: id,
  instruccion: `crear ${id}.txt con ok`,
  comprobacion: [{ cmd: [process.execPath, '-e', `process.exit(require('fs').readFileSync('${id}.txt','utf8')==='ok'?0:1)`] }],
})
function proyecto(ids: string[], limites: object = {}) {
  const raiz = mkdtempSync(join(tmpdir(), 'hlry-l-'))
  mkdirSync(rutas(raiz).dir)
  writeFileSync(rutas(raiz).plan, JSON.stringify({ objetivo: 'x', limites, goals: [{ id: 'G', titulo: 'g', tareas: ids.map(tarea) }] }))
  aprobar(raiz)
  return raiz
}
const estado = (raiz: string) => JSON.parse(readFileSync(rutas(raiz).estado, 'utf8'))
const hacer = (raiz: string, id: string) => writeFileSync(join(raiz, `${id}.txt`), 'ok')

test('avanzar reinicia los intentos y marca cada tarea', () => {
  const ids = ['A', 'B', 'C', 'D', 'E']
  const raiz = proyecto(ids, { intentos: 2 })
  vigilar(raiz)
  for (const id of ids.slice(0, 4)) {
    hacer(raiz, id)
    assert.ok(alParar(raiz), `debe seguir tras ${id}`)
    assert.equal(estado(raiz).tareas[id].situacion, 'hecha')
  }
  hacer(raiz, 'E')
  assert.equal(alParar(raiz), null)
  assert.equal(estado(raiz).goals.G.situacion, 'cerrado')
})

test('sin avance se bloquea y conserva lo ya hecho', () => {
  const raiz = proyecto(['A', 'B'], { intentos: 2 })
  vigilar(raiz)
  hacer(raiz, 'A')
  assert.ok(alParar(raiz))
  assert.ok(alParar(raiz))
  // Al agotar los intentos hay una segunda vuelta, y solo una.
  assert.match(alParar(raiz)!, /segunda vuelta/i)
  assert.ok(alParar(raiz))
  assert.equal(alParar(raiz), null)
  assert.equal(estado(raiz).tareas.A.situacion, 'hecha')
  assert.equal(estado(raiz).tareas.B.situacion, 'bloqueada')
})

test('un goal de 70 tareas se entrega por referencia al archivo', () => {
  const raiz = proyecto(Array.from({ length: 70 }, (_, i) => `T${i}`))
  const texto = vigilar(raiz)!
  assert.ok(texto.length < 8000, `${texto.length} caracteres`)
  assert.match(texto, /\.hlry\/goals\/G\/prompt\.md/)
  const completo = readFileSync(join(raiz, '.hlry/goals/G/prompt.md'), 'utf8')
  assert.match(completo, /T69/)
  assert.match(completo, /subagentes/)
})

test('"hlry goal" da el comando /goal del siguiente, sin tope de turnos', () => {
  const raiz = proyecto(Array.from({ length: 30 }, (_, i) => `T${i}`))
  const salida = execFileSync(process.execPath, [cli, 'goal', raiz], { encoding: 'utf8' })
  assert.match(salida, /^\/goal /m)
  assert.doesNotMatch(salida, /turnos/)
})
