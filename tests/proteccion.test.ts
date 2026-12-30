import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import type { Adaptador } from '../src/adapters/tipos.ts'
import { argumentos } from '../src/adapters/claude.ts'
import { aprobar, rutas } from '../src/core/estado.ts'
import { validarPlan } from '../src/core/plan.ts'
import { decidir } from '../src/hooks/guardia.ts'
import { correr } from '../src/supervisor/supervisor.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-home-'))
const raiz = mkdtempSync(join(tmpdir(), 'hlry-g-'))
const regla = { raiz, protegidos: ['tests/a.test.js'] }
const escribir = (file_path: string, extra = {}) => decidir({ ...regla, ...extra }, { tool_name: 'Write', tool_input: { file_path } })
const orden = (command: string) => decidir(regla, { tool_name: 'Bash', tool_input: { command } })

test('la guardia protege comprobaciones, estado y el exterior', () => {
  assert.equal(escribir('src/a.js'), null)
  assert.ok(escribir('tests/a.test.js'))
  assert.ok(escribir('./tests/../tests/a.test.js'))
  assert.ok(escribir('.hlry/plan.json'))
  assert.ok(escribir('.claude/settings.json'))
  assert.ok(escribir(join(raiz, '..', 'otro.txt')))
  assert.ok(escribir('docs/x.md', { archivos: ['src/'] }))
  assert.equal(escribir('src/x.js', { archivos: ['src/'] }), null)
  assert.ok(orden('git push origin main'))
  assert.ok(orden('hlry aprobar .'))
  assert.ok(orden('node "C:/x/src/cli/hlry.ts" aprobar .'))
  assert.ok(orden('echo 1 > tests/a.test.js'))
  assert.equal(orden('node --test tests/a.test.js'), null)
})

test('como hook real bloquea con salida 2 y sin regla no interviene', () => {
  const lanzar = (env: object) =>
    spawnSync(process.execPath, [resolve('src/hooks/guardia.ts')], {
      input: JSON.stringify({ tool_name: 'Edit', tool_input: { file_path: 'tests/a.test.js' } }),
      env: { ...process.env, HLRY_GUARDIA: undefined, ...env },
      encoding: 'utf8',
    })
  assert.equal(lanzar({ HLRY_GUARDIA: JSON.stringify(regla) }).status, 2)
  assert.equal(lanzar({}).status, 0)
})

test('claude recibe la guardia y la lista permitida; no admite permisos totales', () => {
  const args = argumentos({ raiz, prompt: '', minutos: 1, permitidos: ['Bash(node --test *)'] })
  assert.match(args[args.indexOf('--settings') + 1]!, /guardia\.ts/)
  assert.equal(args[args.indexOf('--allowedTools') + 1], 'Bash(node --test *)')
  const malo = validarPlan({ objetivo: 'x', permitidos: ['Bash(*)', 'Bash(git push origin)'], goals: [{ id: 'G', titulo: 'g', tareas: [] }] })
  assert.equal(malo.filter(e => e.startsWith('orden no admitida')).length, 2)
})

test('rama propia, un commit por tarea y lo bloqueado queda apartado', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'hlry-rama-'))
  const git = (...a: string[]) => spawnSync('git', a, { cwd: dir, encoding: 'utf8' }).stdout.trim()
  git('init', '-q', '-b', 'main')
  git('config', 'user.name', 'prueba')
  git('config', 'user.email', 'prueba@localhost')
  git('config', 'core.autocrlf', 'false')
  mkdirSync(rutas(dir).dir)
  const tarea = (id: string) => ({
    id,
    titulo: `crear ${id}`,
    instruccion: id,
    comprobacion: [{ cmd: [process.execPath, '-e', `process.exit(require('fs').readFileSync('${id}.txt','utf8')==='ok'?0:1)`] }],
  })
  writeFileSync(rutas(dir).plan, JSON.stringify({ objetivo: 'x', limites: { intentos: 1 }, git: { rama: 'hlry/prueba' }, goals: [{ id: 'G1', titulo: 'g', tareas: [tarea('a'), tarea('b')] }] }))
  writeFileSync(join(dir, 'LEEME'), 'base')
  git('add', '-A')
  git('commit', '-q', '-m', 'base')
  aprobar(dir)
  const ia: Adaptador = {
    nombre: 'simulada',
    async ejecutar(p) {
      const id = /solo esta\): crear (\w+)/.exec(p.prompt)![1]!
      writeFileSync(join(p.raiz, `${id}.txt`), id === 'a' ? 'ok' : 'mal')
      return { ok: true, texto: 'hecho\nDECISIÓN: usé texto plano\nPREGUNTA: ¿sirve?' }
    },
  }
  assert.equal(await correr({ raiz: dir, adaptador: ia }), 'con_bloqueos')
  assert.equal(git('branch', '--show-current'), 'hlry/prueba')
  assert.equal(git('log', '--format=%s', 'main..HEAD'), 'hlry a: crear a')
  assert.match(git('stash', 'list'), /hlry b bloqueada/)
  assert.equal(git('status', '--porcelain', '--', '.', ':!.hlry'), '')
  assert.match(readFileSync(join(dir, '.hlry/decisiones.md'), 'utf8'), /R-002/)
})

test('un enlace que sale del proyecto no sirve para escribir fuera', () => {
  const base = mkdtempSync(join(tmpdir(), 'hlry-l-'))
  const proyecto = join(base, 'proyecto')
  mkdirSync(proyecto)
  mkdirSync(join(base, 'vecino'))
  symlinkSync(join(base, 'vecino'), join(proyecto, 'enlace'), 'junction')
  const r = { raiz: proyecto, protegidos: [] }
  assert.ok(decidir(r, { tool_name: 'Write', tool_input: { file_path: 'enlace/nuevo.txt' } }))
  assert.equal(decidir(r, { tool_name: 'Write', tool_input: { file_path: 'sub/nuevo.txt' } }), null)
})
