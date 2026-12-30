import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { test } from 'node:test'

const hlry = (...a: string[]) => spawnSync(process.execPath, [resolve('src/cli/hlry.ts'), ...a], { encoding: 'utf8' })

test('"hlry version" y "--version" muestran la versión de package.json', () => {
  const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
  for (const orden of ['version', '--version']) {
    const r = hlry(orden)
    assert.equal(r.status, 0, r.stderr)
    assert.equal(r.stdout.trim(), version)
  }
  assert.match(hlry().stdout, /version/)
})
