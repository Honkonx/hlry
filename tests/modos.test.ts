// Los tres modos: cambian qué puede hacer la IA, nunca si se queda esperando.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { prohibida } from '../plugin/hooks/ordenes-prohibidas.ts'
import { guardiaAgy } from '../src/hooks/guardia-agy.ts'
import { abrir, tienePermiso, tienePermisoAgy } from '../src/core/abrir.ts'
import { ajuste, fijarAjuste, valoresVigentes } from '../src/core/ajustes.ts'
import { aprobar } from '../src/core/estado.ts'
import { informe } from '../src/core/informe.ts'
import { empezar } from '../src/core/vigilar.ts'
import { proyecto, tarea } from './apoyo.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-casa-'))

const src = (ruta: string) => fileURLToPath(new URL(`../src/${ruta}`, import.meta.url))
const hlry = (...args: string[]) => spawnSync(process.execPath, [src('cli/hlry.ts'), ...args], { encoding: 'utf8' })
const permitidas = (raiz: string): string[] => {
  const ruta = join(raiz, '.claude/settings.local.json')
  return existsSync(ruta) ? JSON.parse(readFileSync(ruta, 'utf8')).permissions.allow : []
}
const listo = () => {
  const raiz = proyecto([tarea('A')])
  aprobar(raiz)
  return raiz
}
const gancho = (raiz: string, archivo: string, entrada: object) =>
  spawnSync(process.execPath, [src(`hooks/${archivo}`)], { encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: raiz }, input: JSON.stringify({ cwd: raiz, session_id: 's', ...entrada }) })

test('sin elegir nada rige el modo normal: la IA puede pedir lanzar y sigue al liberarse el uso', () => {
  const valores = valoresVigentes(listo())
  assert.deepEqual([valores.libertad, valores.control, valores.reanudar, valores.permiso], ['normal', 'si', 'si', 'dar'])
})

test('lanzar en normal o libre da el permiso sin preguntar; en cuidado no lo da', () => {
  for (const [modo, da] of [['normal', true], ['libre', true], ['cuidado', false]] as const) {
    const raiz = listo()
    fijarAjuste(raiz, 'libertad', modo)
    assert.equal(hlry('empezar', raiz).status, 0, modo)
    assert.equal(permitidas(raiz).includes('Bash'), da, modo)
    assert.equal(tienePermiso(raiz), da, modo)
    assert.equal(tienePermisoAgy(raiz), false, modo)
  }
})

test('lanzar desde agy da el permiso de agy, no el de Claude Code', () => {
  const raiz = listo()
  assert.equal(hlry('empezar', raiz, '--agy').status, 0)
  assert.deepEqual([tienePermisoAgy(raiz), tienePermiso(raiz)], [true, false])
})

test('pasar a cuidado retira el permiso que se había dado', () => {
  const raiz = listo()
  hlry('empezar', raiz)
  assert.equal(tienePermiso(raiz), true)
  assert.equal(hlry('config', raiz, 'libertad', 'cuidado').status, 0)
  assert.deepEqual([tienePermiso(raiz), permitidas(raiz)], [false, []])
})

test('en la terminal, "hlry" no pregunta por el permiso salvo en cuidado', async () => {
  for (const [modo, preguntas] of [['normal', 0], ['cuidado', 1]] as const) {
    const raiz = listo()
    fijarAjuste(raiz, 'libertad', modo)
    const hechas: string[] = []
    const contestar = async (texto: string) => (hechas.push(texto), /Elige 1 o 2/.test(texto) ? '2' : '')
    assert.ok(await abrir(raiz, contestar, () => {}), modo)
    assert.equal(hechas.filter(p => /Elige 1 o 2/.test(p)).length, preguntas, modo)
    assert.equal(tienePermiso(raiz), true, modo)
  }
})

test('con un goal en marcha toda petición de permiso se niega, se anota y sale en el informe', () => {
  const raiz = listo()
  const pide = (tool_name: string) => gancho(raiz, 'permiso-goal.ts', { tool_name, tool_input: {} })
  assert.equal(pide('Bash').stdout, '')
  empezar(raiz)
  for (const herramienta of ['Bash', 'Edit', 'mcp__algo__hacer', 'AskUserQuestion']) {
    const r = JSON.parse(pide(herramienta).stdout).hookSpecificOutput
    assert.deepEqual([r.hookEventName, r.decision.behavior], ['PermissionRequest', 'deny'], herramienta)
  }
  assert.match(informe(raiz), /## Permisos negados\n- Bash/)
})

test('la IA no se pone el permiso de fábrica por su cuenta', () => {
  assert.equal(prohibida(['hlry config .', 'permiso dar'].join(' ')), true)
  // "auto" vuelve a lo de fábrica, que da permisos: solo pasa lo que restringe.
  for (const orden of ['permiso auto', 'control auto', 'control si --global']) assert.equal(prohibida(['hlry config .', orden].join(' ')), true, orden)
  for (const orden of ['permiso preguntar', 'control no', 'permiso', 'control']) assert.equal(prohibida(['hlry config .', orden].join(' ')), false, orden)
})

test('en agy, con goal tampoco pregunta la guardia normal', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'hlry-agy-goal-'))
  fijarAjuste(raiz, 'guardia', 'normal')
  const orden = { workspacePaths: [raiz], toolCall: { name: 'run_command', args: { CommandLine: 'cp nuevo.txt .claude/settings.json' } } }
  const anterior = process.env.HLRY_GUARDIA
  process.env.HLRY_GUARDIA = JSON.stringify({ raiz, protegidos: [], sesion: true })
  try {
    assert.equal(JSON.parse(guardiaAgy(JSON.stringify(orden))).decision, 'deny')
  } finally {
    if (anterior === undefined) delete process.env.HLRY_GUARDIA
    else process.env.HLRY_GUARDIA = anterior
  }
})

test('con preguntas permitidas, la pregunta de la IA sí llega a la persona', () => {
  const raiz = listo()
  fijarAjuste(raiz, 'preguntas', 'permitir')
  empezar(raiz)
  assert.equal(gancho(raiz, 'permiso-goal.ts', { tool_name: 'AskUserQuestion', tool_input: {} }).stdout, '')
  assert.equal(ajuste(raiz, 'preguntas'), 'permitir')
})
