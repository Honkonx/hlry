// El flujo que se acuerda al planificar: motor, qué pasa al terminar un goal y el panel grande.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { aprobar, cargarEstado, rutas } from '../src/core/estado.ts'
import { fase } from '../src/core/fase.ts'
import { cargarPlan, validarPlan } from '../src/core/plan.ts'
import { tablero } from '../src/core/tablero.ts'
import { alParar, empezar } from '../src/core/vigilar.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-home-'))
process.env.HLRY_SIN_AVISOS = '1'

const goal = (id: string, extra: object = {}) => ({
  id,
  titulo: `goal ${id}`,
  tareas: [{ id: `T${id}`, titulo: id, instruccion: `crea ${id}.txt`, comprobacion: [{ cmd: ['node', '-e', `require('fs').accessSync('${id}.txt')`] }] }],
  ...extra,
})
const planDe = (flujo?: object, goals = [goal('a'), goal('b')]) => ({ objetivo: 'dos archivos', goals, ...(flujo ? { flujo } : {}) })

function proyecto(plan: object): string {
  const raiz = mkdtempSync(join(tmpdir(), 'hlry-flujo-'))
  mkdirSync(rutas(raiz).dir)
  writeFileSync(rutas(raiz).plan, JSON.stringify(plan))
  aprobar(raiz)
  return raiz
}
const situacion = (raiz: string, id: string) => cargarEstado(raiz, cargarPlan(rutas(raiz).plan)).goals[id]!.situacion
const sesion = (raiz: string) => JSON.parse(readFileSync(join(rutas(raiz).dir, 'sesion.json'), 'utf8'))

test('el plan admite el flujo acordado y rechaza valores que no existen', () => {
  assert.deepEqual(validarPlan(planDe({ motor: 'goal', encadenar: 'preguntar' })), [])
  assert.match(validarPlan(planDe({ motor: 'otro' })).join(), /motor/)
  assert.match(validarPlan(planDe({ encadenar: 'siempre' })).join(), /encadenar/)
  assert.match(validarPlan(planDe({}, [goal('a', { alTerminar: 'x' })])).join(), /alTerminar/)
})

test('con motor goal, al cerrar uno espera a que se lance el siguiente y no lo empuja', () => {
  const raiz = proyecto(planDe({ motor: 'goal' }))
  const primero = empezar(raiz)!
  assert.equal(primero.goal, 'a')
  assert.equal(primero.motor, 'goal')
  assert.match(primero.condicion, /hlry comprobar \. a/)
  writeFileSync(join(raiz, 'a.txt'), '')
  assert.equal(alParar(raiz), null)
  assert.equal(situacion(raiz, 'a'), 'cerrado')
  assert.deepEqual([sesion(raiz).cerrado, sesion(raiz).espera], ['a', 'b'])
  // Mientras no se lance, el turno puede parar sin que se exija el goal siguiente.
  assert.equal(alParar(raiz), null)
  assert.equal(situacion(raiz, 'b'), 'pendiente')
  assert.equal(empezar(raiz)!.goal, 'b')
  writeFileSync(join(raiz, 'b.txt'), '')
  assert.equal(alParar(raiz), null)
  assert.equal(sesion(raiz).espera, null)
})

test('con casillas seguidas entrega el siguiente; preguntando, espera; con parar, se detiene', () => {
  const seguido = proyecto(planDe({ motor: 'casillas' }))
  empezar(seguido)
  writeFileSync(join(seguido, 'a.txt'), '')
  assert.match(alParar(seguido)!, /Goal b/)

  const preguntando = proyecto(planDe({ motor: 'casillas', encadenar: 'preguntar' }))
  empezar(preguntando)
  writeFileSync(join(preguntando, 'a.txt'), '')
  assert.equal(alParar(preguntando), null)
  assert.equal(sesion(preguntando).preguntar, true)

  const parando = proyecto(planDe({ motor: 'casillas', encadenar: 'seguido' }, [goal('a', { alTerminar: 'parar' }), goal('b')]))
  empezar(parando)
  writeFileSync(join(parando, 'a.txt'), '')
  assert.equal(alParar(parando), null)
  assert.equal(sesion(parando).espera, null)
  assert.equal(situacion(parando, 'b'), 'pendiente')
})

test('la fase dice en qué anda y el panel grande muestra goals, pendiente y uso', () => {
  const sin = mkdtempSync(join(tmpdir(), 'hlry-flujo-'))
  assert.equal(fase(sin), 'planificación')
  const raiz = proyecto(planDe({ motor: 'goal' }))
  assert.equal(fase(raiz), 'listo para empezar')
  empezar(raiz)
  assert.equal(fase(raiz), 'ejecución')
  writeFileSync(join(process.env.HLRY_HOME!, 'uso.json'), JSON.stringify({ t: Date.now(), horas5: 42.4, semana: 7 }))
  const texto = tablero(raiz)
  for (const parte of [/hlry \d+\.\d+/, /ejecución/, /goal a/, /goal b/, /0 de 2/, /5 h: 42%/, /semana: 7%/]) assert.match(texto, parte)
  const cli = spawnSync(process.execPath, [resolve('src/cli/hlry.ts'), 'tablero', raiz, '--una-vez'], { encoding: 'utf8' })
  assert.match(cli.stdout, /dos archivos/)
})

test('sin motor en el plan se usa /goal; se puede pedir casillas', () => {
  assert.equal(empezar(proyecto(planDe()))!.motor, 'goal')
  assert.equal(empezar(proyecto(planDe()), 'casillas')!.motor, 'casillas')
})

test('el panel grande encaja en la ventana, colorea y no deja pasar códigos del plan', () => {
  const raiz = proyecto({ objetivo: 'limpio \u001b[2J\u0007 y muy ' + 'largo '.repeat(60), goals: [goal('a'), goal('b')] })
  writeFileSync(join(process.env.HLRY_HOME!, 'uso.json'), JSON.stringify({ t: Date.now(), horas5: 93, semana: 7, reinicia5: Date.now() / 1000 + 3 * 3600 + 120 }))
  // Misma hora para las dos versiones: el reloj sale en la cabecera.
  const ahora = Date.now()
  for (const ancho of [50, 80, 140]) {
    const color = tablero(raiz, ahora, { ancho, color: true })
    const llano = tablero(raiz, ahora, { ancho })
    assert.match(color, /\u001b\[31m/)
    assert.doesNotMatch(llano, /\u001b|\u0007/)
    assert.equal(color.replace(/\u001b\[[0-9;]*m/g, ''), llano)
    for (const linea of llano.split('\n')) assert.ok([...linea].length <= Math.min(ancho, 100), `${ancho}: ${linea}`)
    assert.match(llano, /reinicia en 3 h/)
  }
  assert.ok(tablero(raiz, Date.now(), { ancho: 80, alto: 12 }).split('\n').length <= 12)
})

test('el panel grande mide emojis e ideogramas como dos celdas', () => {
  const raiz = proyecto({ objetivo: '🚀漢字'.repeat(60), goals: [goal('a')] })
  const celdas = (s: string) => [...s].reduce((n, c) => n + (/[\u4e00-\u9fff\u{1f300}-\u{1f9ff}]/u.test(c) ? 2 : 1), 0)
  for (const linea of tablero(raiz, Date.now(), { ancho: 60 }).split('\n')) assert.ok(celdas(linea) <= 60, linea)
})

test('un archivo a medio escribir no vacía el panel, y lo viejo o recortado se dice', () => {
  const goals = [goal('a', { tareas: Array.from({ length: 15 }, (_, i) => goal(`m${i}`).tareas[0]) })]
  const raiz = proyecto({ objetivo: 'muchas tareas', goals })
  writeFileSync(rutas(raiz).diario, '{"t":1,"evento":"goal_cerrado","goal":"z"}\n{"t":2,"eve')
  const uso = join(process.env.HLRY_HOME!, 'uso.json')
  writeFileSync(uso, '{"t":1,"hor')
  assert.match(tablero(raiz), /muchas tareas/)
  assert.match(tablero(raiz), /goal cerrado z/)
  assert.match(tablero(raiz), /y 3 tareas más/)
  writeFileSync(uso, JSON.stringify({ t: Date.now() - 2 * 3600_000, horas5: 80, reinicia5: Date.now() / 1000 - 60 }))
  assert.match(tablero(raiz), /ya se reinició/)
  assert.match(tablero(raiz), /dato viejo/)
})

test('la IA no puede aprobar ni lanzar goals desde una orden', async () => {
  const { decidir } = await import('../src/hooks/guardia.ts')
  for (const command of ['hlry aprobar .', 'hlry empezar .', 'node "/x/src/panel/aprobar.ts" .'])
    assert.ok(decidir({ raiz: tmpdir(), protegidos: [], sesion: true }, { tool_name: 'Bash', tool_input: { command } }), command)
})

const panel = (...args: string[]) => spawnSync(process.execPath, [resolve('src/panel/aprobar.ts'), ...args], { encoding: 'utf8' })

test('las órdenes de cada goal quedan en el detalle, y se aprueba solo lo que se enseñó', () => {
  const goals = Array.from({ length: 10 }, (_, i) => goal(`g${i}`))
  Object.assign(goals[9]!, { comprobacion: [{ cmd: ['node', '-e', 'process.exit(1) // solo del goal\nfalsa'] }] })
  const raiz = proyecto(planDe(undefined, goals))
  const ver = panel(raiz, '--ver').stdout.trim()
  const todo = readFileSync(join(rutas(raiz).dir, 'aprobacion-detalle.md'), 'utf8')
  for (let i = 0; i < 10; i++) assert.match(todo, new RegExp(`g${i}\\.txt`))
  assert.match(todo, /solo del goal\\nfalsa/)
  const huella = ver.match(/\nhuella:([0-9a-f]{64})$/)![1]!
  writeFileSync(rutas(raiz).plan, JSON.stringify(planDe()))
  const r = panel(raiz, `--huella=${huella}`)
  assert.notEqual(r.status, 0)
  assert.match(r.stderr, /cambió/)
})

test('un plan muy largo se aprueba con su resumen, sin mandar a la terminal', () => {
  const raiz = proyecto(planDe(undefined, Array.from({ length: 120 }, (_, i) => goal(`largo${i}`))))
  const r = panel(raiz, '--ver')
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stdout, /120 goal\(s\)[\s\S]*aprobacion-detalle\.md/)
})

test('las variantes para aprobar o lanzar desde una orden también se niegan', async () => {
  const { decidir } = await import('../src/hooks/guardia.ts')
  const variantes = [
    'bash -c "hlry aprobar ."',
    '~/.local/bin/hlry aprobar .',
    'env X=1 hlry empezar .',
    'hlry --modelo x aprobar .',
    'node "/x/src/cli/hlry.ts" "aprobar" .',
    'cd src/panel && node aprobar.ts ../..',
    `node -e "import('./src/core/estado.ts').then(m => m.aprobar('.'))"`,
    'HLRY APROBAR .',
    'node src\\cli\\hlry.ts aprobar .',
    'node C:\\x\\src\\hlry.ts empezar .',
    'node src\\panel\\aprobar.ts .',
    'hl""ry aprobar .',
    "hlry apro''bar .",
    'hl\\ry aprobar .',
    'hlry \\\n aprobar .',
    'a=aprobar; hlry $a .',
    'hlry apro?ar .',
    'node src/panel/apro""bar.ts .',
  ]
  for (const command of variantes) assert.ok(decidir({ raiz: tmpdir(), protegidos: [], sesion: true }, { tool_name: 'Bash', tool_input: { command } }), command)
  for (const command of ['hlry tablero .', 'hlry estado . && echo listo'])
    assert.equal(decidir({ raiz: tmpdir(), protegidos: [], sesion: true }, { tool_name: 'Bash', tool_input: { command } }), null, command)
})

test('las comprobaciones no pasan del tiempo del gancho y se dice por qué', () => {
  const lenta = { cmd: ['node', '-e', 'setTimeout(() => {}, 20000)'] }
  const raiz = proyecto(planDe({ motor: 'casillas' }, [goal('a', { tareas: [goal('a').tareas[0], { ...goal('l').tareas[0], comprobacion: [lenta] }, goal('z').tareas[0]] })]))
  rmSync(join(process.env.HLRY_HOME!, 'uso.json'), { force: true })
  empezar(raiz)
  writeFileSync(join(raiz, 'a.txt'), '')
  const antes = Date.now()
  const texto = alParar(raiz, Date.now(), undefined, () => {}, undefined, 3)!
  assert.ok(Date.now() - antes < 15_000)
  assert.match(texto, /no caben en 3 s/)
  const estado = cargarEstado(raiz, cargarPlan(rutas(raiz).plan))
  assert.equal(estado.tareas['Ta']!.situacion, 'hecha')
  assert.equal(estado.tareas['Tz']!.intentos, 0)
})

test('lo que la IA supuso se valida y se enseña antes de aprobar', () => {
  const plan = { ...planDe(), supuestos: ['se usa SQLite porque no dijiste base de datos'] }
  assert.deepEqual(validarPlan(plan), [])
  assert.match(validarPlan({ ...planDe(), supuestos: 'uno' }).join(), /supuestos/)
  assert.match(panel(proyecto(plan), '--ver').stdout, /Supuesto por la IA.*\n.*SQLite/)
})

test('con un goal sin supervisión no se pregunta; esperando o pidiendo permiso para seguir, sí', () => {
  const preguntar = (raiz: string) =>
    spawnSync(process.execPath, [resolve('src/hooks/guardia-sesion.ts')], { input: JSON.stringify({ cwd: raiz, tool_name: 'AskUserQuestion', tool_input: {} }), encoding: 'utf8' })
  const solo = proyecto(planDe({ motor: 'goal' }))
  assert.equal(preguntar(solo).status, 0)
  empezar(solo)
  assert.equal(preguntar(solo).status, 2)
  assert.match(preguntar(solo).stderr, /supuesto/)
  writeFileSync(join(solo, 'a.txt'), '')
  alParar(solo)
  assert.equal(preguntar(solo).status, 0)

  const parado = proyecto(planDe({ motor: 'goal' }))
  empezar(parado)
  writeFileSync(rutas(parado).parar, '')
  assert.equal(preguntar(parado).status, 0)

  for (const flujo of [{ encadenar: 'preguntar' }, { preguntas: 'permitir' }]) {
    const acompanado = proyecto(planDe(flujo))
    empezar(acompanado)
    assert.equal(preguntar(acompanado).status, 0, JSON.stringify(flujo))
  }
  assert.match(validarPlan(planDe({ preguntas: 'quizá' })).join(), /preguntas/)
})
