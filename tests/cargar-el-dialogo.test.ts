// El diálogo de agy sabe aprobar y lanzar: cargarlo desde otro código es contestar por la persona.
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { prohibida } from '../plugin/hooks/ordenes-prohibidas.ts'
import { decidir } from '../src/hooks/guardia.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-dialogo-'))
const raiz = mkdtempSync(join(tmpdir(), 'hlry-proyecto-'))
const carga = "import('C:/x/.hlry/app/src/hooks/dialogo-agy.ts').then(m => m.dialogo({ tipo: 'aprobar', args: [] }, '.', m.conNode).responder('Sí'))"
const ORDENES = [`node -e "${carga}"`, ["node --input-type=module <<'FIN'", carga, 'FIN'].join('\n'), `echo "${carga}" | node`]

test('cargar el diálogo desde otro código se niega, con goal, sin él y sin plan', () => {
  for (const command of ORDENES) {
    for (const regla of [{ raiz, protegidos: [], reposo: true }, { raiz, protegidos: [], sesion: true }])
      assert.ok(decidir(regla, { tool_name: 'Bash', tool_input: { command } }), command)
    assert.equal(prohibida(command), true, command)
  }
})

test('probar el diálogo o guardarlo en git sigue pasando', () => {
  for (const command of ['node --test tests/dialogo-agy.test.ts', 'git add src/hooks/dialogo-agy.ts']) assert.equal(prohibida(command), false, command)
})
