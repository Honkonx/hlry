import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

test('un git.exe puesto en el proyecto no sustituye a git', { skip: process.platform !== 'win32' }, () => {
  const proyecto = mkdtempSync(join(tmpdir(), 'hlry-path-'))
  copyFileSync(process.execPath, join(proyecto, 'git.exe'))
  const env = { ...process.env }
  delete env.NoDefaultCurrentDirectoryInExePath
  const modulo = new URL('../src/core/git.ts', import.meta.url).href
  const codigo = `await import('${modulo}'); const { spawnSync } = await import('node:child_process'); console.log(spawnSync('git', ['--version'], { cwd: process.argv[1], encoding: 'utf8' }).stdout)`
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', codigo, proyecto], { env, encoding: 'utf8' })
  assert.match(r.stdout, /^git version/, r.stderr)
})
