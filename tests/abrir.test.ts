import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { abrir, quitarPermiso } from '../src/core/abrir.ts'
import { fijarAjuste } from '../src/core/ajustes.ts'
import { estaAprobado, rutas } from '../src/core/estado.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-home-'))
// La pregunta del permiso es del modo cuidado; en los demás va en tests/modos.test.ts.
fijarAjuste(process.env.HLRY_HOME, 'permiso', 'preguntar', true)

const tarea = { id: 'T', titulo: 't', instruccion: 't', comprobacion: [{ cmd: ['node', '--test'] }] }
const PLAN = { objetivo: 'x', goals: [{ id: 'G', titulo: 'g', tareas: [tarea] }] }

function proyecto(conPlan = true) {
  const raiz = mkdtempSync(join(tmpdir(), 'hlry-a-'))
  if (conPlan) {
    mkdirSync(rutas(raiz).dir)
    writeFileSync(rutas(raiz).plan, JSON.stringify(PLAN))
  }
  return raiz
}
const usar = async (raiz: string, ...respuestas: string[]) => {
  const preguntas: string[] = []
  const salida: string[] = []
  const args = await abrir(raiz, async t => (preguntas.push(t), respuestas.shift() ?? ''), l => salida.push(l))
  return { args, preguntas: preguntas.length, salida: salida.join('\n') }
}
const locales = (raiz: string) => join(raiz, '.claude/settings.local.json')
const reglas = (raiz: string): string[] => JSON.parse(readFileSync(locales(raiz), 'utf8')).permissions?.allow ?? []

test('opción 1: vale para esa sesión, no escribe ajustes y vuelve a preguntar', async () => {
  const raiz = proyecto()
  const r = await usar(raiz, '1', 's', '1')
  assert.deepEqual(r.args, ['--permission-mode', 'auto'])
  assert.ok(estaAprobado(raiz))
  assert.match(r.salida, /node --test/)
  assert.ok(!existsSync(locales(raiz)))
  assert.equal((await usar(raiz, '1', '')).preguntas, 2)
})

test('sesión nueva o continuar una', async () => {
  const raiz = proyecto()
  assert.deepEqual((await usar(raiz, '1', 's', '2')).args, ['--permission-mode', 'auto', '--resume'])
  assert.deepEqual((await usar(raiz, '1', '')).args, ['--permission-mode', 'auto'])
})

test('opción 2: deja el permiso en el proyecto para abrir con "claude" a secas', async () => {
  const raiz = proyecto()
  mkdirSync(join(raiz, '.git/info'), { recursive: true })
  await usar(raiz, '2', 's', '1')
  for (const h of ['Bash', 'PowerShell', 'Edit', 'Write']) assert.ok(reglas(raiz).includes(h), h)
  assert.match(readFileSync(join(raiz, '.git/info/exclude'), 'utf8'), /settings\.local\.json/)
  const r = await usar(raiz, '2')
  assert.equal(r.preguntas, 1, 'solo pregunta nueva o continuar')
  assert.ok(r.args!.includes('--resume'))
})

test('quitar el permiso respeta lo que la persona ya tenía', async () => {
  const raiz = proyecto()
  mkdirSync(join(raiz, '.claude'))
  writeFileSync(locales(raiz), JSON.stringify({ model: 'x', permissions: { allow: ['Bash', 'Read'], deny: ['Bash(rm *)'] } }))
  await usar(raiz, '2', 's', '1')
  assert.equal(quitarPermiso(raiz), true)
  const fin = JSON.parse(readFileSync(locales(raiz), 'utf8'))
  assert.deepEqual(fin.permissions.allow, ['Bash', 'Read'])
  assert.deepEqual(fin.permissions.deny, ['Bash(rm *)'])
  assert.equal(fin.model, 'x')
  assert.equal((await usar(raiz, '')).preguntas, 1)
})

test('un plan cambiado no se aprueba solo aunque haya permiso', async () => {
  const raiz = proyecto()
  await usar(raiz, '2', 's', '1')
  writeFileSync(rutas(raiz).plan, JSON.stringify({ ...PLAN, objetivo: 'otro', permitidos: ['Bash(pnpm test)'] }))
  const no = await usar(raiz, '')
  assert.equal(no.preguntas, 1)
  assert.equal(no.args, null)
  assert.ok(!estaAprobado(raiz))
  assert.match(no.salida, /Bash\(pnpm test\)/)
  assert.ok((await usar(raiz, 's', '1')).args)
  assert.ok(estaAprobado(raiz))
})

test('sin respuesta válida no abre, ni aprueba, ni escribe', async () => {
  const raiz = proyecto()
  assert.equal((await usar(raiz, '')).args, null)
  assert.ok(!estaAprobado(raiz))
  assert.ok(!existsSync(locales(raiz)))
})

test('sirve en un proyecto sin plan', async () => {
  assert.ok((await usar(proyecto(false), '1', '1')).args)
})
