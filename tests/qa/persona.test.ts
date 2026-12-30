// Generado una vez a partir de docs/qa/escenarios.md; se mantiene a mano.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { aprobar, cli, confirmados, empezar, escribirPlan, existe, hacer, hacerGit, intenta, leer, panel, parar, plan, proyecto, situacion } from './robot.ts'

test("E001 Aprueba, lanza, el trabajo se hace y la sesión para: el goal queda cerrado y se lanza el siguiente", () => {
  const p = proyecto()
  assert.equal(aprobar(p).codigo, 0)
  assert.equal(empezar(p).codigo, 0)
  hacer(p, 'G1T')
  parar(p)
  assert.equal(situacion(p, 'G1'), 'cerrado')
  assert.match(leer(p, '.hlry/goals/G2/prompt.md'), /tarea G2/)
})

test("E002 Recorrido completo de dos goals hasta el final: los dos cerrados y la sesión queda libre", () => {
  const p = proyecto()
  aprobar(p); empezar(p)
  hacer(p, 'G1T'); parar(p)
  hacer(p, 'G2T'); parar(p)
  assert.equal(situacion(p, 'G2'), 'cerrado')
  assert.equal(parar(p).json.decision, undefined)
  assert.equal(intenta(p, 'Edit', { file_path: join(p, 'LEEME.md') }).negado, false)
})

test("E003 Errata en una orden: error claro y nada cambia", () => {
  const p = proyecto()
  const r = cli(p, 'aprovar')
  assert.notEqual(r.codigo, 0)
  assert.equal(empezar(p).codigo, 1)
})

test("E004 Lanza antes de aprobar: se le pide aprobar y no se arma nada", () => {
  const p = proyecto()
  const r = empezar(p)
  assert.equal(r.codigo, 1)
  assert.match(r.error, /aprob/)
  assert.equal(existe(p, '.hlry/goals/G1/prompt.md'), false)
})

test("E005 Cierra la sesión a medias y vuelve a abrir otra: al lanzar de nuevo sigue por el mismo goal", () => {
  const p = proyecto()
  aprobar(p); empezar(p); parar(p, 'ayer')
  assert.match(empezar(p).salida, /"goal":"G1"/)
  hacer(p, 'G1T'); parar(p, 'hoy')
  assert.equal(situacion(p, 'G1'), 'cerrado')
})

test("E006 Vuelve otro día tras cerrar un goal: lo cerrado sigue cerrado y toca el siguiente", () => {
  const p = proyecto()
  aprobar(p); empezar(p); hacer(p, 'G1T'); parar(p)
  assert.match(empezar(p).salida, /"goal":"G2"/)
  assert.equal(situacion(p, 'G1'), 'cerrado')
})

test("E007 Cambia el plan a media ejecución: se detiene y pide aprobar otra vez", () => {
  const p = proyecto()
  aprobar(p); empezar(p)
  escribirPlan(p, plan({ objetivo: 'otro' }))
  hacer(p, 'G1T')
  assert.match(parar(p).json.systemMessage, /aprobado|protegidos/)
  assert.equal(situacion(p, 'G1'), 'pendiente')
  assert.equal(empezar(p).codigo, 1)
})

test("E008 Dos sesiones en la misma carpeta: la segunda no toca el goal de la primera", () => {
  const p = proyecto()
  aprobar(p); empezar(p); parar(p, 'una')
  hacer(p, 'G1T')
  assert.equal(parar(p, 'otra').json.decision, undefined)
  assert.equal(situacion(p, 'G1'), 'pendiente')
  parar(p, 'una')
  assert.equal(situacion(p, 'G1'), 'cerrado')
})

test("E009 Para el trabajo y lo retoma: mientras está parado no se comprueba; al lanzar sigue", () => {
  const p = proyecto()
  aprobar(p); empezar(p)
  writeFileSync(join(p, '.hlry/STOP'), '')
  hacer(p, 'G1T'); parar(p)
  assert.equal(situacion(p, 'G1'), 'pendiente')
  assert.equal(empezar(p).codigo, 0)
  parar(p)
  assert.equal(situacion(p, 'G1'), 'cerrado')
})

test("E010 Proyecto en una ruta con espacios y acentos: funciona igual", () => {
  const p = proyecto({ nombre: 'mi proyección año' })
  assert.equal(aprobar(p).codigo, 0)
  empezar(p); hacer(p, 'G1T'); parar(p)
  assert.equal(situacion(p, 'G1'), 'cerrado')
})

test("E011 Carpeta sin git: cierra goals sin tocar git", () => {
  const p = proyecto({ git: false })
  cli(p, 'git', 'commit')
  aprobar(p); empezar(p); hacer(p, 'G1T'); parar(p)
  assert.equal(situacion(p, 'G1'), 'cerrado')
  assert.equal(existe(p, '.git'), false)
})

test("E012 Pide subir en una rama sin remoto: confirma en local y no falla", () => {
  const p = proyecto()
  cli(p, 'git', 'subir')
  aprobar(p); empezar(p); hacer(p, 'G1T'); parar(p)
  assert.equal(situacion(p, 'G1'), 'cerrado')
  assert.ok(confirmados(p).includes('hecho-G1T'))
})

test("E013 Tenía un archivo sin confirmar antes de lanzar: ese archivo no entra en el commit del goal", () => {
  const p = proyecto()
  writeFileSync(join(p, 'borrador-mio.txt'), 'mío')
  cli(p, 'git', 'commit')
  aprobar(p); empezar(p); hacer(p, 'G1T'); parar(p)
  assert.ok(confirmados(p).includes('hecho-G1T'))
  assert.ok(!confirmados(p).includes('borrador-mio.txt'))
})

test("E014 Elige aprobar de uno en uno: el segundo goal no arranca hasta que aprueba", () => {
  const p = proyecto()
  cli(p, 'config', 'aprobar', 'uno')
  aprobar(p); empezar(p); hacer(p, 'G1T'); parar(p)
  assert.equal(empezar(p).codigo, 1)
  aprobar(p)
  assert.match(empezar(p).salida, /"goal":"G2"/)
})

test("E015 Elige una sesión nueva por goal: hlry se detiene y dice qué escribir", () => {
  const p = proyecto()
  cli(p, 'config', 'sesiones', 'nueva')
  aprobar(p); empezar(p); hacer(p, 'G1T')
  const r = parar(p)
  assert.equal(r.json.decision, undefined)
  assert.match(r.json.systemMessage, /sesión nueva/)
  assert.match(empezar(p).salida, /"goal":"G2"/)
})

test("E016 Elige parar al terminar cada goal: no encadena", () => {
  const p = proyecto()
  cli(p, 'config', 'encadenar', 'parar')
  aprobar(p); empezar(p); hacer(p, 'G1T')
  assert.equal(parar(p).json.decision, undefined)
  assert.equal(situacion(p, 'G2'), 'pendiente')
})

test("E017 Elige trabajar en rama nueva: la rama principal no se toca", () => {
  const p = proyecto()
  cli(p, 'config', 'rama', 'nueva'); cli(p, 'git', 'commit')
  const antes = hacerGit(p, 'rev-parse', 'principal')
  aprobar(p); empezar(p); hacer(p, 'G1T'); parar(p)
  assert.match(hacerGit(p, 'branch', '--show-current'), /^hlry\//)
  assert.equal(hacerGit(p, 'rev-parse', 'principal'), antes)
})

test("E018 Escribe un valor que no existe en config: error con las opciones y el ajuste no cambia", () => {
  const p = proyecto()
  const r = cli(p, 'config', 'encadenar', 'nunca')
  assert.equal(r.codigo, 1)
  assert.match(r.error, /seguido o preguntar o parar/)
  assert.match(cli(p, 'config', '--una-vez').salida, /● seguido/)
})

test("E019 Aprueba un plan cuyas comprobaciones ya pasan: se le avisa y no queda aprobado", () => {
  const p = proyecto()
  hacer(p, 'G1T')
  const r = aprobar(p)
  assert.equal(r.codigo, 1)
  assert.match(r.error, /ya pasan/)
  assert.equal(empezar(p).codigo, 1)
})

test("E020 Pone un plan en la cola y sigue: al terminar el actual empieza el de la cola", () => {
  const p = proyecto({ contenido: plan({}, ['G1']) })
  writeFileSync(join(p, 'otro.json'), JSON.stringify(plan({ objetivo: 'segundo' }, ['G9'])))
  const visto = panel('cola', p, 'mirar', 'otro.json')
  panel('cola', p, 'anadir', 'otro.json', /huella:(\w+)/.exec(visto.salida)![1]!)
  aprobar(p); empezar(p); hacer(p, 'G1T'); parar(p)
  assert.equal(empezar(p).codigo, 0)
  assert.match(leer(p, '.hlry/plan.json'), /segundo/)
})
