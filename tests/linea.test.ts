import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'

const temporal = () => mkdtempSync(join(tmpdir(), 'hlry-li-'))
// Entrada real de statusLine: https://code.claude.com/docs/en/statusline
const linea = (entrada: object | string) =>
  spawnSync(process.execPath, [resolve('src/cli/hlry.ts'), 'linea'], { input: typeof entrada === 'string' ? entrada : JSON.stringify(entrada), encoding: 'utf8' })

test('"hlry linea" resume el goal en curso, el contexto y el límite de 5 horas', () => {
  const raiz = temporal()
  mkdirSync(join(raiz, '.hlry'))
  const tarea = (id: string) => ({ id, titulo: id, instruccion: id, comprobacion: [{ cmd: ['node', '-v'] }] })
  writeFileSync(join(raiz, '.hlry/plan.json'), JSON.stringify({ objetivo: 'x', goals: [{ id: 'G1', titulo: 'uno', tareas: [tarea('a'), tarea('b')] }] }))
  writeFileSync(join(raiz, '.hlry/estado.json'), JSON.stringify({ actualizado: '', tareas: { a: { situacion: 'hecha', intentos: 1 } }, goals: {} }))
  const completa = linea({ workspace: { project_dir: raiz }, context_window: { used_percentage: 40.4 }, rate_limits: { five_hour: { used_percentage: 12 } } })
  assert.equal(completa.status, 0, completa.stderr)
  assert.equal(completa.stdout.trim(), 'hlry G1 1/2 · bloqueadas 0 · ctx 40% · 5h 12%')
  assert.equal(linea({ workspace: { project_dir: raiz } }).stdout.trim(), 'hlry G1 1/2 · bloqueadas 0')
})

test('sin plan o con entrada ilegible no escribe nada ni falla', () => {
  for (const entrada of [{ workspace: { project_dir: temporal() } }, 'no es json']) {
    const r = linea(entrada)
    assert.equal(r.status, 0, r.stderr)
    assert.equal(r.stdout.trim(), '')
  }
})
