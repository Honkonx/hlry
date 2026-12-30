import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { archivar } from '../src/core/archivar.ts'
import { aprobar, estaAprobado } from '../src/core/estado.ts'
import { decidir } from '../src/hooks/guardia.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-home-'))

function proyecto() {
  const raiz = mkdtempSync(join(tmpdir(), 'hlry-arch-'))
  mkdirSync(join(raiz, '.hlry'))
  writeFileSync(join(raiz, '.hlry/plan.json'), JSON.stringify({ objetivo: 'o', goals: [{ id: 'G1', titulo: 'g', tareas: [{ id: 'T', titulo: 't', instruccion: 'i', comprobacion: [{ cmd: ['node', '-v'] }] }] }] }))
  writeFileSync(join(raiz, '.hlry/mapa.json'), '{}')
  return raiz
}

test('archivar guarda el plan, quita la aprobación y deja el mapa', () => {
  const raiz = proyecto()
  aprobar(raiz)
  const destino = archivar(raiz, new Date('2026-12-23T10:20:30Z'))
  assert.equal(destino, '.hlry/archivo/2026-12-23-102030')
  assert.ok(existsSync(join(raiz, destino, 'plan.json')))
  assert.equal(existsSync(join(raiz, '.hlry/plan.json')), false)
  assert.ok(existsSync(join(raiz, '.hlry/mapa.json')))
  assert.equal(estaAprobado(raiz), false)
  assert.throws(() => archivar(raiz), /no hay plan/)
})

test('la IA no archiva: ni en reposo ni con un goal', () => {
  const raiz = proyecto()
  for (const reposo of [true, false])
    for (const command of ['hlry archivar .', 'node src/panel/archivar.ts . ya', 'cd src/panel && node archivar.ts . ya'])
      assert.ok(decidir({ raiz, protegidos: [], sesion: true, reposo }, { tool_name: 'Bash', tool_input: { command } }), command)
})
