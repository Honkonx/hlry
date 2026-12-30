import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { huellaTrabajo } from '../src/core/comprobar.ts'

test('cambiar un archivo nuevo sin versionar cambia la huella', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'hlry-git-'))
  spawnSync('git', ['init', '-q'], { cwd: raiz })
  writeFileSync(join(raiz, 'nuevo.js'), 'uno')
  const antes = huellaTrabajo(raiz)
  assert.equal(huellaTrabajo(raiz), antes)
  writeFileSync(join(raiz, 'nuevo.js'), 'dos')
  assert.notEqual(huellaTrabajo(raiz), antes)
})
