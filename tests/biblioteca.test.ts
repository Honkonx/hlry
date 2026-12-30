// La biblioteca: que la encuesta solo apunte a piezas que existen y que instalar no pise nada.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { BIBLIOTECA, deducir, elegir, instalarDeBiblioteca, recomendadas } from '../src/core/biblioteca.ts'
import { decidir } from '../src/hooks/guardia.ts'
import { construir } from '../src/instalacion/construir.ts'

const nuevo = () => mkdtempSync(join(tmpdir(), 'hlry-biblio-'))
const leer = (r: string) => readFileSync(r, 'utf8')

test('en un proyecto vacío no se deduce nada; con package.json, que es un programa empezado', () => {
  const raiz = nuevo()
  assert.deepEqual(deducir(raiz), {})
  writeFileSync(join(raiz, 'package.json'), '{}')
  assert.deepEqual(deducir(raiz), { estado: 1, tipo: 0 })
})

test('se instala solo lo elegido y lo que ya estaba no se toca', () => {
  const raiz = nuevo()
  mkdirSync(join(raiz, '.claude/rules'), { recursive: true })
  writeFileSync(join(raiz, '.claude/rules/pedidos.md'), 'mía')
  const piezas = elegir({ memoria: 1, git: 2 })
  const hecho = instalarDeBiblioteca(raiz, piezas)
  assert.equal(leer(join(raiz, '.claude/rules/pedidos.md')), 'mía')
  assert.deepEqual(hecho.yaEstaban, ['regla pedidos'])
  assert.deepEqual(readdirSync(join(raiz, '.claude/rules')).sort(), ['autonomia.md', 'pedidos.md', 'seguridad.md', 'verificar.md'])
  assert.deepEqual(readdirSync(join(raiz, '.claude/skills')).sort(), ['aclarar-pedido'])
  assert.ok(existsSync(join(raiz, '.claude/skills/aclarar-pedido/references/palabras-ambiguas.md')))
})

test('en agy van a .agents y las reglas llevan su cabecera', () => {
  const raiz = nuevo()
  instalarDeBiblioteca(raiz, elegir(recomendadas(raiz)), 'agy')
  assert.match(leer(join(raiz, '.agents/rules/seguridad.md')), /^---\ntrigger: always_on\n---\n# /)
  assert.ok(!existsSync(join(raiz, '.claude')))
})

test('la orden sin terminal solo enseña; instala con --instalar', () => {
  const raiz = nuevo()
  const cli = fileURLToPath(new URL('../src/cli/hlry.ts', import.meta.url))
  const pedir = (...a: string[]) => spawnSync(process.execPath, [cli, 'biblioteca', raiz, ...a], { encoding: 'utf8', env: { ...process.env, HLRY_HOME: nuevo() } }).stdout
  assert.match(pedir('--respuestas', '{"git":2}'), /Reglas \(4,/)
  assert.ok(!existsSync(join(raiz, '.claude')))
  assert.match(pedir('--respuestas', '{"git":2}', '--instalar'), /Instaladas 5 piezas/)
})

test('la instalación lleva la biblioteca sin cargarla como skills del plugin', () => {
  const destino = construir(join(nuevo(), 'app'))
  assert.ok(existsSync(join(destino, 'biblioteca/encuesta.json')))
  assert.ok(existsSync(join(destino, 'biblioteca/claude/skills/pruebas-y-qa/SKILL.md')))
  assert.ok(!existsSync(join(destino, 'skills/pruebas-y-qa')))
  assert.ok(existsSync(join(destino, 'biblioteca/agy/skills/pruebas-y-qa/SKILL.md')))
})

test('con un plan en el proyecto, la IA puede mirar la biblioteca pero no instalarla', () => {
  const raiz = nuevo()
  const pedir = (command: string) => decidir({ raiz, protegidos: [], sesion: true, reposo: true }, { tool_name: 'Bash', tool_input: { command } })
  assert.equal(pedir('hlry biblioteca . --json'), null)
  assert.match(pedir('hlry biblioteca . --respuestas x --instalar') ?? '', /persona/)
})

test('cada herramienta recibe las skills escritas para ella, sin retocarlas', () => {
  const [claude, agy] = [nuevo(), nuevo()]
  const piezas = { reglas: [], skills: ['escribir-agentes-por-herramienta'] }
  instalarDeBiblioteca(claude, piezas)
  instalarDeBiblioteca(agy, piezas, 'agy')
  const ruta = 'skills/escribir-agentes-por-herramienta/SKILL.md'
  assert.equal(leer(join(claude, '.claude', ruta)), leer(join(BIBLIOTECA, 'claude', ruta)))
  assert.equal(leer(join(agy, '.agents', ruta)), leer(join(BIBLIOTECA, 'agy', ruta)))
})

test('la regla de código solo se carga al tocar código, en las dos herramientas', () => {
  const [claude, agy] = [nuevo(), nuevo()]
  instalarDeBiblioteca(claude, { reglas: ['codigo', 'seguridad'], skills: [] })
  instalarDeBiblioteca(agy, { reglas: ['codigo'], skills: [] }, 'agy')
  assert.match(leer(join(claude, '.claude/rules/codigo.md')), /^---\npaths:\n(  - "\*\*\/\*\.\w+"\n)+---\n# /)
  assert.match(leer(join(claude, '.claude/rules/seguridad.md')), /^# /)
  assert.match(leer(join(agy, '.agents/rules/codigo.md')), /^---\ntrigger: glob\nglobs: "\*\*\/\*\.ts, [^"\n]+"\ndescription: .+\n---\n# /)
})

test('con lo recomendado, un programa empezado se queda en unas quince skills', () => {
  const base = { estado: 1, tipo: 0, madurez: 0, sesiones: 0, memoria: 0, registro: 0, git: 0, planes: 0, solo: 0, subagentes: 0, qa: 0, datos: 0, piezas: 0, herramientas: 0, agentes: 0 }
  const poco = elegir({ ...base, amplitud: 0 })
  const todo = elegir({ ...base, amplitud: 1 })
  assert.ok(poco.skills.length >= 12 && poco.skills.length <= 16, `${poco.skills.length}`)
  for (const s of ['depuracion-sistematica', 'desarrollo-guiado-por-pruebas']) assert.ok(!poco.skills.includes(s) && todo.skills.includes(s), `${s} ya lo trae hlry`)
  assert.ok(todo.skills.length > 30)
  assert.ok(poco.skills.every(s => todo.skills.includes(s)))
  assert.deepEqual(poco.ayudantes, ['auditoria', 'correccion', 'investigador'])
})

test('un agente trae las skills y reglas que nombra', () => {
  const piezas = elegir({ subagentes: 0, amplitud: 1 })
  assert.ok(piezas.ayudantes.includes('planificador'))
  assert.ok(piezas.skills.includes('plan-con-casillas'))
  assert.ok(piezas.reglas.includes('planes'))
})

test('cada herramienta recibe sus agentes, sin pisar los que hubiera', () => {
  const [claude, agy] = [nuevo(), nuevo()]
  mkdirSync(join(claude, '.claude/agents'), { recursive: true })
  writeFileSync(join(claude, '.claude/agents/correccion.md'), 'mía')
  const piezas = { reglas: [], skills: [], ayudantes: ['auditoria', 'correccion'] }
  const hecho = instalarDeBiblioteca(claude, piezas)
  instalarDeBiblioteca(agy, piezas, 'agy')
  assert.deepEqual(hecho.yaEstaban, ['agente correccion'])
  assert.match(leer(join(claude, '.claude/agents/auditoria.md')), /\ntools: Read, /)
  assert.match(leer(join(agy, '.agents/agents/auditoria.md')), /\ntools: \[read_file/)
})
