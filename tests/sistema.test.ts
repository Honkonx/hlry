import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { interpretarAgy } from '../src/adapters/agy.ts'
import { interpretarCodex } from '../src/adapters/codex.ts'
import type { Adaptador } from '../src/adapters/tipos.ts'
import { rutas } from '../src/core/estado.ts'
import { exportar } from '../src/core/exportar.ts'
import { instalar } from '../src/core/instalar.ts'
import { validarMapa } from '../src/core/mapa.ts'
import { cargarPlan } from '../src/core/plan.ts'
import { adoptar, planificar } from '../src/core/planificar.ts'

const temporal = () => mkdtempSync(join(tmpdir(), 'hlry-s-'))
const PLAN = {
  objetivo: 'x',
  goals: [{ id: 'G1', titulo: 'g', tareas: [{ id: 'T1', titulo: 't', instruccion: 'i', area: 'api', comprobacion: [{ cmd: ['node', '-v'] }] }] }],
}
const MAPA = { capas: [{ id: 'c1', nombre: 'datos', areas: [{ id: 'api', nombre: 'API' }, { id: 'db', nombre: 'BD' }] }] }

test('el mapa exige que cada tarea tenga un área existente y avisa de huecos', () => {
  assert.deepEqual(validarMapa(MAPA, PLAN as any), { errores: [], avisos: ['área sin tareas: db'] })
  const malo = { ...PLAN, goals: [{ ...PLAN.goals[0]!, tareas: [{ ...PLAN.goals[0]!.tareas[0]!, area: 'nada' }] }] }
  assert.match(validarMapa(MAPA, malo as any).errores[0]!, /no está en el mapa/)
})

test('planificar reintenta con los errores y adoptar no aprueba', async () => {
  const raiz = temporal()
  const pedidos: string[] = []
  const ia: Adaptador = {
    nombre: 'simulada',
    async ejecutar(p) {
      pedidos.push(p.prompt)
      const d = join(p.raiz, 'hlry-borrador')
      writeFileSync(join(d, 'definicion.md'), '# x')
      writeFileSync(join(d, 'mapa.json'), JSON.stringify(MAPA))
      writeFileSync(join(d, 'plan.json'), JSON.stringify(pedidos.length === 1 ? { objetivo: 'x', goals: [] } : PLAN))
      return { ok: true, texto: '' }
    },
  }
  assert.deepEqual((await planificar(raiz, 'una idea', ia)).errores, [])
  assert.equal(pedidos.length, 2)
  assert.match(pedidos[1]!, /falta "goals"/)
  adoptar(raiz)
  assert.ok(existsSync(rutas(raiz).plan))
  assert.throws(() => adoptar(raiz), /ya hay/)
})

test('exporta una carpeta por goal con plan, prompt y comando', () => {
  const raiz = temporal()
  mkdirSync(rutas(raiz).dir)
  writeFileSync(rutas(raiz).plan, JSON.stringify(PLAN))
  const plan = cargarPlan(rutas(raiz).plan)
  const [dir] = exportar(raiz, plan, { tareas: {}, goals: {}, actualizado: '' })
  assert.match(readFileSync(join(dir!, 'comando.md'), 'utf8'), /\/goal .*hlry comprobar \. G1/)
  assert.match(readFileSync(join(dir!, 'prompt.md'), 'utf8'), /T1 t/)
  assert.ok(existsSync(join(dir!, 'plan.md')))
})

test('instalar copia el kit y no sobrescribe nada', () => {
  const raiz = temporal()
  writeFileSync(join(raiz, 'AGENTS.md'), 'mío')
  const uno = instalar(raiz, { conPiezas: true })
  assert.ok(uno.omitidos.includes('AGENTS.md'))
  assert.equal(readFileSync(join(raiz, 'AGENTS.md'), 'utf8'), 'mío')
  assert.ok(existsSync(join(raiz, '.claude/rules/trabajar-sola.md')))
  assert.ok(existsSync(join(raiz, '.claude/skills/probar/SKILL.md')))
  assert.equal(instalar(raiz, { conPiezas: true }).copiados.length, 0)
})

test('interpreta las salidas de agy y codex', () => {
  assert.equal(interpretarAgy(0, '{"status":"SUCCESS","response":"a","conversation_id":"c"}', '').ok, true)
  assert.equal(interpretarAgy(0, '{"status":"ERROR","error":"quota exceeded"}', '').limite, true)
  const jsonl = '{"type":"thread.started","thread_id":"h"}\n{"type":"item.completed","item":{"type":"agent_message","text":"ok"}}'
  assert.deepEqual(interpretarCodex(0, jsonl, ''), { ok: true, sesion: 'h', texto: 'ok', limite: false })
  assert.equal(interpretarCodex(1, '{"type":"turn.failed","error":{"message":"usage limit"}}', '').limite, true)
})

test('el servidor MCP responde por stdio', () => {
  const raiz = temporal()
  mkdirSync(rutas(raiz).dir)
  writeFileSync(rutas(raiz).plan, JSON.stringify(PLAN))
  const mensajes = [
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: {} },
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { jsonrpc: '2.0', id: 2, method: 'tools/list' },
    { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'hlry_estado', arguments: { carpeta: raiz } } },
  ]
  const r = spawnSync(process.execPath, [resolve('src/mcp/servidor.ts')], { input: mensajes.map(m => JSON.stringify(m)).join('\n') + '\n', encoding: 'utf8' })
  const salida = r.stdout.trim().split('\n').map(l => JSON.parse(l))
  assert.deepEqual(salida.map(s => s.id), [1, 2, 3])
  assert.match(salida[2].result.content[0].text, /aprobado: no/)
})

test('sin una persona en la terminal no se puede aprobar un plan', () => {
  const raiz = temporal()
  mkdirSync(rutas(raiz).dir)
  writeFileSync(rutas(raiz).plan, JSON.stringify(PLAN))
  const r = spawnSync(process.execPath, [resolve('src/cli/hlry.ts'), 'aprobar', raiz], { input: 'si\n', encoding: 'utf8' })
  assert.equal(r.status, 1)
  assert.match(r.stderr, /una persona/)
})
