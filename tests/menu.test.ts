// La ventana de ajustes: la persona elige un nivel y para quién se guarda.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { join } from 'node:path'
import { test } from 'node:test'
import { ajuste } from '../src/core/ajustes.ts'
import { proyecto, tarea } from './apoyo.ts'

const cli = join(import.meta.dirname, '..', 'src', 'cli', 'hlry.ts')

/** Contesta cada pregunta cuando aparece, como lo haría una persona. */
function teclear(raiz: string, respuestas: [RegExp, string][]): Promise<number | null> {
  const terminal = 'data:text/javascript,process.stdin.isTTY=true'
  const hijo = spawn(process.execPath, ['--import', terminal, cli, 'config', raiz], { stdio: ['pipe', 'pipe', 'inherit'], timeout: 30_000 })
  let visto = ''
  hijo.stdout.on('data', trozo => {
    visto += trozo
    const [pregunta, dicho] = respuestas[0] ?? []
    if (pregunta?.test(visto)) {
      respuestas.shift()
      visto = ''
      hijo.stdin.write(`${dicho}\n`)
    }
  })
  return new Promise(listo => hijo.on('close', listo))
}

test('desde la ventana se guarda para todos y se elige un nivel', async () => {
  const raiz = proyecto([tarea('A')])
  const salida = await teclear(raiz, [
    [/Número o letra/, 'g'],
    [/de todos tus proyectos[\s\S]*Número o letra/, '1'],
    [/1\) cuidado/, '1'],
    [/¿Lo activo\?|Número o letra/, ''],
    [/Número o letra/, ''],
  ])
  assert.equal(salida, 0)
  // Poca no lleva aviso, así que se aplica; al ser para todos, lo ve otro proyecto.
  assert.equal(ajuste(proyecto([tarea('B')]), 'encadenar'), 'preguntar')
})
