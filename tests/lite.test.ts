import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'

const temporal = () => mkdtempSync(join(tmpdir(), 'hlry-lt-'))
const hlry = (...a: string[]) => spawnSync(process.execPath, [resolve('src/cli/hlry.ts'), ...a], { encoding: 'utf8' })

test('la versión lite queda entera dentro del proyecto y con su kit', () => {
  const p = temporal()
  const r = hlry('instalar', p, '--lite')
  assert.equal(r.status, 0, r.stderr)
  const base = join(p, '.claude/skills/hlry')
  for (const f of ['.claude-plugin/plugin.json', 'hooks/register.tsx', 'hooks/hooks.json', 'skills/planificar/SKILL.md', 'agents/verificador.md', 'kit/piezas/rules/no-danar.md', 'src/cli/hlry.ts'])
    assert.ok(existsSync(join(base, f)), f)
  const copia = spawnSync(process.execPath, [join(base, 'src/cli/hlry.ts')], { encoding: 'utf8' })
  assert.match(copia.stdout, /uso: hlry/)
  const ajustes = JSON.parse(readFileSync(join(p, '.claude/settings.json'), 'utf8'))
  assert.match(ajustes.statusLine.command, /hlry\.ts.*linea/)
})

test('la versión lite no pisa los ajustes que ya había', () => {
  const p = temporal()
  mkdirSync(join(p, '.claude'))
  writeFileSync(join(p, '.claude/settings.json'), JSON.stringify({ model: 'x', statusLine: { type: 'command', command: 'mio' } }))
  assert.equal(hlry('instalar', p, '--lite').status, 0)
  const ajustes = JSON.parse(readFileSync(join(p, '.claude/settings.json'), 'utf8'))
  assert.equal(ajustes.model, 'x')
  assert.equal(ajustes.statusLine.command, 'mio')
})
