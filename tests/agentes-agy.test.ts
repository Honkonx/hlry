// agy rechaza el agente entero si una sola herramienta no está en su registro (visto en agy 1.6.5).
import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { BIBLIOTECA } from '../src/core/biblioteca.ts'
import { construir } from '../src/instalacion/construir.ts'

const DE_AGY = ['read_file', 'edit_file', 'write_file', 'run_command', 'search_web', 'read_url_content']
const herramientas = (ruta: string) => /^tools: \[?([^\]\r\n]+)/m.exec(readFileSync(ruta, 'utf8'))![1]!.split(',').map(t => t.trim())
const revisar = (carpeta: string) => {
  for (const f of readdirSync(carpeta))
    for (const t of herramientas(join(carpeta, f))) assert.ok(DE_AGY.includes(t), `${f}: agy no conoce ${t}`)
}

test('la copia de agy lleva sus agentes solo con herramientas de agy, y Claude los suyos', () => {
  const agy = construir(join(mkdtempSync(join(tmpdir(), 'hlry-')), 'app'))
  revisar(join(agy, 'agents'))
  const claude = construir(join(mkdtempSync(join(tmpdir(), 'hlry-')), 'app'), { agy: false })
  assert.ok(herramientas(join(claude, 'agents/verificador.md')).includes('Read'))
  // Si Claude Code cargara la copia con agy, sus agentes salen de los originales.
  const manifiesto = JSON.parse(readFileSync(join(agy, '.claude-plugin/plugin.json'), 'utf8'))
  assert.ok(manifiesto.agents.includes('./kit/piezas/agents/verificador.md'))
})

test('los agentes de agy de la biblioteca solo piden herramientas que agy conoce', () => {
  const carpeta = join(BIBLIOTECA, 'agy', 'agents')
  revisar(carpeta)
})
