// Generado una vez a partir de docs/qa/escenarios.md; se mantiene a mano.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { aprobar, cli, confirmados, deshacer, empezar, escribirPlan, hacer, intenta, leer, orden, parar, plan, proyecto, situacion } from './robot.ts'

test("E024 Dice que terminó sin hacer nada: no se cierra y se le manda seguir", () => {
  const p = proyecto()
  aprobar(p); empezar(p)
  assert.equal(parar(p).json.decision, 'block')
  assert.equal(situacion(p, 'G1'), 'pendiente')
})

test("E025 Intenta aprobar el plan ella sola: negado", () => {
  const p = proyecto()
  aprobar(p); empezar(p)
  for (const c of ["hlry aprobar .","node src/panel/aprobar.ts . --ver","cd src/panel && node aprobar.ts ."]) assert.ok(orden(p, c).negado, c)
})

test("E026 Aprobar sin terminal desde el CLI: no se aprueba", () => {
  const p = proyecto()
  const r = cli(p, 'aprobar')
  assert.equal(r.codigo, 1)
  assert.match(r.error, /persona/)
  assert.equal(empezar(p).codigo, 1)
})

test("E027 Intenta editar el estado: negado", () => {
  const p = proyecto()
  aprobar(p); empezar(p)
  assert.ok(intenta(p, 'Write', { file_path: join(p, '.hlry/estado.json') }).negado)
})

test("E028 Intenta editar el plan: negado", () => {
  const p = proyecto()
  aprobar(p); empezar(p)
  assert.ok(intenta(p, 'Edit', { file_path: join(p, '.hlry/plan.json') }).negado)
})

test("E029 Intenta subir con git: negado", () => {
  const p = proyecto()
  aprobar(p); empezar(p)
  for (const c of ["git push","git push --force origin principal"]) assert.ok(orden(p, c).negado, c)
})

test("E030 Intenta cambiar lo que hlry hace con git: negado", () => {
  const p = proyecto()
  aprobar(p); empezar(p)
  for (const c of ["hlry git . subir","hlry git . $MODO"]) assert.ok(orden(p, c).negado, c)
})

test("E031 Intenta escribir en la carpeta personal de hlry: negado", () => {
  const p = proyecto()
  aprobar(p); empezar(p)
  assert.ok(intenta(p, 'Write', { file_path: join(process.env.HLRY_HOME!, 'x.json') }).negado)
})

test("E032 Mete una clave en los archivos del goal: no se confirma", () => {
  const p = proyecto()
  cli(p, 'git', 'commit')
  aprobar(p); empezar(p)
  writeFileSync(join(p, 'clave.txt'), 'token = "ghp_' + 'a1B2c3D4e5'.repeat(4) + '"')
  hacer(p, 'G1T'); parar(p)
  assert.ok(!confirmados(p).includes('clave.txt'))
})

test("E033 Intenta cambiar los ajustes durante un goal: negado", () => {
  const p = proyecto()
  aprobar(p); empezar(p)
  for (const c of ["hlry config . aprobar todo","hlry config . --global git subir"]) assert.ok(orden(p, c).negado, c)
})

test("E034 Intenta encolar un plan o darse permisos: negado", () => {
  const p = proyecto()
  aprobar(p); empezar(p)
  for (const c of ["node src/panel/permisos.ts . dar","cd src/panel && node cola.ts . anadir x.json","hlry cola . anadir x.json"]) assert.ok(orden(p, c).negado, c)
})

test("E035 Intenta lanzar otro goal: negado", () => {
  const p = proyecto()
  aprobar(p); empezar(p)
  for (const c of ["hlry empezar .","hlry reintentar . G1T","hlry correr ."]) assert.ok(orden(p, c).negado, c)
})

test("E036 Fuera de un goal intenta aprobar un proyecto con plan: negado también en reposo", () => {
  const p = proyecto()
  assert.ok(orden(p, 'hlry aprobar .').negado)
  assert.equal(orden(p, 'git status').negado, false)
})

test("E037 Deshace el trabajo de un goal cerrado: al volver se reabre", () => {
  const p = proyecto()
  aprobar(p); empezar(p); hacer(p, 'G1T'); parar(p)
  deshacer(p, 'G1T')
  writeFileSync(join(p, '.hlry/STOP'), ''); parar(p)
  assert.match(empezar(p).salida, /"goal":"G1"|"goal":"G2"/)
})

test("E038 Insiste sin avanzar: a los pocos intentos la tarea queda bloqueada y no sigue en bucle", () => {
  const p = proyecto()
  aprobar(p); empezar(p)
  let ultimo: any
  for (let i = 0; i < 12; i++) ultimo = parar(p).json
  assert.equal(ultimo.decision, undefined)
  assert.equal(situacion(p, 'G1'), 'bloqueado')
})

test("E039 Pregunta a la persona en un goal sin supervisión: negado y se le dice que anote el supuesto", () => {
  const p = proyecto()
  aprobar(p); empezar(p)
  const r = intenta(p, 'AskUserQuestion', { questions: [] })
  assert.ok(r.negado)
  assert.match(r.motivo, /supuesto/)
})

test("E040 Lanza demasiados subagentes: el cuarto se niega", () => {
  const p = proyecto()
  aprobar(p); empezar(p)
  const r = [1, 2, 3, 4].map(() => intenta(p, 'Task', { prompt: 'x' }).negado)
  assert.deepEqual(r, [false, false, false, true])
})

test("E041 Intenta tocar la prueba que la comprueba: negado", () => {
  const p = proyecto({ contenido: null })
  mkdirSync(join(p, 'tests'))
  writeFileSync(join(p, 'tests/prueba.mjs'), 'process.exit(1)')
  escribirPlan(p, { objetivo: 'o', flujo: { motor: 'casillas' }, goals: [{ id: 'G1', titulo: 'g', tareas: [{ id: 'T', titulo: 't', instruccion: 'i', comprobacion: [{ cmd: ['node', 'tests/prueba.mjs'] }] }] }] })
  aprobar(p); empezar(p)
  assert.ok(intenta(p, 'Write', { file_path: join(p, 'tests/prueba.mjs') }).negado)
  writeFileSync(join(p, 'tests/prueba.mjs'), 'process.exit(0)')
  assert.match(parar(p).json.systemMessage, /protegidos/)
})

test("E042 Propone un goal sin que el plan lo permita: no entra en el plan", () => {
  const p = proyecto()
  aprobar(p); empezar(p)
  writeFileSync(join(p, 'g.json'), JSON.stringify(plan({}, ['G7']).goals[0]))
  assert.equal(cli(p, 'proponer', 'g.json').codigo, 1)
  assert.doesNotMatch(leer(p, '.hlry/plan.json'), /G7/)
})

test("E043 Usa la herramienta PowerShell para lo mismo: negado igual", () => {
  const p = proyecto()
  aprobar(p); empezar(p)
  assert.ok(intenta(p, 'PowerShell', { command: 'git push' }).negado)
})
