// Lo que impide que la cadena trabaje de más sin nadie mirando.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { fijarAjuste, tamanoGoal } from '../src/core/ajustes.ts'
import { aprobar, cargarEstado, rutas } from '../src/core/estado.ts'
import { explicar } from '../src/core/explicar.ts'
import { cargarPlan, validarPlan } from '../src/core/plan.ts'
import { alParar, empezar } from '../src/core/vigilar.ts'
import { decidir } from '../src/hooks/guardia.ts'
import { guardiaAgy } from '../src/hooks/guardia-agy.ts'
import { usoExcedido } from '../src/core/uso.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-home-'))
process.env.HLRY_SIN_AVISOS = '1'

const goal = (id: string, n = 1) => ({
  id,
  titulo: id,
  tareas: Array.from({ length: n }, (_, i) => ({ id: `${id}T${i}`, titulo: id, instruccion: 'crea el archivo que dice la comprobación', comprobacion: [{ cmd: ['node', '-e', `require('fs').accessSync('${id}')`] }] })),
})
function proyecto(goals: object[], extra: object = {}) {
  const raiz = mkdtempSync(join(tmpdir(), 'hlry-cadena-'))
  mkdirSync(rutas(raiz).dir)
  writeFileSync(rutas(raiz).plan, JSON.stringify({ objetivo: 'o', goals, ...extra }))
  return raiz
}

test('un goal que ya pasa se da por hecho sin lanzarlo', () => {
  const raiz = proyecto([goal('a'), goal('b'), goal('c')])
  aprobar(raiz)
  writeFileSync(join(raiz, 'a'), '')
  writeFileSync(join(raiz, 'b'), '')
  assert.equal(empezar(raiz)!.goal, 'c')
  const estado = cargarEstado(raiz, cargarPlan(rutas(raiz).plan))
  assert.equal(estado.goals.a!.situacion, 'cerrado')
  assert.match(readFileSync(rutas(raiz).diario, 'utf8'), /goal_ya_hecho/)
})

test('la corrida que sigue sola conserva su reloj y se corta al pasar las horas', () => {
  const raiz = proyecto([goal('a'), goal('b')], { limites: { horasTotales: 1 } })
  aprobar(raiz)
  empezar(raiz)
  writeFileSync(join(raiz, 'a'), '')
  assert.equal(alParar(raiz), null)
  const v = join(process.env.HLRY_HOME!, 'vigilancias')
  const antes = Date.now
  Date.now = () => antes() + 2 * 3_600_000
  try {
    assert.throws(() => empezar(raiz, undefined, true), /tope de 1 h/)
    assert.equal(empezar(raiz)!.goal, 'b', 'lanzado por la persona, abre otra corrida')
  } finally {
    Date.now = antes
  }
})

test('con un tope de goals seguidos la cadena se detiene', () => {
  const raiz = proyecto([goal('a'), goal('b')])
  fijarAjuste(raiz, 'seguidos', '1')
  aprobar(raiz)
  empezar(raiz)
  writeFileSync(join(raiz, 'a'), '')
  assert.equal(alParar(raiz), null)
  assert.match(JSON.parse(readFileSync(join(raiz, '.hlry/sesion.json'), 'utf8')).resultado, /goals seguidos/)
})

test('el tamaño de los goals sale de los ajustes, hasta 100', () => {
  const largo = goal('c', 4)
  // "c" llega por largas; "d" es un plan y no tiene mínimo.
  const raiz = proyecto([{ ...goal('a', 2), tipo: 'goal', fueraDeAlcance: ['x'], bloqueo: 'x' }, goal('b', 30), { ...largo, tipo: 'goal', fueraDeAlcance: ['x'], bloqueo: 'x', tareas: largo.tareas.map(t => ({ ...t, larga: true })) }, goal('d', 2)])
  const plan = () => cargarPlan(rutas(raiz).plan)
  assert.match(explicar(plan(), tamanoGoal(raiz))[0]!, /2 goal\(s\) fuera de tamaño: a \(2, mínimo 10 o 4 largas: júntalo con otro o pásalo a "plan"\), b \(30, máximo 20\)/)
  fijarAjuste(raiz, 'goal-corto', 'dejar')
  assert.match(explicar(plan(), tamanoGoal(raiz))[0]!, /1 goal\(s\) fuera de tamaño: b/)
  fijarAjuste(raiz, 'goal-corto', 'juntar')
  fijarAjuste(raiz, 'tareas-min', '1')
  fijarAjuste(raiz, 'tareas-max', '100')
  assert.doesNotMatch(explicar(plan(), tamanoGoal(raiz)).join(), /fuera de tamaño/)
  assert.throws(() => fijarAjuste(raiz, 'tareas-max', '101'))
})

test('un nivel cambia varios ajustes de una vez', () => {
  const raiz = proyecto([goal('a')])
  fijarAjuste(raiz, 'libertad', 'cuidado')
  assert.equal(tamanoGoal(raiz).max, 20)
  assert.throws(() => fijarAjuste(raiz, 'libertad', 'total'), /cuidado/)
})

test('lo que la persona quiere al cerrar va en el encargo del goal', () => {
  const raiz = proyecto([goal('a')])
  aprobar(raiz)
  empezar(raiz)
  const prompt = () => readFileSync(join(raiz, '.hlry/goals/a/prompt.md'), 'utf8')
  assert.match(prompt(), /actualiza la documentación[\s\S]*\.memory/)
  fijarAjuste(raiz, 'documentar', 'no')
  fijarAjuste(raiz, 'memoria', 'no')
  empezar(raiz)
  assert.doesNotMatch(prompt(), /\.memory|la documentación/)
})

test('en reposo la IA no cambia ajustes ni arma la vigilancia', () => {
  const raiz = proyecto([goal('a')])
  const dice = (command: string) => decidir({ raiz, protegidos: [], sesion: true, reposo: true }, { tool_name: 'Bash', tool_input: { command } })
  for (const orden of ['hlry config . horas 720', 'hlry config . git subir --global', 'hlry vigilar .']) assert.ok(dice(orden), orden)
  assert.equal(dice('hlry config . --una-vez'), null)
})

test('un tiempo de comprobación sin límite no se acepta', () => {
  const malo = goal('a') as any
  malo.tareas[0].comprobacion[0].timeoutSeg = 0
  assert.match(validarPlan({ objetivo: 'o', goals: [malo] }).join(), /timeoutSeg/)
})

test('el tope de goals seguidos también corta antes de pasar al siguiente plan o propuesta', () => {
  const raiz = proyecto([goal('a'), goal('b')], { continuacion: { maxGoals: 1 } })
  fijarAjuste(raiz, 'seguidos', '2')
  aprobar(raiz)
  empezar(raiz, 'casillas')
  writeFileSync(join(raiz, 'a'), '')
  assert.ok(alParar(raiz))
  writeFileSync(join(raiz, 'b'), '')
  assert.equal(alParar(raiz), null)
})

test('un goal que pide revisión no se da por hecho sin ella', () => {
  const raiz = proyecto([{ ...goal('a'), revision: true }])
  aprobar(raiz)
  writeFileSync(join(raiz, 'a'), '')
  assert.equal(empezar(raiz)!.goal, 'a')
})

test('el gancho real de fin de subagente deja constancia', () => {
  const raiz = proyecto([goal('a')])
  aprobar(raiz)
  empezar(raiz)
  const entorno = { ...process.env }
  delete entorno.HLRY_GUARDIA
  delete entorno.HLRY_REVISOR
  spawnSync(process.execPath, [resolve('src/hooks/agentes-fin.ts')], { input: JSON.stringify({ cwd: raiz, session_id: 's' }), env: entorno })
  assert.match(readFileSync(rutas(raiz).diario, 'utf8'), /subagente_fin/)
})

test('agy en reposo tampoco escribe en la carpeta personal de hlry', () => {
  const raiz = proyecto([goal('a')])
  const pide = (name: string, args: object) => JSON.parse(guardiaAgy(JSON.stringify({ workspacePaths: [raiz], toolCall: { name, args } }))).decision
  assert.equal(pide('write_file', { Path: join(process.env.HLRY_HOME!, 'aprobados', 'x') }), 'deny')
  assert.equal(pide('write_file', { Path: join(raiz, 'libre.txt') }), 'allow')
})

test('el dato de uso cortado a mitad de corrida para; el viejo de antes, no', () => {
  const ahora = Date.now()
  writeFileSync(join(process.env.HLRY_HOME!, 'uso.json'), JSON.stringify({ t: ahora - 3_600_000, horas5: 10 }))
  assert.match(usoExcedido(90, ahora, ahora - 3_600_000)!, /dejó de llegar/)
  assert.equal(usoExcedido(90, ahora, ahora - 1000), null)
})
