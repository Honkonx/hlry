import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { rutas } from '../src/core/estado.ts'
import { informe } from '../src/core/informe.ts'
import { registrar } from '../src/core/registro.ts'

test('el informe separa lo comprobado de lo bloqueado y trae decisiones y preguntas', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'hlry-inf-'))
  mkdirSync(rutas(raiz).dir)
  const tarea = (id: string, titulo: string) => ({ id, titulo, instruccion: 'i', comprobacion: [{ cmd: ['node', '-v'] }] })
  writeFileSync(rutas(raiz).plan, JSON.stringify({ objetivo: 'probar el informe', goals: [{ id: 'G1', titulo: 'uno', tareas: [tarea('T1', 'buena'), tarea('T2', 'mala')] }] }))
  writeFileSync(
    rutas(raiz).estado,
    JSON.stringify({
      actualizado: '',
      tareas: { T1: { situacion: 'hecha', intentos: 1, evidencia: 'node -v -> salida 0' }, T2: { situacion: 'bloqueada', intentos: 3, motivo: 'sin avance' } },
      goals: { G1: { situacion: 'bloqueado' } },
    }),
  )
  registrar(raiz, 'T1', 'DECISIÓN: usé JSON\nPREGUNTA: ¿vale así?')
  const texto = informe(raiz)
  assert.match(texto, /probar el informe/)
  const comprobado = texto.indexOf('## Comprobado')
  const bloqueado = texto.indexOf('## Bloqueado')
  assert.ok(comprobado >= 0 && bloqueado > comprobado)
  assert.match(texto.slice(comprobado, bloqueado), /T1 buena.*node -v -> salida 0/)
  assert.match(texto.slice(bloqueado), /T2 mala.*sin avance/)
  assert.match(texto, /usé JSON/)
  assert.match(texto, /¿vale así\?/)
})
