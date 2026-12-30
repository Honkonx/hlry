import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { test } from 'node:test'
import { argumentos } from '../src/adapters/claude.ts'
import { validarPlan } from '../src/core/plan.ts'
import { decidir } from '../src/hooks/guardia.ts'

test('MultiEdit pasa por la guardia', () => {
  const r = { raiz: tmpdir(), protegidos: ['a.test.js'] }
  assert.ok(decidir(r, { tool_name: 'MultiEdit', tool_input: { file_path: 'a.test.js' } }))
  const args = argumentos({ raiz: tmpdir(), prompt: '', minutos: 1 })
  assert.match(args[args.indexOf('--settings') + 1]!, /MultiEdit/)
})

test('"permitidos" no admite intérpretes que ejecutan cualquier cosa', () => {
  const plan = (p: string) => ({ objetivo: 'x', permitidos: [p], goals: [{ id: 'G', titulo: 'g', tareas: [{ id: 'T', titulo: 't', instruccion: 'i', comprobacion: [{ cmd: ['node', '-v'] }] }] }] })
  for (const p of ['Bash(node -e *)', 'Bash(python *)', 'Bash(sh -c *)', 'PowerShell(pwsh *)', 'Bash(npx *)', 'Bash(node *)'])
    assert.ok(validarPlan(plan(p)).some(e => /no admitida/.test(e)), p)
  for (const p of ['Bash(node --test *)', 'Bash(pnpm test)']) assert.deepEqual(validarPlan(plan(p)), [], p)
})
