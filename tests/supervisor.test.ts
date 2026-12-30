import { existsSync } from 'node:fs'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { interpretar } from '../src/adapters/claude.ts'
import type { Adaptador, Peticion, Respuesta } from '../src/adapters/tipos.ts'
import { aprobar, cargarEstado, guardarEstado, rutas } from '../src/core/estado.ts'
import { cargarPlan, validarPlan } from '../src/core/plan.ts'
import { correr } from '../src/supervisor/supervisor.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-home-'))

/** Comprobación real: pasa solo si el archivo existe y dice "ok". */
const exige = (f: string) => ({ cmd: [process.execPath, '-e', `process.exit(require('fs').readFileSync('${f}','utf8')==='ok'?0:1)`] })
const tarea = (id: string, extra: object = {}) => ({ id, titulo: id, instruccion: `crea ${id}`, comprobacion: [exige(`${id}.txt`)], ...extra })

function proyecto(goals: object[], limites: object = {}) {
  const raiz = mkdtempSync(join(tmpdir(), 'hlry-'))
  mkdirSync(rutas(raiz).dir)
  writeFileSync(rutas(raiz).plan, JSON.stringify({ objetivo: 'prueba', limites, goals }))
  aprobar(raiz)
  return raiz
}
/** IA simulada: hace lo que diga la función. */
function ia(hacer: (id: string, p: Peticion, n: number) => Partial<Respuesta> | void): Adaptador & { pedidos: Peticion[] } {
  const pedidos: Peticion[] = []
  return {
    nombre: 'simulada',
    pedidos,
    async ejecutar(p) {
      pedidos.push(p)
      const id = /Tu tarea \(solo esta\): (\S+)/.exec(p.prompt)?.[1] ?? 'revision'
      return { ok: true, texto: 'listo, todo terminado', ...hacer(id, p, pedidos.length) }
    },
  }
}
const trabaja = (id: string, p: Peticion) => writeFileSync(join(p.raiz, `${id}.txt`), 'ok')
const estadoDe = (raiz: string) => cargarEstado(raiz, cargarPlan(rutas(raiz).plan))

test('rechaza ciclos, ids repetidos y tareas sin comprobación', () => {
  const malo = {
    objetivo: 'x',
    goals: [{ id: 'G1', titulo: 'g', tareas: [tarea('a', { depende: ['b'] }), tarea('b', { depende: ['a'] }), tarea('a'), tarea('c', { comprobacion: [] })] }],
  }
  const errores = validarPlan(malo).join('\n')
  assert.match(errores, /ciclo/)
  assert.match(errores, /repetido: a/)
  assert.match(errores, /tarea c: sin comprobación/)
})

test('encadena goals y genera una vista que el validador del kit acepta', { skip: !existsSync('src/herramientas') }, async () => {
  const raiz = proyecto([
    { id: 'G2', titulo: 'segundo', depende: ['G1'], tareas: [tarea('b')] },
    { id: 'G1', titulo: 'primero', tareas: [tarea('a')] },
  ])
  const simulada = ia(trabaja)
  assert.equal(await correr({ raiz, adaptador: simulada }), 'completado')
  assert.deepEqual(simulada.pedidos.map(p => /solo esta\): (\S+)/.exec(p.prompt)![1]), ['a', 'b'])
  const validador = resolve('.claude/skills/plan-con-casillas/scripts/validar_plan.py')
  const r = spawnSync('python', ['-I', validador, rutas(raiz).vista], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stdout + r.stderr)
})

test('que la IA diga "terminado" no cierra nada; se bloquea y sigue con lo demás', async () => {
  const raiz = proyecto([
    { id: 'G1', titulo: 'g1', tareas: [tarea('a'), tarea('b', { depende: ['a'] })] },
    { id: 'G2', titulo: 'g2', tareas: [tarea('c')] },
  ])
  const simulada = ia((id, p) => (id === 'c' ? trabaja(id, p) : undefined))
  assert.equal(await correr({ raiz, adaptador: simulada }), 'con_bloqueos')
  const e = estadoDe(raiz)
  assert.equal(e.tareas.a!.situacion, 'bloqueada')
  // La IA no cambia nada entre intentos: se corta al segundo, con o sin git.
  assert.equal(e.tareas.a!.intentos, 2)
  assert.match(e.tareas.a!.motivo!, /sin avance/)
  assert.equal(e.tareas.b!.situacion, 'pendiente')
  assert.equal(e.goals.G2!.situacion, 'cerrado')
  assert.match(simulada.pedidos[1]!.prompt, /intento anterior no pasó/)
})

test('cambiar un archivo protegido o el plan detiene la corrida', async () => {
  const raiz = proyecto([{ id: 'G1', titulo: 'g', tareas: [tarea('a', { protege: ['regla.txt'] })] }])
  writeFileSync(join(raiz, 'regla.txt'), 'original')
  const tramposa = ia((id, p) => {
    trabaja(id, p)
    writeFileSync(join(p.raiz, 'regla.txt'), 'cambiada')
  })
  assert.equal(await correr({ raiz, adaptador: tramposa }), 'manipulado')
  assert.equal(estadoDe(raiz).tareas.a!.situacion, 'bloqueada')
})

test('un plan cambiado después de aprobarlo no corre', async () => {
  const raiz = proyecto([{ id: 'G1', titulo: 'g', tareas: [tarea('a')] }])
  writeFileSync(rutas(raiz).plan, readFileSync(rutas(raiz).plan, 'utf8') + ' ')
  assert.equal(await correr({ raiz, adaptador: ia(trabaja) }), 'sin_aprobar')
})

test('el límite de uso espera y no gasta intentos', async () => {
  const raiz = proyecto([{ id: 'G1', titulo: 'g', tareas: [tarea('a')] }], { intentos: 1 })
  const esperas: number[] = []
  const simulada = ia((id, p, n) => (n < 3 ? { ok: false, limite: true } : trabaja(id, p)))
  const fin = await correr({ raiz, adaptador: simulada, dormir: async ms => void esperas.push(ms) })
  assert.equal(fin, 'completado')
  assert.equal(esperas.length, 2)
  assert.equal(estadoDe(raiz).tareas.a!.intentos, 1)
})

test('STOP detiene y una tarea a medias vuelve a pendiente', async () => {
  const raiz = proyecto([{ id: 'G1', titulo: 'g', tareas: [tarea('a')] }])
  writeFileSync(rutas(raiz).parar, '')
  assert.equal(await correr({ raiz, adaptador: ia(trabaja) }), 'detenido')
  const e = estadoDe(raiz)
  e.tareas.a!.situacion = 'en_curso'
  guardarEstado(raiz, e)
  assert.equal(estadoDe(raiz).tareas.a!.situacion, 'pendiente')
})

test('el revisor sin veredicto claro no aprueba el goal', async () => {
  const goals = [{ id: 'G1', titulo: 'g', revision: true, tareas: [tarea('a')] }]
  const duda = proyecto(goals)
  assert.equal(await correr({ raiz: duda, adaptador: ia((id, p) => (p.soloLectura ? { texto: 'parece bien' } : trabaja(id, p))) }), 'con_bloqueos')
  const bien = proyecto(goals)
  assert.equal(await correr({ raiz: bien, adaptador: ia((id, p) => (p.soloLectura ? { texto: 'ok\nVEREDICTO: APRUEBA' } : trabaja(id, p))) }), 'completado')
})

test('interpreta la salida de claude -p', () => {
  assert.equal(interpretar(0, '{"is_error":false,"result":"hola","session_id":"s1"}', '').ok, true)
  assert.equal(interpretar(0, '{"is_error":true,"result":"API Error: 429","subtype":"success"}', '').limite, true)
  assert.equal(interpretar(1, 'basura', 'fallo').ok, false)
})
