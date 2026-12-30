import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { anotarKit, ayudantesDe, fijarAjuste, fijarModelos, modelos } from '../src/core/ajustes.ts'
import { delegacion } from '../src/core/exportar.ts'
import { promptGoal } from '../src/core/exportar.ts'
import { instalar, leerPiezas, PIEZAS, RAIZ_HLRY, textoReglas } from '../src/core/instalar.ts'
import { validarPlan, type Goal, type Plan } from '../src/core/plan.ts'
import { encargo } from '../src/core/revisar.ts'
import { buscarSecretos } from '../src/core/secretos.ts'
import { aprobar, rutas } from '../src/core/estado.ts'
import { alParar, empezar } from '../src/core/vigilar.ts'

const temporal = () => mkdtempSync(join(tmpdir(), 'hlry-k-'))
process.env.HLRY_HOME = temporal()
process.env.CLAUDE_CONFIG_DIR = temporal()

const piezas = leerPiezas()
const rutaDe = { skills: (n: string) => join(PIEZAS, 'skills', n, 'SKILL.md'), agents: (n: string) => join(PIEZAS, 'agents', `${n}.md`), rules: (n: string) => join(PIEZAS, 'rules', `${n}.md`) }
const leer = (ruta: string) => readFileSync(ruta, 'utf8').replaceAll('\r\n', '\n')
const todas = (['rules', 'skills', 'agents'] as const).flatMap(clase => piezas[clase].map(nombre => ({ clase, nombre, texto: leer(rutaDe[clase](nombre)) })))

test('cada skill y agente se puede activar y es corto', () => {
  for (const { clase, nombre, texto } of todas.filter(p => p.clase !== 'rules')) {
    const cabecera = /^---\n([\s\S]*?)\n---\n/.exec(texto)?.[1] ?? ''
    assert.equal(/^name: (.+)$/m.exec(cabecera)?.[1], nombre, `${clase} ${nombre}: name`)
    const descripcion = /^description: (.+)$/m.exec(cabecera)?.[1] ?? ''
    assert.match(descripcion, /^Usar cuando /, nombre)
    assert.ok(descripcion.length <= 420, `${nombre}: descripción de ${descripcion.length}`)
    // El modelo lo elige la persona, no la pieza.
    assert.doesNotMatch(cabecera, /^model:/m, nombre)
    assert.ok(texto.split('\n').length <= 120, `${nombre}: demasiado larga`)
  }
})

test('las reglas, que se cargan siempre, son pequeñas', () => {
  const bytes = todas.filter(p => p.clase === 'rules').reduce((n, p) => n + p.texto.length, 0)
  assert.ok(bytes < 5000, String(bytes))
})

test('las piezas no dependen de nada que no viaje con ellas', () => {
  const ordenes = leer(join(RAIZ_HLRY, 'src/cli/hlry.ts'))
  for (const { nombre, texto } of todas) {
    assert.doesNotMatch(texto, /\[\[|claude-(haiku|sonnet|opus)|\.claude\/(rules|skills|perfiles)/, nombre)
    for (const [, citada] of texto.matchAll(/skill `([\w-]+)`/g)) assert.ok(piezas.skills.includes(citada!), `${nombre} cita la skill ${citada}`)
    for (const [, citado] of texto.matchAll(/agente `([\w-]+)`/g)) assert.ok(piezas.agents.includes(citado!), `${nombre} cita el agente ${citado}`)
    for (const [, orden] of texto.matchAll(/`hlry (\w+)/g)) assert.ok(ordenes.includes(`orden === '${orden}'`), `${nombre} cita "hlry ${orden}"`)
  }
})

const goal = (extra: object) => ({ id: 'G1', titulo: 't', tareas: [{ id: 'T1', titulo: 't', instruccion: 'i', comprobacion: [{ cmd: ['npm', 'test'] }] }], ...extra })
const errores = (extra: object) => validarPlan({ objetivo: 'x', goals: [goal(extra)] })

test('un goal largo exige saber cuándo parar y qué no tocar; un plan no', () => {
  assert.deepEqual(errores({ tipo: 'plan' }), [])
  assert.match(errores({ tipo: 'goal' }).join(), /fueraDeAlcance.*bloqueo/)
  assert.deepEqual(errores({ tipo: 'goal', fueraDeAlcance: ['publicar'], bloqueo: 'sin clave', revision: ['cita la fuente'] }), [])
  assert.match(errores({ tipo: 'otro' }).join(), /plan o goal/)
  assert.match(errores({ revision: [] }).join(), /revision/)
})

test('el encargo lleva el contexto, el bloqueo y los criterios', () => {
  const g = goal({ tipo: 'goal', contexto: 'CTX', restricciones: ['RES'], fueraDeAlcance: ['FUERA'], bloqueo: 'PARA', revision: ['CRITERIO'] }) as Goal
  const plan = { objetivo: 'x', goals: [g] } as Plan
  for (const palabra of ['CTX', 'RES', 'FUERA', 'PARA', 'CRITERIO']) assert.match(promptGoal(plan, g), new RegExp(palabra))
  assert.match(encargo(plan, g), /CRITERIO.*sin evidencia/)
})

test('cada goal usa el motor de su tipo', () => {
  for (const [tipo, motor] of [['plan', 'casillas'], ['goal', 'goal']] as const) {
    const raiz = temporal()
    mkdirSync(rutas(raiz).dir)
    writeFileSync(rutas(raiz).plan, JSON.stringify({ objetivo: 'x', flujo: { motor: motor === 'goal' ? 'casillas' : 'goal' }, goals: [goal({ tipo, fueraDeAlcance: ['a'], bloqueo: 'b' })] }))
    aprobar(raiz)
    assert.equal(empezar(raiz)!.motor, motor)
  }
})

test('si nadie lo definió, los subagentes van con haiku en high; se puede cambiar o no tocar', () => {
  const raiz = temporal()
  assert.deepEqual(modelos(raiz), { model: 'haiku', effort: 'high', fuente: 'defecto' })
  fijarModelos(raiz, 'no-tocar')
  assert.deepEqual(modelos(raiz), { model: null, effort: null, fuente: 'no-tocar' })
  fijarModelos(raiz, 'sonnet')
  assert.deepEqual(modelos(raiz), { model: 'sonnet', effort: 'medium', fuente: 'hlry' })
  assert.throws(() => fijarModelos(raiz, 'opus'), /haiku o sonnet o no-tocar/)
})

test('con "no-tocar" en ayudantes hlry no dice cuántos, pero el resultado se sigue comprobando', () => {
  assert.match(delegacion(null), /lo compruebas tú/)
  assert.doesNotMatch(delegacion(null), /máximo|No delegues/)
  const raiz = temporal()
  assert.equal(ayudantesDe(raiz), 3)
  fijarAjuste(raiz, 'ayudantes', 'no-tocar')
  assert.equal(ayudantesDe(raiz), null)
})

test('con kit-agents manda su perfil y hlry no añade reglas', () => {
  const raiz = temporal()
  mkdirSync(join(raiz, '.claude/rules'), { recursive: true })
  mkdirSync(join(raiz, '.claude/perfiles'))
  mkdirSync(rutas(raiz).dir)
  assert.match(textoReglas(raiz), /comprobación/)
  writeFileSync(join(raiz, '.claude/rules/planes-con-casillas.md'), 'x')
  writeFileSync(join(raiz, '.claude/perfiles/modelos.json'), JSON.stringify({ perfil_por_defecto: 'e', perfiles: { e: { 'claude-code': { ejecutor: { modelo: 'm', esfuerzo: 'high' } } } } }))
  assert.match(anotarKit(raiz), /kit-agents: detectado/)
  assert.ok(!anotarKit(raiz).includes(raiz))
  assert.deepEqual(modelos(raiz), { model: 'm', effort: 'high', fuente: 'kit-agents' })
  assert.equal(textoReglas(raiz), '')
  const r = instalar(raiz, { conPiezas: true })
  assert.ok(!r.copiados.some(f => f.startsWith('.claude/rules/')), r.copiados.join())
  assert.ok(r.copiados.includes('.claude/skills/planificar/SKILL.md'))
})

test('el escáner dice dónde está la clave sin enseñarla', () => {
  const raiz = temporal()
  const git = (...a: string[]) => spawnSync('git', a, { cwd: raiz })
  git('init', '-q')
  // Partido para que este archivo no contenga nada que parezca una clave.
  const falsa = 'ghp_' + 'A'.repeat(36)
  writeFileSync(join(raiz, 'a.js'), `const x = 1\nconst t = '${falsa}'\n`)
  writeFileSync(join(raiz, '.env'), 'X=1\n')
  assert.deepEqual(buscarSecretos(raiz), [])
  git('add', '-f', 'a.js', '.env')
  const h = buscarSecretos(raiz)
  assert.deepEqual(h.map(x => [x.archivo, x.linea]), [['.env', 0], ['a.js', 2]])
  assert.ok(!JSON.stringify(h).includes(falsa))
})

test('después de un goal con /goal, un plan sigue solo', () => {
  const raiz = temporal()
  mkdirSync(rutas(raiz).dir)
  const chk = (f: string) => [{ cmd: [process.execPath, '-e', `require('fs').readFileSync('${f}')`] }]
  const uno = (id: string, extra: object) => ({ id, titulo: id, tareas: [{ id: `T${id}`, titulo: id, instruccion: id, comprobacion: chk(id) }], ...extra })
  writeFileSync(rutas(raiz).plan, JSON.stringify({ objetivo: 'x', goals: [uno('G1', { tipo: 'goal', fueraDeAlcance: ['a'], bloqueo: 'b' }), uno('G2', { tipo: 'plan' })] }))
  aprobar(raiz)
  empezar(raiz)
  writeFileSync(join(raiz, 'G1'), '')
  assert.match(alParar(raiz)!, /# Goal G2/)
})

test('el escáner ve claves sin comillas y líneas que empiezan por ++', () => {
  const raiz = temporal()
  const git = (...a: string[]) => spawnSync('git', a, { cwd: raiz })
  git('init', '-q')
  const falsa = 'x'.repeat(20)
  writeFileSync(join(raiz, 'a.yml'), `password: ${falsa}\n`)
  writeFileSync(join(raiz, 'b.txt'), `++ token = "${falsa}"\n`)
  writeFileSync(join(raiz, 'c.ts'), 'const token = leerElTokenDelSistema\n')
  git('add', '.')
  assert.deepEqual(buscarSecretos(raiz).map(h => h.archivo), ['a.yml', 'b.txt'])
})

test('no quedan piezas sueltas fuera de su carpeta', () => {
  assert.deepEqual(readdirSync(join(RAIZ_HLRY, 'plugin')).includes('skills'), false)
})
