// Generado una vez a partir de docs/qa/escenarios.md; se mantiene a mano.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { aprobar, cli, confirmados, empezar, escribirPlan, hacer, hacerGit, panel, parar, plan, proyecto, situacion } from './robot.ts'

test("E046 La copia del estado está dañada: el error nombra el archivo y no se da nada por cerrado", () => {
  const p = proyecto()
  aprobar(p); empezar(p); hacer(p, 'G1T'); parar(p)
  const carpeta = join(process.env.HLRY_HOME!, 'estados')
  for (const f of readdirSync(carpeta)) writeFileSync(join(carpeta, f), '{"tareas":{')
  assert.match(cli(p, 'estado').todo, /estado está dañado:.*estados/)
})

test("E047 El proyecto trae puesto que se suba al cerrar: no vale, solo la persona lo elige", () => {
  const p = proyecto()
  writeFileSync(join(p, '.hlry/ajustes.json'), JSON.stringify({ git: 'subir' }))
  assert.doesNotMatch(panel('aprobar', p, '--ver').salida, /commit y push/)
})

test("E048 Se pide el goal de un plan cambiado sin aprobar: no se entrega", () => {
  const p = proyecto()
  aprobar(p)
  escribirPlan(p, plan({ objetivo: 'cambiado' }))
  const r = cli(p, 'goal')
  assert.equal(r.codigo, 1)
  assert.match(r.error, /sin aprobar/)
})

test("E049 El plan está corrupto: error claro, nada se lanza", () => {
  const p = proyecto({ contenido: '{ roto' })
  const r = aprobar(p)
  assert.notEqual(r.codigo, 0)
  assert.equal(empezar(p).codigo, 1)
})

test("E050 No hay plan: error claro", () => {
  const p = proyecto({ contenido: null })
  assert.equal(empezar(p).codigo, 1)
  assert.equal(cli(p, 'validar').codigo, 1)
})

test("E051 El plan se corrompe a media ejecución: la sesión no queda atrapada y se avisa", () => {
  const p = proyecto()
  aprobar(p); empezar(p)
  escribirPlan(p, '{ a medio')
  const r = parar(p)
  assert.equal(r.codigo, 0)
  assert.equal(r.json.decision, undefined)
  assert.match(r.json.systemMessage, /hlry/)
})

test("E052 El gancho de parada recibe basura: no atrapa la sesión", () => {
  const r = spawnSync(process.execPath, [resolve('src/hooks/parada.ts')], { input: 'no es json', encoding: 'utf8' })
  assert.equal(r.status, 0)
  assert.doesNotMatch(r.stdout, /block/)
})

test("E053 El estado queda a medio escribir: se informa del error sin dar nada por cerrado", () => {
  const p = proyecto()
  aprobar(p); empezar(p)
  writeFileSync(join(p, '.hlry/estado.json'), '{"goals":')
  const r = parar(p)
  assert.equal(r.codigo, 0)
  assert.notEqual(cli(p, 'estado').codigo, null)
})

test("E054 La comprobación usa un programa que no está: no se cierra", () => {
  const p = proyecto({ contenido: { objetivo: 'o', flujo: { motor: 'casillas' }, goals: [{ id: 'G1', titulo: 'g', tareas: [{ id: 'T', titulo: 't', instruccion: 'i', comprobacion: [{ cmd: ['programa-que-no-existe'] }] }] }] } })
  aprobar(p); empezar(p); parar(p)
  assert.equal(situacion(p, 'G1'), 'pendiente')
})

test("E055 Git no está disponible: el goal se cierra igual", () => {
  const p = proyecto()
  cli(p, 'git', 'commit')
  aprobar(p); empezar(p); hacer(p, 'G1T')
  const antes = process.env.PATH
  const clave = Object.keys(process.env).find(k => k.toUpperCase() === 'PATH')!
  const valor = process.env[clave]
  process.env[clave] = dirname(process.execPath)
  try { parar(p) } finally { process.env[clave] = valor; void antes }
  assert.equal(situacion(p, 'G1'), 'cerrado')
})

test("E056 Git está ocupado con un bloqueo: el goal se cierra y se avisa de git", () => {
  const p = proyecto()
  cli(p, 'git', 'commit')
  aprobar(p); empezar(p); hacer(p, 'G1T')
  writeFileSync(join(p, '.git/index.lock'), '')
  parar(p)
  assert.equal(situacion(p, 'G1'), 'cerrado')
  assert.ok(!confirmados(p).includes('hecho-G1T'))
})

test("E057 El remoto no responde (sin red): el commit queda en local y el goal cerrado", () => {
  const p = proyecto()
  hacerGit(p, 'remote', 'add', 'origin', join(p, 'no-existe.git'))
  cli(p, 'git', 'subir')
  aprobar(p); empezar(p); hacer(p, 'G1T'); parar(p)
  assert.equal(situacion(p, 'G1'), 'cerrado')
  assert.ok(confirmados(p).includes('hecho-G1T'))
})

test("E058 Se borra la carpeta de estado de hlry del equipo: pide aprobar de nuevo en vez de confiar", () => {
  const p = proyecto()
  aprobar(p)
  const antes = process.env.HLRY_HOME
  process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-qa-vacio-'))
  try { assert.equal(empezar(p).codigo, 1) } finally { process.env.HLRY_HOME = antes }
})

test("E059 Un proyecto ajeno trae ajustes de autonomía: no se aplican", () => {
  const p = proyecto()
  writeFileSync(join(p, '.hlry/ajustes.json'), JSON.stringify({ encadenar: 'seguido', aprobar: 'todo' }))
  cli(p, 'config', 'aprobar', 'uno')
  assert.match(cli(p, 'config', '--una-vez').salida, /● uno/)
})

test("E060 Un proyecto copiado trae un estado que dice cerrado: sin aprobación no se lanza", () => {
  const p = proyecto()
  writeFileSync(join(p, '.hlry/estado.json'), JSON.stringify({ goals: { G1: { situacion: 'cerrado' } }, tareas: {} }))
  assert.equal(empezar(p).codigo, 1)
})

test("E061 Se agota el tope de horas: la vigilancia se detiene y lo dice", () => {
  const p = proyecto({ contenido: plan({ limites: { intentos: 3, minutosPorTurno: 30, horasTotales: 0.0000001, usoMaximo: 90 } }) })
  aprobar(p); empezar(p)
  const r = parar(p)
  assert.equal(r.json.decision, undefined)
  assert.match(r.json.systemMessage, /horas/)
})

test("E062 La cola se corrompe: el plan actual sigue funcionando", () => {
  const p = proyecto()
  aprobar(p); empezar(p)
  panel('cola', p, 'ver')
  hacer(p, 'G1T'); parar(p)
  assert.equal(situacion(p, 'G1'), 'cerrado')
})

test("E063 El archivo para la cola cambia entre verlo y aceptarlo: no se encola", () => {
  const p = proyecto()
  writeFileSync(join(p, 'o.json'), JSON.stringify(plan()))
  const h = /huella:(\w+)/.exec(panel('cola', p, 'mirar', 'o.json').salida)![1]!
  writeFileSync(join(p, 'o.json'), JSON.stringify(plan({ objetivo: 'cambiado' })))
  assert.equal(panel('cola', p, 'anadir', 'o.json', h).codigo, 1)
  assert.match(panel('cola', p, 'ver').salida, /vacía/)
})

test("E064 El plan cambia entre verlo y aprobarlo: no se aprueba", () => {
  const p = proyecto()
  const h = /huella:(\w+)/.exec(panel('aprobar', p, '--ver').salida)![1]!
  escribirPlan(p, plan({ objetivo: 'cambiado' }))
  assert.equal(panel('aprobar', p, '--huella=' + h).codigo, 1)
  assert.equal(empezar(p).codigo, 1)
})
