import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { entrar, salir } from '../src/core/agentes.ts'
import { avanzarCola, cola, encolar, quitar, subir } from '../src/core/cola.ts'
import { comprobar } from '../src/core/comprobar.ts'
import { detectarTipo, evaluarPedido, guia, interpretarEvaluacion, tipos } from '../src/core/definir.ts'
import { aprobar, cargarEstado, estaAprobado, guardarEstado, rutas } from '../src/core/estado.ts'
import { explicar } from '../src/core/explicar.ts'
import { importar } from '../src/core/importar.ts'
import { apuntarInstalacion, desinstalar } from '../src/core/mantener.ts'
import { mutar } from '../src/core/mutar.ts'
import { cargarPlan } from '../src/core/plan.ts'
import { revisarTexto } from '../src/core/texto.ts'
import { guardarUso, usoExcedido } from '../src/core/uso.ts'
import { alParar, vigilar } from '../src/core/vigilar.ts'
import { guardiaAgy } from '../src/hooks/guardia-agy.ts'
import { correr } from '../src/supervisor/supervisor.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-home-'))
process.env.HLRY_TRABAJO = mkdtempSync(join(tmpdir(), 'hlry-trabajo-'))
process.env.HLRY_SIN_AVISOS = '1'

const nueva = () => {
  const raiz = mkdtempSync(join(tmpdir(), 'hlry-n-'))
  mkdirSync(rutas(raiz).dir)
  return raiz
}
const existe = (f: string) => [{ cmd: ['hlry', 'texto', f, '--contiene', 'ok'] }]
const plan = (f: string, extra: object = {}, goalExtra: object = {}) => ({
  objetivo: f,
  goals: [{ id: 'G', titulo: 'g', ...goalExtra, tareas: [{ id: 'T', titulo: 't', instruccion: `escribe ${f}`, comprobacion: existe(f) }] }],
  ...extra,
})
const poner = (raiz: string, p: object) => (writeFileSync(rutas(raiz).plan, JSON.stringify(p)), aprobar(raiz))

test('reconoce el tipo de proyecto por la idea y por los archivos', () => {
  const raiz = nueva()
  assert.equal(detectarTipo(raiz, 'quiero escribir una novela con tres personajes'), 'libro')
  assert.equal(detectarTipo(raiz, 'un juego arcade con enemigos'), 'juego')
  assert.equal(detectarTipo(raiz, 'un script para renombrar'), 'software')
  assert.equal(detectarTipo(raiz, 'informe comparando fuentes'), 'investigacion')
  assert.match(guia('libro'), /hlry texto/)
  for (const [k, t] of Object.entries(tipos())) assert.ok(t.preguntas.length && t.capas.length, k)
})

test('la IA decide si pregunta; sin respuesta legible se pregunta lo del tipo', async () => {
  const con = (texto: string) => ({ nombre: 'x', ejecutar: async () => ({ ok: true, texto }) })
  const sabe = await evaluarPedido(nueva(), 'una novela', con('{"tipo":"libro","suficiente":true,"preguntas":[]}'))
  assert.equal(sabe.suficiente, true)
  const duda = await evaluarPedido(nueva(), 'una novela', con('claro:\n{"tipo":"libro","suficiente":false,"preguntas":[{"texto":"¿Género?","opciones":["fantasía"]}]}'))
  assert.deepEqual([duda.suficiente, duda.preguntas[0]!.texto], [false, '¿Género?'])
  assert.equal(interpretarEvaluacion('no sé', 'libro').suficiente, false)
})

test('comprueba textos: palabras, secciones y lo que debe o no debe estar', () => {
  const f = join(nueva(), 'cap.md')
  writeFileSync(f, '# Capítulo 1\n\nAna abre la puerta.\n')
  assert.deepEqual(revisarTexto(f, { minPalabras: 4, contiene: ['ana'], secciones: ['capítulo 1'], noContiene: ['TODO'] }), [])
  assert.equal(revisarTexto(f, { minPalabras: 50, contiene: ['Luis'], secciones: ['Capítulo 2'] }).length, 3)
  const raiz = nueva()
  writeFileSync(join(raiz, 'un libro.md'), 'ok señal')
  assert.ok(comprobar(raiz, [{ cmd: ['hlry', 'texto', 'un libro.md', '--contiene', 'señal'] }]).ok)
})

test('avisa de comprobaciones que no prueban nada', () => {
  const t = (cmd: string[]) => ({ objetivo: 'x', limites: {} as never, goals: [{ id: 'G', titulo: 'g', tareas: [{ id: 'T', titulo: 't', instruccion: 'corta', comprobacion: [{ cmd }] }] }] })
  assert.match(explicar(t(['node', '-v'])).join(), /no puede fallar/)
  assert.match(explicar(t(['node', '--test', 'x*'])).join(), /proteger/)
})

test('importa un plan con casillas como borrador', () => {
  const raiz = nueva()
  writeFileSync(join(raiz, 'p.md'), '# Plan: Tienda\n\n## F1 — Base `[ ]`\n| Meta | Entregable | Criterio verificable | Hecho |\n|---|---|---|---|\n| F1.1 | Alta | `node --test tests/a.test.js` pasa | [ ] |\n| F1.2 | Ya está | x | [x] |\n\n## F2 — Extra\n- [ ] Escribir la guía\n')
  const r = importar(raiz, join(raiz, 'p.md'))
  assert.deepEqual([r.goals, r.tareas, r.sinComprobacion], [2, 2, ['T2.1']])
  const borrador = JSON.parse(readFileSync(join(raiz, 'hlry-borrador/plan.json'), 'utf8'))
  assert.deepEqual(borrador.goals[0].tareas[0].comprobacion, [{ cmd: ['node', '--test', 'tests/a.test.js'] }])
})

test('la cola pone el plan siguiente solo cuando termina el actual, y aprobado', () => {
  const raiz = nueva()
  poner(raiz, plan('a.txt'))
  encolar(raiz, JSON.stringify(plan('c.txt')))
  encolar(raiz, JSON.stringify(plan('b.txt')))
  subir(raiz, 2)
  assert.deepEqual(cola(raiz).map(p => p.objetivo), ['b.txt', 'c.txt'])
  quitar(raiz, 2)
  assert.equal(avanzarCola(raiz), false)
  vigilar(raiz)
  writeFileSync(join(raiz, 'a.txt'), 'ok')
  assert.match(alParar(raiz)!, /siguiente de la cola[\s\S]*b\.txt/)
  assert.ok(estaAprobado(raiz))
  writeFileSync(join(raiz, 'b.txt'), 'ok')
  assert.equal(alParar(raiz), null)
  assert.equal(cola(raiz).length, 0)
})

test('correr sigue con la cola', async () => {
  const raiz = nueva()
  poner(raiz, plan('a.txt'))
  encolar(raiz, JSON.stringify(plan('b.txt')))
  const ia = { nombre: 'x', ejecutar: async (p: { prompt: string }) => (writeFileSync(join(raiz, p.prompt.match(/escribe (\S+\.txt)/)![1]!), 'ok'), { ok: true, texto: '' }) }
  assert.equal(await correr({ raiz, adaptador: ia }), 'completado')
  assert.ok(existsSync(join(raiz, 'b.txt')))
})

test('correr aislado no toca la carpeta de la persona', async () => {
  const raiz = nueva()
  const git = (...a: string[]) => execFileSync('git', a, { cwd: raiz, encoding: 'utf8' })
  writeFileSync(join(raiz, 'base.md'), 'x')
  git('init', '-q'); git('config', 'user.name', 'p'); git('config', 'user.email', 'p@local'); git('add', 'base.md'); git('commit', '-qm', 'base')
  writeFileSync(join(raiz, 'a-medias.md'), 'trabajo sin guardar')
  poner(raiz, plan('a.txt', { git: { rama: 'hlry/x', aislar: true } }))
  let donde = ''
  const ia = { nombre: 'x', ejecutar: async (p: { raiz: string }) => ((donde = p.raiz), writeFileSync(join(p.raiz, 'a.txt'), 'ok'), { ok: true, texto: '' }) }
  assert.equal(await correr({ raiz, adaptador: ia }), 'completado')
  assert.notEqual(donde, raiz)
  assert.ok(!existsSync(join(raiz, 'a.txt')))
  assert.match(git('show', '--stat', 'hlry/x'), /a\.txt/)
  assert.equal(cargarEstado(raiz, cargarPlan(rutas(raiz).plan)).tareas.T!.situacion, 'hecha')
})

test('el revisor propio puede rechazar el cierre y a la tercera bloquea', () => {
  const raiz = nueva()
  poner(raiz, plan('a.txt', {}, { revision: true }))
  vigilar(raiz)
  writeFileSync(join(raiz, 'a.txt'), 'ok')
  const no = () => ({ aprueba: false, texto: 'falta el final' })
  const parar = () => alParar(raiz, Date.now(), undefined, undefined, no)
  assert.match(parar()!, /falta el final/)
  assert.match(parar()!, /falta el final/)
  assert.equal(parar(), null)
  assert.equal(cargarEstado(raiz, cargarPlan(rutas(raiz).plan)).goals.G!.situacion, 'bloqueado')
})

test('se para antes de agotar el límite de uso', () => {
  guardarUso({ five_hour: { used_percentage: 95 } }, 1000)
  assert.match(usoExcedido(90, 2000)!, /5 horas/)
  assert.equal(usoExcedido(99, 2000), null)
  assert.equal(usoExcedido(90, 1000 + 31 * 60_000), null)
})

test('no deja más de tres subagentes a la vez', () => {
  for (let i = 0; i < 3; i++) assert.equal(entrar('s'), null)
  assert.match(entrar('s')!, /3 subagentes/)
  salir('s')
  assert.equal(entrar('s'), null)
})

test('la guardia de agy niega tocar lo protegido solo con un goal en marcha', () => {
  const raiz = nueva()
  poner(raiz, plan('a.txt'))
  const pedir = (name: string, args: object) => JSON.parse(guardiaAgy(JSON.stringify({ workspacePaths: [raiz], toolCall: { name, args } }))).decision
  assert.equal(pedir('write_file', { Path: join(raiz, '.hlry/estado.json') }), 'allow')
  vigilar(raiz)
  assert.equal(pedir('write_file', { Path: join(raiz, '.hlry/estado.json') }), 'deny')
  assert.equal(pedir('edit_file', { Path: join(raiz, '.agents/hooks.json') }), 'deny')
  assert.equal(pedir('run_command', { CommandLine: 'git push origin main' }), 'deny')
  assert.equal(pedir('write_file', { Path: join(raiz, 'a.txt') }), 'allow')
})

test('mutar distingue una prueba que protege de una que no', () => {
  const raiz = nueva()
  writeFileSync(join(raiz, 'f.mjs'), 'export const mayor = a => a >= 18\n')
  const prueba = (cuerpo: string) => `import assert from 'node:assert/strict'\nimport { test } from 'node:test'\nimport { mayor } from './f.mjs'\ntest('m', () => { ${cuerpo} })\n`
  writeFileSync(join(raiz, 'buena.test.mjs'), prueba('assert.equal(mayor(20), true); assert.equal(mayor(3), false)'))
  writeFileSync(join(raiz, 'floja.test.mjs'), prueba('assert.ok(mayor)'))
  const tarea = (id: string) => ({ id, titulo: id, instruccion: id, comprobacion: [{ cmd: ['node', '--test', `${id}.test.mjs`] }] })
  writeFileSync(rutas(raiz).plan, JSON.stringify({ objetivo: 'x', goals: [{ id: 'G', titulo: 'g', tareas: [tarea('buena'), tarea('floja')] }] }))
  const p = cargarPlan(rutas(raiz).plan)
  const estado = cargarEstado(raiz, p)
  for (const id of ['buena', 'floja']) estado.tareas[id]!.situacion = 'hecha'
  guardarEstado(raiz, estado)
  const [buena, floja] = mutar(raiz, p)
  assert.ok(buena!.detectadas > 0)
  assert.equal(floja!.detectadas, 0)
  assert.match(readFileSync(join(raiz, 'f.mjs'), 'utf8'), />= 18/)
})

test('desinstalar quita lo del instalador y conserva las aprobaciones', () => {
  const casa = process.env.HLRY_HOME!
  const bin = mkdtempSync(join(tmpdir(), 'hlry-bin-'))
  mkdirSync(join(casa, 'app'), { recursive: true })
  writeFileSync(join(bin, 'hlry'), `exec node "${join(casa, 'app/src/cli/hlry.ts').replaceAll('\\', '/')}"`)
  writeFileSync(join(bin, 'otra'), 'x')
  process.env.CLAUDE_CONFIG_DIR = mkdtempSync(join(tmpdir(), 'hlry-cfg-'))
  apuntarInstalacion({ origen: '.', bin, plugin: false })
  desinstalar()
  assert.ok(!existsSync(join(bin, 'hlry')) && !existsSync(join(casa, 'app')))
  assert.ok(existsSync(join(bin, 'otra')) && existsSync(join(casa, 'aprobados')))
})

test('la orden texto sale con 1 si no cumple', () => {
  const f = join(nueva(), 'x.md')
  writeFileSync(f, 'hola')
  const cli = join(import.meta.dirname, '../src/cli/hlry.ts')
  const orden = (...a: string[]) => spawnSync(process.execPath, [cli, 'texto', f, ...a]).status
  assert.equal(orden('--contiene', 'hola'), 0)
  assert.equal(orden('--min-palabras', '5'), 1)
})

test('la guardia de agy niega ante la duda: sin ruta, argumento raro o herramienta desconocida', () => {
  const raiz = nueva()
  poner(raiz, plan('a.txt'))
  vigilar(raiz)
  const pedir = (name: string, args: object) => JSON.parse(guardiaAgy(JSON.stringify({ workspacePaths: [raiz], toolCall: { name, args } }))).decision
  const estado = join(raiz, '.hlry/estado.json')
  assert.equal(pedir('write_file', { Destino: estado }), 'deny')
  assert.equal(pedir('run_command', {}), 'deny')
  assert.equal(pedir('herramienta_nueva', { OutputPath: estado }), 'deny')
  assert.equal(pedir('write_file', { Path: join(raiz, 'a.txt'), TargetFile: estado }), 'deny')
  assert.equal(pedir('read_file', { Path: estado }), 'allow')
  assert.equal(pedir('ask_question', { Question: 'x' }), 'allow')
})

test('correr corrige lo que pide el revisor antes de bloquear', async () => {
  const raiz = nueva()
  poner(raiz, plan('a.txt', {}, { revision: true }))
  let revisiones = 0
  const encargos: string[] = []
  const ia = {
    nombre: 'x',
    ejecutar: async (p: { prompt: string; soloLectura?: boolean }) => {
      encargos.push(p.prompt)
      if (p.soloLectura) return { ok: true, texto: revisiones++ ? 'bien\nVEREDICTO: APRUEBA' : 'falta el final\nVEREDICTO: CAMBIOS' }
      writeFileSync(join(raiz, 'a.txt'), 'ok')
      return { ok: true, texto: '' }
    },
  }
  assert.equal(await correr({ raiz, adaptador: ia }), 'completado')
  assert.equal(revisiones, 2)
  assert.ok(encargos.some(e => e.includes('falta el final') && !e.startsWith('Revisa')))
  assert.match(encargos.find(e => e.startsWith('Revisa'))!, /las pruebas las fijó la persona/i)
})

test('un goal por fases se importa con un goal por fase y apuntando al plan original', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'hlry-fases-'))
  writeFileSync(join(raiz, 'p.md'), [
    '# Goal: la terminal',
    '## 6. Fases y metas',
    '| # | Pedido | Entregable concreto | Criterio de «hecha» | Hecho |',
    '|---|---|---|---|---|',
    '| F0.1 | a | medir | se ve | [ ] |',
    '| F0.2 | b | probar | `node --test t.js` | [x] |',
    '| F1.1 | c | una carpeta | se ve | [ ] |',
    '| F1.2 | d | bloqueo | se ve | [ ] |',
  ].join('\n'))
  const r = importar(raiz, join(raiz, 'p.md'))
  assert.deepEqual([r.goals, r.tareas], [2, 3])
  const plan = JSON.parse(readFileSync(join(raiz, 'hlry-borrador', 'plan.json'), 'utf8'))
  assert.deepEqual(plan.goals.map((g: any) => [g.titulo, g.tareas.map((t: any) => t.id)]), [['F0', ['F0.1']], ['F1', ['F1.1', 'F1.2']]])
  assert.match(plan.goals[1].tareas[0].instruccion, /p\.md.*F1\.1/s)
})
