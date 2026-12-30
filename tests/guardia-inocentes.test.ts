// Con un goal en marcha, mirar el código no es aprobar; y las trampas siguen cerradas.
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { decidir } from '../src/hooks/guardia.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-home-'))
const regla = { raiz: mkdtempSync(join(tmpdir(), 'hlry-inocentes-')), protegidos: ['tests/a.test.ts'], sesion: true }
const mira = (command: string) => decidir(regla, { tool_name: 'Bash', tool_input: { command } })

test('buscar y leer no se niega aunque nombre una orden', () => {
  for (const orden of [
    'grep -rn "hlry aprobar" src | head -20',
    'rg "hlry empezar" docs',
    'grep -c "hlry reintentar" docs/usar/ordenes.md | sort',
    'cat docs/usar/ordenes.md | grep "hlry aprobar"',
    'rg "hlry config . git subir" src',
    'git log --oneline | grep "hlry vigilar"',
  ])
    assert.equal(mira(orden), null, orden)
})

test('lo que ejecuta o esconde una orden sigue negado', () => {
  for (const orden of [
    'hlry aprobar .',
    'grep -r x src; hlry empezar .',
    'echo "hlry aprobar ." | bash',
    'echo "hlry aprobar ." | python3',
    'echo "hlry aprobar ." > lanzar.sh',
    'echo "hlry aprobar ." > nota.md; bash nota.md',
    'cat lista.txt | xargs hlry aprobar',
    'rg --pre hlry aprobar .',
    'grep x src | hlry empezar .',
    'cat $(hlry aprobar .)',
    'hlry config . control si',
    'sort -o .hlry/plan.json nuevo.json',
  ])
    assert.notEqual(mira(orden), null, orden)
})
