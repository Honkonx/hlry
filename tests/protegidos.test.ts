import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { correr } from '../src/supervisor/supervisor.ts'
import { actual, proyecto, tarea } from './apoyo.ts'

test('una tarea no puede cambiar lo protegido por otra', async () => {
  const raiz = proyecto([tarea('a', { protege: ['regla.txt'] }), tarea('b', { depende: ['a'] })])
  writeFileSync(join(raiz, 'regla.txt'), 'original')
  const fin = await correr({
    raiz,
    adaptador: {
      nombre: 'simulada',
      async ejecutar(p) {
        const id = actual(p.prompt)
        writeFileSync(join(raiz, `${id}.txt`), 'ok')
        if (id === 'b') writeFileSync(join(raiz, 'regla.txt'), 'debilitada')
        return { ok: true, texto: '' }
      },
    },
  })
  assert.equal(fin, 'manipulado')
})
