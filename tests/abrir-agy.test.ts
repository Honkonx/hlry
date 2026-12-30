import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { abrir, guardiaGlobalAgy, quitarPermiso, tienePermiso } from '../src/core/abrir.ts'
import { fijarAjuste } from '../src/core/ajustes.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-home-'))
// La pregunta del permiso es del modo cuidado.
fijarAjuste(process.env.HLRY_HOME, 'permiso', 'preguntar', true)
const proyecto = () => mkdtempSync(join(tmpdir(), 'hlry-agy-'))
const con = (raiz: string, respuestas: string[]) => abrir(raiz, async () => respuestas.shift() ?? '', () => {}, 'agy', () => false)

test('agy se abre sin saltar permisos y sin tocar los ajustes de Claude', async () => {
  const raiz = proyecto()
  assert.deepEqual(await con(raiz, ['2', '1']), ['--mode', 'accept-edits'])
  assert.equal(existsSync(join(raiz, '.claude/settings.local.json')), false)
  assert.deepEqual(await con(raiz, ['2']), ['--mode', 'accept-edits', '-c'])
})

test('unos ganchos sin la guardia no se pisan y agy no se abre', async () => {
  const raiz = proyecto()
  mkdirSync(join(raiz, '.agents'))
  writeFileSync(join(raiz, '.agents/hooks.json'), '{"mio":1}')
  assert.equal(await con(raiz, ['1', '1']), null)
  assert.equal(readFileSync(join(raiz, '.agents/hooks.json'), 'utf8'), '{"mio":1}')
})

test('con los ganchos de hlry y otros propios sí se abre', async () => {
  const raiz = proyecto()
  await con(raiz, ['1', '1'])
  const ruta = join(raiz, '.agents/hooks.json')
  writeFileSync(ruta, JSON.stringify({ ...JSON.parse(readFileSync(ruta, 'utf8')), mio: {} }))
  assert.deepEqual(await con(raiz, ['1']), ['--mode', 'accept-edits'])
})

test('sin elegir permiso no se abre ni se instala nada', async () => {
  const raiz = proyecto()
  assert.equal(await con(raiz, ['']), null)
  assert.equal(existsSync(join(raiz, '.agents')), false)
})

test('el permiso dado a agy no vale para Claude Code, y quitar lo retira', async () => {
  const raiz = proyecto()
  await con(raiz, ['2', '1'])
  assert.equal(tienePermiso(raiz), false)
  assert.equal(await abrir(raiz, async () => '', () => {}), null)
  assert.equal(existsSync(join(raiz, '.claude/settings.local.json')), false)
  assert.equal(quitarPermiso(raiz), true)
  assert.equal(await con(raiz, ['']), null)
})

test('con el plugin global de agy no se crean ganchos en el proyecto', async () => {
  const raiz = proyecto()
  const respuestas = ['1', '1']
  assert.deepEqual(await abrir(raiz, async () => respuestas.shift() ?? '', () => {}, 'agy', () => true), ['--mode', 'accept-edits'])
  assert.equal(existsSync(join(raiz, '.agents')), false)
})

test('el plugin global solo cuenta activo y con la guardia entera', () => {
  const plugin = proyecto()
  mkdirSync(join(plugin, 'src/cli'), { recursive: true })
  writeFileSync(join(plugin, 'src/cli/hlry.ts'), '')
  const kit = readFileSync(new URL('../kit/agy/hooks.json', import.meta.url), 'utf8')
  const ganchos = JSON.stringify(JSON.parse(kit)).replaceAll('"command":"hlry ', '"command":"node ./src/cli/hlry.ts ')
  writeFileSync(join(plugin, 'hooks.json'), ganchos)
  const lista = (enabled: boolean) => () => JSON.stringify([{ name: 'hlry', enabled, path: plugin }])
  assert.equal(guardiaGlobalAgy(lista(true)), true)
  assert.equal(guardiaGlobalAgy(lista(false)), false)
  assert.equal(guardiaGlobalAgy(() => { throw new Error('sin agy') }), false)
  writeFileSync(join(plugin, 'hooks.json'), '{"hlry":{}}')
  assert.equal(guardiaGlobalAgy(lista(true)), false)
})
