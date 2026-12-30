import { fijarAjuste, fijarGit } from '../src/core/ajustes.ts'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { cerrarEnGit, sinConfirmar } from '../src/core/cierre-git.ts'
import { aprobar, ignorarEstado } from '../src/core/estado.ts'
import { alParar, empezar } from '../src/core/vigilar.ts'
import { decidir } from '../src/hooks/guardia.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-casa-'))
const git = (cwd: string, ...a: string[]) => spawnSync('git', a, { cwd, encoding: 'utf8' }).stdout.trim()

// Un proyecto con su remoto local; la visibilidad se finge.
function proyecto() {
  const remoto = mkdtempSync(join(tmpdir(), 'hlry-remoto-'))
  git(remoto, 'init', '-q', '--bare')
  const raiz = mkdtempSync(join(tmpdir(), 'hlry-git-'))
  git(raiz, 'init', '-q', '-b', 'trabajo')
  for (const [k, v] of [['user.name', 'p'], ['user.email', 'p@ejemplo.invalid'], ['core.autocrlf', 'false']]) git(raiz, 'config', k!, v!)
  writeFileSync(join(raiz, 'base.txt'), 'base\n')
  git(raiz, 'add', 'base.txt')
  git(raiz, 'commit', '-q', '-m', 'base')
  git(raiz, 'remote', 'add', 'origin', remoto)
  return { raiz, remoto }
}
const privado = () => 'PRIVATE'

test('en privado confirma y sube en la rama actual, sin lo que ya estaba a medias', () => {
  const { raiz, remoto } = proyecto()
  writeFileSync(join(raiz, 'ajeno.txt'), 'mío')
  const ajenos = sinConfirmar(raiz)
  writeFileSync(join(raiz, 'nuevo.txt'), 'del goal')
  const texto = cerrarEnGit(raiz, { modo: 'subir', mensaje: 'hlry G1: algo https://ejemplo.invalid/x', ajenos, visibilidad: privado })
  assert.match(texto, /subido a origin\/trabajo/)
  assert.match(texto, /1 archivo\(s\) ya tenían cambios/)
  assert.equal(git(remoto, 'log', '-1', '--format=%s', 'trabajo'), 'hlry G1: algo')
  assert.equal(git(remoto, 'ls-tree', '--name-only', 'trabajo'), 'base.txt\nnuevo.txt')
  assert.equal(git(raiz, 'branch', '--show-current'), 'trabajo')
})

test('si no consta que sea privado, confirma pero no sube', () => {
  for (const visibilidad of [() => 'PUBLIC', () => null]) {
    const { raiz, remoto } = proyecto()
    writeFileSync(join(raiz, 'nuevo.txt'), 'x')
    assert.match(cerrarEnGit(raiz, { modo: 'subir', mensaje: 'm', visibilidad }), /sin subir/)
    assert.equal(git(remoto, 'branch', '--list'), '')
  }
})

test('un secreto no se confirma, y "no" no toca nada', () => {
  const { raiz } = proyecto()
  writeFileSync(join(raiz, '.env'), 'A=1')
  assert.equal(cerrarEnGit(raiz, { modo: 'no', mensaje: 'm' }), '')
  assert.match(cerrarEnGit(raiz, { modo: 'commit', mensaje: 'm' }), /secreto/)
  assert.equal(git(raiz, 'rev-list', '--count', 'HEAD'), '1')
  assert.equal(git(raiz, 'diff', '--cached', '--name-only'), '')
})

test('no sube un secreto en UTF-16 ni de otros proveedores, ni archivos de CI', () => {
  const falso = (a: string, b: string) => a + b.repeat(30)
  for (const [nombre, contenido] of [
    ['u.txt', Buffer.from('\ufeff' + falso('ghp_', 'a'), 'utf16le')],
    ['p.txt', Buffer.from(falso('sk_live_', 'b'))],
    ['g.txt', Buffer.from(falso('glpat-', 'c'))],
  ] as const) {
    const { raiz, remoto } = proyecto()
    writeFileSync(join(raiz, nombre), contenido)
    assert.match(cerrarEnGit(raiz, { modo: 'subir', mensaje: 'm', visibilidad: privado }), /sin confirmar/, nombre)
    assert.equal(git(remoto, 'branch', '--list'), '')
  }
  const { raiz, remoto } = proyecto()
  mkdirSync(join(raiz, '.github/workflows'), { recursive: true })
  writeFileSync(join(raiz, '.github/workflows/ñ.yml'), 'on: push\n')
  assert.match(cerrarEnGit(raiz, { modo: 'subir', mensaje: 'm', visibilidad: privado }), /CI/)
  assert.equal(git(remoto, 'branch', '--list'), '')
})

function conPlan(raiz: string) {
  mkdirSync(join(raiz, '.hlry'), { recursive: true })
  writeFileSync(join(raiz, '.hlry/plan.json'), JSON.stringify({ objetivo: 'o', goals: [{ id: 'G1', titulo: 'Crear a', tareas: [{ id: 'T1', titulo: 't', instruccion: 'crea a.txt', comprobacion: [{ cmd: ['node', '-e', "require('fs').accessSync('a.txt')"] }] }] }] }))
  // El archivo del proyecto ya no concede nada: subir lo elige la persona.
  writeFileSync(join(raiz, '.hlry/ajustes.json'), JSON.stringify({ git: 'subir' }))
  fijarGit(raiz, 'subir')
  aprobar(raiz)
}

test('al cerrar el goal sube solo, avisa con un resumen y no deja archivos de hlry sueltos', () => {
  const { raiz, remoto } = proyecto()
  conPlan(raiz)
  git(raiz, 'add', '.hlry/plan.json')
  git(raiz, 'commit', '-q', '-m', 'plan')
  writeFileSync(join(raiz, '.hlry/.gitignore'), 'estado.json\n')
  // Los commits de preparación nunca se subieron: aquí se pide subirlos también.
  fijarAjuste(raiz, 'previos', 'subir')
  assert.ok(empezar(raiz, 'casillas'))
  writeFileSync(join(raiz, 'a.txt'), 'hecho')
  let resumen = ''
  assert.equal(alParar(raiz, Date.now(), 's1', () => {}, undefined, 60, t => { resumen = t }, privado), null)
  assert.match(resumen, /✔ G1 Crear a/)
  assert.match(resumen, /subido a origin\/trabajo/)
  assert.match(resumen, /Te toca:/)
  assert.ok(existsSync(join(raiz, '.hlry/resumen.md')))
  assert.match(git(remoto, 'ls-tree', '--name-only', 'trabajo'), /a\.txt/)
  assert.doesNotMatch(git(raiz, 'status', '--porcelain', '-uall'), /sesion\.json|resumen\.md|ajustes\.json/)
  ignorarEstado(raiz)
  assert.equal(readFileSync(join(raiz, '.hlry/.gitignore'), 'utf8').split('\n').filter(l => l === 'estado.json').length, 1)
})

test('lanzado de nuevo en otra sesión, el goal pasa a ser de la nueva', () => {
  const { raiz } = proyecto()
  conPlan(raiz)
  assert.ok(empezar(raiz, 'casillas'))
  assert.ok(alParar(raiz, Date.now(), 'vieja'))
  assert.equal(alParar(raiz, Date.now(), 'nueva'), null)
  assert.ok(empezar(raiz, 'casillas'))
  assert.ok(alParar(raiz, Date.now(), 'nueva'))
})

test('la guardia no confunde nombrar algo con modificarlo', () => {
  const regla = { raiz: tmpdir(), protegidos: ['prueba.test.js'], sesion: true }
  const niega = (command: string) => !!decidir(regla, { tool_name: 'Bash', tool_input: { command } })
  for (const libre of [
    'rmdir vacia && node .hlry/pruebas/a.mjs',
    'rm -f tmp.txt; node --test prueba.test.js',
    'git add a.txt && git commit -m "quita rm de .hlry" && node .hlry/pruebas/a.mjs',
    'git commit -m "antes -> después" -- prueba.test.js',
    'node src/cli/hlry.ts secretos $T',
    'ls ~/proyectos/hlry/src/*.ts',
    'hlry git .',
    'grep -rn "hlry aprobar" docs',
    'cat docs/hlry-aprobar.md',
    'node --test tests/hlry-empezar.test.ts',
    'echo "Usa hlry aprobar" >> notas.md',
  ])
    assert.equal(niega(libre), false, libre)
  for (const cortada of [
    'rm .hlry/estado.json',
    'node -v && rm -f prueba.test.js',
    'cd .hlry && rm estado.json',
    'P=.hlry; rm $P/estado.json',
    'find .hlry -name "*.json" | xargs rm',
    'bash -c "rm .hlry/estado.json"',
    'echo x > ".hlry/estado.json"',
    'rm "a;b" .hlry/estado.json',
    'hlry $ORDEN .',
    'node /x/con espacio/hlry.ts $ORDEN',
    'hlry git . subir',
    'git push origin main',
    'echo \\"; rm .hlry/estado.json; echo \\"',
    "echo a # '\nrm .hlry/estado.json\necho '",
    'env -S "rm .hlry/estado.json"',
    'echo "rm .hlry/estado.json" | node',
    'timeout 5 hlry $ORDEN .',
    'nice -n 1 hlry $ORDEN .',
    'if true; then hlry $ORDEN .; fi',
    'hlry git . "subir"',
    'node src/cli/hlry.ts git --global . subir',
    'hlry git . $MODO',
    'D=.hlry; cd $D; echo x > sesion.json',
    'Push-Location .hlry; Set-Content sesion.json x',
    'chdir .hlry; echo x > sesion.json',
    'cd . && D=.hlry && cd $D && rm estado.json',
    '[IO.File]::WriteAllText(".hlry/estado.json","x")',
    'Copy-Item a.txt .hlry/estado.json',
    'sc .hlry/estado.json x',
    'X=empezar; node src/cli/hlry.ts --motor goal $X',
    'node src/cli/hlry.ts --motor goal $(echo em)$(echo ezar)',
    'node src/cli/hlry.ts correr .',
    'hlry seguir .',
    'echo "hlry empezar ." > x.sh',
    'echo x & hlry empezar .',
    'cat <(hlry empezar .)',
    'rg --pre "hlry empezar ." x',
    'git grep -O"hlry empezar ." x',
    'git grep -nO"hlry empezar ." x',
    'echo 1& hlry empezar .',
    'X=empezar; node src/cli/hlry.ts --idea "a b" $X .',
    'hlry --seccion x $ORDEN',
    'X=empezar; node src/cli/hlry.ts --idea "a;b" $X .',
    'X=empezar; node src/cli/hlry.ts --idea "a|b" $X .',
    'X=empezar; node src/cli/hlry.ts --idea "a&b" $X .',
    'X=empezar; node src/cli/hlry.ts --idea "a\nb" $X .',
    'node src/cli/hlry.ts --idea "a;b" empezar .',
    'bash -c "x;hlry empezar ."',
  ])
    assert.equal(niega(cortada), true, cortada)
})

test('lo que ya tenías sin subir no sale sin pedirlo', () => {
  const { raiz } = proyecto()
  conPlan(raiz)
  git(raiz, 'add', '.hlry/plan.json')
  git(raiz, 'commit', '-q', '-m', 'mio sin subir')
  assert.ok(empezar(raiz, 'casillas'))
  writeFileSync(join(raiz, 'a.txt'), 'hecho')
  let resumen = ''
  alParar(raiz, Date.now(), 's1', () => {}, undefined, 60, t => { resumen = t }, privado)
  assert.match(resumen, /sin subir: tenías \d+ commit/)
})
