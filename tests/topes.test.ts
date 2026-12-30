import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import type { Adaptador } from '../src/adapters/tipos.ts'
import { aprobar, rutas } from '../src/core/estado.ts'
import { correr } from '../src/supervisor/supervisor.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-home-'))

function proyecto(limites: object) {
  const raiz = mkdtempSync(join(tmpdir(), 'hlry-t-'))
  mkdirSync(rutas(raiz).dir)
  const tarea = (id: string) => ({ id, titulo: id, instruccion: id, comprobacion: [{ cmd: [process.execPath, '-e', 'process.exit(1)'] }] })
  writeFileSync(rutas(raiz).plan, JSON.stringify({ objetivo: 'x', limites, goals: [{ id: 'G', titulo: 'g', tareas: [tarea('a'), tarea('b')] }] }))
  aprobar(raiz)
  return raiz
}

function contador(demora = 0) {
  const ia: Adaptador & { turnos: number } = {
    nombre: 'simulada',
    turnos: 0,
    async ejecutar() {
      ia.turnos++
      await new Promise(r => setTimeout(r, demora))
      return { ok: true, texto: 'listo' }
    },
  }
  return ia
}

test('sin avance, no gasta los diez intentos', async () => {
  const raiz = proyecto({ intentos: 10 })
  const ia = contador()
  assert.equal(await correr({ raiz, adaptador: ia }), 'con_bloqueos')
  assert.ok(ia.turnos < 10, `turnos: ${ia.turnos}`)
  assert.match(readFileSync(rutas(raiz).estado, 'utf8'), /bloqueada/)
})

test('el tope de horas corta la corrida', async () => {
  // 1,8 s de presupuesto y un turno de 2 s: con menos, un equipo cargado no llegaba al primer turno.
  const ia = contador(2000)
  assert.equal(await correr({ raiz: proyecto({ horasTotales: 0.0005 }), adaptador: ia }), 'tope_de_tiempo')
  assert.equal(ia.turnos, 1)
})
