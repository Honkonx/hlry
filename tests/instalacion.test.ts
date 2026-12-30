import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { construir } from '../src/instalacion/construir.ts'
import { aprobar, cargarEstado, rutas } from '../src/core/estado.ts'
import { instalar } from '../src/core/instalar.ts'
import { cargarPlan } from '../src/core/plan.ts'
import { alParar, vigilar } from '../src/core/vigilar.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-home-'))
const temporal = () => mkdtempSync(join(tmpdir(), 'hlry-i-'))

const goal = (id: string, depende: string[] = []) => ({
  id,
  titulo: id,
  depende,
  tareas: [{ id: `${id}.T`, titulo: id, instruccion: id, comprobacion: [{ cmd: [process.execPath, '-e', `process.exit(require('fs').existsSync('${id}')?0:1)`] }] }],
})

function proyecto() {
  const raiz = temporal()
  mkdirSync(rutas(raiz).dir)
  writeFileSync(rutas(raiz).plan, JSON.stringify({ objetivo: 'x', limites: { intentos: 2 }, goals: [goal('G1'), goal('G2', ['G1'])] }))
  aprobar(raiz)
  return raiz
}

test('al parar la sesión, comprueba el goal y entrega el siguiente', () => {
  const raiz = proyecto()
  assert.equal(alParar(raiz), null)
  assert.match(vigilar(raiz)!, /Goal G1/)
  assert.match(alParar(raiz)!, /aún no pasa/)
  writeFileSync(join(raiz, 'G1'), '')
  assert.match(alParar(raiz)!, /Goal G2/)
  writeFileSync(join(raiz, 'G2'), '')
  assert.equal(alParar(raiz), null)
  const e = cargarEstado(raiz, cargarPlan(rutas(raiz).plan))
  assert.deepEqual([e.goals.G1!.situacion, e.goals.G2!.situacion], ['cerrado', 'cerrado'])
})

test('si cambian el plan o hay STOP, deja de encadenar', () => {
  const raiz = proyecto()
  vigilar(raiz)
  writeFileSync(rutas(raiz).plan, readFileSync(rutas(raiz).plan, 'utf8') + ' ')
  assert.equal(alParar(raiz), null)
  const otro = proyecto()
  vigilar(otro)
  writeFileSync(rutas(otro).parar, '')
  assert.equal(alParar(otro), null)
})

test('el paquete construido lleva sistema, plugin y kit, y funciona por sí solo', () => {
  const app = construir(join(temporal(), 'app'))
  for (const f of ['.claude-plugin/plugin.json', '.claude-plugin/marketplace.json', '.mcp.json', 'hooks/register.tsx', 'skills/planificar/SKILL.md', 'skills/escribir-comprobaciones/SKILL.md', 'agents/verificador.md', 'src/hooks/parada.ts', 'kit/piezas/rules/no-danar.md'])
    assert.ok(existsSync(join(app, f)), f)
  for (const f of ['kit/publico', 'rules/no-danar.md']) assert.ok(!existsSync(join(app, f)), f)
  const destino = temporal()
  const r = spawnSync(process.execPath, [join(app, 'src/cli/hlry.ts'), 'instalar', destino, '--con-piezas'], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
  assert.ok(existsSync(join(destino, '.claude/skills/verificar/SKILL.md')))
})

test('el instalador crea la orden y esta responde', { skip: !existsSync('src/herramientas') }, () => {
  const casa = temporal()
  const bin = temporal()
  const r = spawnSync(process.execPath, [resolve('src/herramientas/instalar.ts'), '--bin', bin], { env: { ...process.env, HLRY_HOME: casa }, encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
  const cli = join(casa, 'app/src/cli/hlry.ts')
  assert.match(readFileSync(join(bin, 'hlry'), 'utf8'), /hlry\.ts/)
  assert.match(spawnSync(process.execPath, [cli], { encoding: 'utf8' }).stdout, /uso: hlry/)
})

test('para agy y codex las piezas van a .agents', () => {
  const raiz = temporal()
  instalar(raiz, { conPiezas: true, para: 'agy' })
  assert.ok(existsSync(join(raiz, '.agents/skills/planificar/SKILL.md')))
  assert.ok(!existsSync(join(raiz, '.claude')))
})
