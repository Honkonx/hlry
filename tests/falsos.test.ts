import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { prohibida } from '../plugin/hooks/ordenes-prohibidas.ts'
import { fijarAjuste } from '../src/core/ajustes.ts'
import { aprobar, rutaPersonal } from '../src/core/estado.ts'
import { empezar } from '../src/core/vigilar.ts'
import { decidir, esDudoso } from '../src/hooks/guardia.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-casa-'))

test('en "guardia normal" lo dudoso se pregunta solo sin goal; con goal nada espera', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'hlry-guardia-'))
  mkdirSync(join(raiz, '.hlry'))
  writeFileSync(join(raiz, '.hlry/plan.json'), JSON.stringify({ objetivo: 'o', goals: [{ id: 'G1', titulo: 't', tareas: [{ id: 'T1', titulo: 't', instruccion: 'i', area: 'a', comprobacion: [{ cmd: ['node', '-e', 'process.exit(1)'] }] }] }] }))
  aprobar(raiz)
  empezar(raiz)
  const gancho = fileURLToPath(new URL('../src/hooks/guardia-sesion.ts', import.meta.url))
  const pide = (command: string) => spawnSync(process.execPath, [gancho], { encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: raiz }, input: JSON.stringify({ cwd: raiz, session_id: 's', tool_name: 'Bash', tool_input: { command } }) })
  assert.equal(pide('git push').status, 2)
  fijarAjuste(raiz, 'guardia', 'normal')
  // Con el goal en marcha no hay quien conteste.
  assert.equal(pide('git push').status, 2)
  // Una razón dudosa no tapa a una firme.
  for (const firme of ['hlry aprobar .', 'git push; hlry aprobar .', 'echo x > .hlry/plan.json', 'git push; echo x > .hlry/plan.json', 'git push && hlry config . guardia normal'])
    assert.equal(pide(firme).status, 2, firme)
  // Parado el goal, lo dudoso vuelve a preguntarse.
  rmSync(rutaPersonal(raiz, 'vigilancias'))
  const duda = pide('echo x > .claude/settings.json')
  assert.equal(duda.status, 0, duda.stderr)
  assert.equal(JSON.parse(duda.stdout).hookSpecificOutput.permissionDecision, 'ask')
  const registro = readFileSync(join(raiz, '.hlry/registro.log'), 'utf8')
  assert.match(registro, /la guardia preguntó/)
  assert.match(registro, /la guardia negó/)
})

const goal = { raiz: process.cwd(), protegidos: ['tests/test_planes.py'], sesion: true }
const con = (command: string) => decidir(goal, { tool_name: 'Bash', tool_input: { command } })
const DOC = "cat >> docs/hlry.md <<'EOF'\nUsa hlry aprobar cuando el plan esté. No toques tests/test_planes.py\nEOF"

test('anotar en un documento no es ejecutar lo anotado', () => {
  for (const orden of [DOC, DOC + '\npython -m pytest -q']) {
    assert.equal(prohibida(orden), false, orden)
    assert.equal(con(orden), null, orden)
  }
})

test('nombrar un archivo protegido sin escribirlo no se niega', () => {
  for (const orden of [
    'python -m pytest tests/test_planes.py -q > salida.log',
    'python -m pytest tests/test_planes.py -q 2>&1 | tee salida.log',
    "sed -i 's#tests/test_planes.py#tests/test_mapa.py#' docs/notas.md",
  ]) assert.equal(con(orden), null, orden)
})

test('lo que sí lo toca o lanza sigue negado', () => {
  for (const orden of [
    'echo x > tests/test_planes.py',
    'echo x > "tests/test_planes.py"',
    'python gen.py | tee tests/test_planes.py',
    "sed -i 's#a#b#' tests/test_planes.py",
    "sed -i 's#a#b#w tests/test_planes.py' docs/notas.md",
    'rm tests/test_planes.py > salida.log',
    'X=tests/test_planes.py; echo x > $X',
    "cat > n.md <<'EOF'\nhlry aprobar .\nEOF\nbash n.md",
    "cat > n.md <<'EOF'\nhlry aprobar .\nEOF\n. ./n.md",
    "cat >> docs/a.md <<'EOF'\nnota\nEOF\nhlry aprobar .",
    'echo x | tee salida.log tests/test_planes.py',
    "cat > n.md <<'EOF'\nhlry aprobar .\nEOF\nbash *.md",
    "cat > n.md <<'EOF'\nhlry aprobar .\nEOF\nf=n; bash $f.md",
    "cat > n.md <<'EOF'\nhlry aprobar .\nEOF\nbash N.MD",
  ]) assert.notEqual(con(orden), null, orden)
  assert.equal(prohibida("cat > n.md <<'EOF'\nhlry aprobar .\nEOF\nbash n.md"), true)
  for (const fin of ['bash *.md', 'bash $f.md', 'echo ok & bash n.md', "echo ok & bash n.m''d", 'ls & . ./n.md', 'git status\r\nbash n.md', 'pytest --doctest-glob=*.md', 'pytest -c n.ini', 'find . -name "*.md" -exec sh {} +', 'pytest | sh'])
  {
    const orden = `cat > n.md <<'EOF'\nhlry aprobar .\nEOF\n${fin}`
    assert.equal(prohibida(orden), true, fin)
    assert.notEqual(con(orden), null, fin)
  }
  assert.equal(prohibida('hlry config . guardia normal'), true)
  assert.equal(prohibida('hlry config . guardia estricta'), false)
})

test('solo lo deducido del texto se puede preguntar', () => {
  assert.equal(esDudoso(con('echo x > tests/test_planes.py')!), true)
  assert.equal(esDudoso(con('git push')!), true)
  assert.equal(esDudoso(con('hlry aprobar .')!), false)
  assert.equal(esDudoso(decidir(goal, { tool_name: 'Edit', tool_input: { file_path: 'tests/test_planes.py' } })!), false)
})
