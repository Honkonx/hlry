import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { cerrarEnGit } from '../src/core/cierre-git.ts'

test('el cierre nombra los primeros seis archivos y cuenta los demás', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'hlry-nombres-'))
  const git = (...a: string[]) => spawnSync('git', a, { cwd: raiz })
  git('init', '-q')
  git('config', 'user.name', 'p')
  git('config', 'user.email', 'p@ejemplo.invalid')
  for (let i = 1; i <= 8; i++) writeFileSync(join(raiz, `a${i}.txt`), 'x')
  const texto = cerrarEnGit(raiz, { modo: 'commit', mensaje: 'm' })
  assert.match(texto, /a1\.txt, a2\.txt.*a6\.txt y 2 más/)
  assert.doesNotMatch(texto, /a7\.txt/)
})
