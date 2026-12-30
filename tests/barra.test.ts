import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'

const temporal = () => mkdtempSync(join(tmpdir(), 'hlry-b-'))
const instalar = (config: string, ...extra: string[]) =>
  spawnSync(process.execPath, [resolve('src/herramientas/instalar.ts'), '--bin', temporal(), ...extra], {
    env: { ...process.env, HLRY_HOME: temporal(), CLAUDE_CONFIG_DIR: config },
    encoding: 'utf8',
  })
const ajustes = (config: string) => JSON.parse(readFileSync(join(config, 'settings.json'), 'utf8'))

test('--barra añade la statusLine sin tocar el resto, y sin --barra no escribe', { skip: !existsSync('src/herramientas') }, () => {
  const config = temporal()
  writeFileSync(join(config, 'settings.json'), JSON.stringify({ theme: 'dark' }))
  assert.equal(instalar(config).status, 0)
  assert.equal(ajustes(config).statusLine, undefined)
  const r = instalar(config, '--barra')
  assert.equal(r.status, 0, r.stderr)
  assert.equal(ajustes(config).theme, 'dark')
  assert.match(ajustes(config).statusLine.command, /hlry\.ts.*linea/)
})

test('--barra respeta una statusLine ajena y crea el archivo si no existe', { skip: !existsSync('src/herramientas') }, () => {
  const ocupado = temporal()
  writeFileSync(join(ocupado, 'settings.json'), JSON.stringify({ statusLine: { type: 'command', command: 'mio' } }))
  assert.equal(instalar(ocupado, '--barra').status, 0)
  assert.equal(ajustes(ocupado).statusLine.command, 'mio')
  const vacio = temporal()
  assert.equal(instalar(vacio, '--barra').status, 0)
  assert.ok(existsSync(join(vacio, 'settings.json')))
})
