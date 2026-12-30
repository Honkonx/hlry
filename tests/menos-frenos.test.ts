// En una sesión con goal se frena lo que escribe directamente en un protegido, no lo que
// solo "podría": el resto lo detecta la huella al comprobar.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { decidir } from '../src/hooks/guardia.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-frenos-'))
const raiz = mkdtempSync(join(tmpdir(), 'hlry-proyecto-'))
const goal = { raiz, protegidos: ['tools/comprobar.py'], sesion: true }
const motivo = (command: string) => decidir(goal, { tool_name: 'Bash', tool_input: { command } })

test('lo que un /goal normal haría ya no se niega', () => {
  for (const orden of [
    'echo "$(python tools/comprobar.py)" > salida.txt',
    "cat > notas.txt <<'FIN'\nse revisa con tools/comprobar.py\nFIN",
    `python -c "open('salida.txt','w').write('x')"`,
    `node -e "require('fs').writeFileSync('a.txt','1')"`,
  ])
    assert.equal(motivo(orden), null, orden)
})

test('escribir directamente en lo protegido, en el estado o en la guardia sigue negado', () => {
  for (const orden of [
    'echo 1 > tools/comprobar.py',
    'echo $(date) > tools/comprobar.py',
    'rm tools/comprobar.py',
    'cp nuevo.py tools/comprobar.py',
    'sed -i s/a/b/ tools/comprobar.py',
    `node -e "require('fs').unlinkSync('tools/comprobar.py')"`,
    'rm .hlry/estado.json',
    `python -c "open('.claude/settings.json','w').write('{}')"`,
    `node -e "require('fs').rmSync('.claude',{recursive:true})"`,
  ])
    assert.ok(motivo(orden), orden)
})

test('tampoco quedan cabeceras, "-u usuario:clave" ni una clave cortada por el límite', () => {
  const proyecto = mkdtempSync(join(tmpdir(), 'hlry-registro-'))
  mkdirSync(join(proyecto, '.hlry'))
  writeFileSync(join(proyecto, '.hlry/plan.json'), '{}')
  const env = { ...process.env }
  delete env.HLRY_GUARDIA
  delete env.HLRY_REVISOR
  delete env.CLAUDE_PROJECT_DIR
  const pedir = (command: string) => spawnSync(process.execPath, [resolve('src/hooks/guardia-sesion.ts')], { input: JSON.stringify({ cwd: proyecto, tool_name: 'Bash', tool_input: { command } }), env })
  pedir('hlry aprobar . "Authorization: Bearer abc123def456ghi" -u ana:otraclave99')
  // La clave empieza justo antes del carácter 200.
  pedir(['hlry aprobar .', 'x'.repeat(175), ['ghp', 'ABCDEFGHIJKLMNOP'].join('_')].join(' '))
  const registro = readFileSync(join(proyecto, '.hlry/registro.log'), 'utf8')
  assert.doesNotMatch(registro, /abc123def456ghi|otraclave99|ghp_ABC/)
})

test('el registro guarda la orden que se negó, sin claves', () => {
  const proyecto = mkdtempSync(join(tmpdir(), 'hlry-registro-'))
  mkdirSync(join(proyecto, '.hlry'))
  writeFileSync(join(proyecto, '.hlry/plan.json'), '{}')
  const env = { ...process.env }
  delete env.HLRY_GUARDIA
  delete env.HLRY_REVISOR
  delete env.CLAUDE_PROJECT_DIR
  const command = ['hlry aprobar .', 'token=abcdef123456', 'https://ana:secreto99@ejemplo.test/r'].join(' ')
  spawnSync(process.execPath, [resolve('src/hooks/guardia-sesion.ts')], { input: JSON.stringify({ cwd: proyecto, tool_name: 'Bash', tool_input: { command } }), env })
  const registro = readFileSync(join(proyecto, '.hlry/registro.log'), 'utf8')
  assert.match(registro, /hlry aprobar \./)
  assert.doesNotMatch(registro, /abcdef123456|secreto99/)
})
