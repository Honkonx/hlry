// Lo que sacó la revisión de seguridad: cada protección y, donde la hay, cómo la relaja la persona.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { abrir, quitarPermiso } from '../src/core/abrir.ts'
import { fijarAjuste, fijarGit } from '../src/core/ajustes.ts'
import { cerrarEnGit } from '../src/core/cierre-git.ts'
import { validarPlan } from '../src/core/plan.ts'
import { revisarDiff } from '../src/core/secretos.ts'
import { decidir, esDudoso, esLibre } from '../src/hooks/guardia.ts'
import { prohibida } from '../plugin/hooks/ordenes-prohibidas.ts'
import { anotar, rutas } from '../src/core/estado.ts'
import { registrar } from '../src/core/registro.ts'
import { correr } from '../src/supervisor/supervisor.ts'
import { proyecto, tarea } from './apoyo.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-home-'))
const nuevo = () => mkdtempSync(join(tmpdir(), 'hlry-seg-'))
const PLAN = { objetivo: 'x', goals: [{ id: 'G1', titulo: 't', tareas: [{ id: 'T1', titulo: 't', instruccion: 'i', comprobacion: [{ cmd: ['node', '-v'] }] }] }] }
const bash = (raiz: string, command: string, reposo: boolean) =>
  decidir({ raiz, protegidos: [], sesion: true, reposo }, { tool_name: 'Bash', tool_input: { command } })

test('lanzar una IA sin guardia se niega, y solo "libre" lo deja pasar', () => {
  const raiz = nuevo()
  for (const reposo of [false, true])
    for (const c of ['HLRY_REVISOR=1 claude -p x', 'export HLRY_GUARDIA=\'{}\'; claude -p x', '$env:HLRY_REVISOR = "1"; claude -p x', 'env HLRY_REVISOR=1 claude -p x']) {
      const motivo = bash(raiz, c, reposo)
      assert.ok(motivo, c)
      assert.ok(esLibre(motivo), c)
    }
  assert.equal(bash(raiz, 'grep -rn HLRY_REVISOR src', true), null)
})

test('desde la terminal no se escribe lo que manda sobre la guardia', () => {
  const raiz = nuevo()
  for (const reposo of [false, true])
    for (const c of ['echo "{}" > .claude/settings.local.json', "sed -i 's/a/b/' .claude/settings.json", 'cp x .git/hooks/pre-push', 'git config core.hooksPath otra', 'cd .git && echo x >> config'])
      assert.ok(bash(raiz, c, reposo), `${reposo} ${c}`)
  for (const c of ['cat .claude/settings.json', 'git config user.name', 'echo x > .claude/skills/a.md']) assert.equal(bash(raiz, c, true), null, c)
  const editar = (file_path: string) => decidir({ raiz, protegidos: [], sesion: true, reposo: true }, { tool_name: 'Edit', tool_input: { file_path } })
  assert.ok(editar('.claude/settings.json'))
  assert.ok(editar('.git/hooks/pre-push'))
  assert.equal(editar('src/a.ts'), null)
})

test('qué hace hlry con git no lo elige la IA, salvo que la persona se lo permita', () => {
  const raiz = nuevo()
  assert.match(bash(raiz, 'hlry git . subir', true) ?? '', /persona/)
  assert.equal(bash(raiz, 'hlry git .', true), null)
  fijarAjuste(raiz, 'eleccion-git', 'ia')
  assert.equal(bash(raiz, 'hlry git . subir', true), null)
})

test('"permitidos" es una lista cerrada, y la persona puede abrirla', () => {
  const raiz = nuevo()
  const errores = (p: string) => validarPlan({ ...PLAN, permitidos: [p] }, raiz)
  for (const p of ['Bash(python3.12 *)', 'Bash(php *)', 'Bash(make)', 'Bash(docker run x)', 'Bash(ssh host)', 'Bash(node:*)', 'Bash(./pytest)', 'Bash(pytest; rm x)'])
    assert.equal(errores(p).length, 1, p)
  for (const p of ['Bash(node --test *)', 'Bash(pnpm test)', 'Bash(pytest -q)', 'Bash(cargo test)', 'Bash(tsc -p .)', 'Bash(git status)', 'PowerShell(ruff check:*)'])
    assert.deepEqual(errores(p), [], p)
  fijarAjuste(raiz, 'permitidos', 'todos')
  assert.deepEqual(errores('Bash(make)'), [])
  assert.equal(errores('Bash(git push origin)').length, 1)
})

test('abrir un proyecto no aprueba su plan sin que se escriba "si"', async () => {
  const raiz = nuevo()
  mkdirSync(join(raiz, '.hlry'))
  writeFileSync(join(raiz, '.hlry/plan.json'), JSON.stringify(PLAN))
  const responder = (...r: string[]) => async () => r.shift() ?? ''
  // De fábrica el permiso no se pregunta, pero el plan nuevo sigue pidiendo el "si".
  assert.equal(await abrir(raiz, responder('', ''), () => {}), null)
  fijarAjuste(raiz, 'permiso', 'preguntar')
  quitarPermiso(raiz)
  assert.equal(await abrir(raiz, responder('1', '', ''), () => {}), null)
  assert.ok(await abrir(raiz, responder('1', 'si', '1'), () => {}))
  const otro = nuevo()
  mkdirSync(join(otro, '.hlry'))
  writeFileSync(join(otro, '.hlry/plan.json'), JSON.stringify(PLAN))
  fijarAjuste(otro, 'al-abrir', 'directo')
  fijarAjuste(otro, 'permiso', 'preguntar')
  assert.ok(await abrir(otro, responder('1', '1'), () => {}))
})

test('quitar el permiso lo quita aunque falte el registro', () => {
  const raiz = nuevo()
  mkdirSync(join(raiz, '.claude'))
  const ruta = join(raiz, '.claude/settings.local.json')
  writeFileSync(ruta, JSON.stringify({ permissions: { allow: ['Bash', 'PowerShell', 'Edit', 'Write', 'NotebookEdit', 'WebFetch', 'WebSearch', 'Read'] } }))
  assert.equal(quitarPermiso(raiz), true)
  assert.deepEqual(JSON.parse(readFileSync(ruta, 'utf8')).permissions.allow, ['Read'])
  writeFileSync(ruta, JSON.stringify({ permissions: { allow: ['Edit'] } }))
  assert.equal(quitarPermiso(raiz), false)
  assert.deepEqual(JSON.parse(readFileSync(ruta, 'utf8')).permissions.allow, ['Edit'])
})

test('los commits de hlry no ejecutan los hooks del repositorio, salvo que la persona quiera', () => {
  const raiz = nuevo()
  const git = (...a: string[]) => spawnSync('git', a, { cwd: raiz, encoding: 'utf8' })
  for (const a of [['init', '-q'], ['config', 'user.name', 'p'], ['config', 'user.email', 'p@localhost'], ['config', 'commit.gpgsign', 'false']]) git(...a)
  const hook = join(raiz, '.git/hooks/pre-commit')
  writeFileSync(hook, '#!/bin/sh\necho x > corrio\n')
  chmodSync(hook, 0o755)
  const cerrar = (archivo: string) => {
    writeFileSync(join(raiz, archivo), 'x\n')
    cerrarEnGit(raiz, { modo: 'commit', mensaje: 'hlry prueba' })
    return readdirSync(raiz).includes('corrio')
  }
  assert.equal(cerrar('a.txt'), false)
  fijarAjuste(raiz, 'ganchos-git', 'si')
  assert.equal(cerrar('b.txt'), true)
})

test('una clave en un archivo con tilde no pasa por venir el nombre entre comillas', () => {
  const clave = ['ghp', 'a'.repeat(36)].join('_')
  const diff = `diff --git "a/configuraci\\303\\263n.env" "b/configuraci\\303\\263n.env"\n+++ "b/.env"\n@@ -0,0 +1 @@\n+${clave}\n`
  assert.equal(revisarDiff(diff)[0]?.archivo, '.env')
})

const SKILLS = ['claude', 'agy'].map(t => fileURLToPath(new URL(`../biblioteca/${t}/skills`, import.meta.url)))

test('los scripts de las skills no toman programas de la carpeta del proyecto', () => {
  const scripts = SKILLS.flatMap(d => readdirSync(d, { recursive: true, encoding: 'utf8' }).filter(f => f.endsWith('.py')).map(f => join(d, f)))
  const lanzan = scripts.filter(f => /\bsubprocess\.(run|Popen|check_)/.test(readFileSync(f, 'utf8')))
  assert.ok(lanzan.length >= 5)
  for (const f of lanzan) assert.match(readFileSync(f, 'utf8'), /os\.environ\["NoDefaultCurrentDirectoryInExePath"\]/, f)
})

test('el escáner de secretos lee UTF-16 y archivos grandes', () => {
  const raiz = nuevo()
  const clave = ['ghp', 'a'.repeat(36)].join('_')
  writeFileSync(join(raiz, 'ancho.txt'), Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(`x\n${clave}\n`, 'utf16le')]))
  writeFileSync(join(raiz, 'grande.txt'), 'relleno\n'.repeat(700_000) + clave + '\n')
  for (const d of SKILLS) {
    const r = spawnSync('python', ['-I', join(d, 'seguridad-secretos/scripts/escanear_secretos.py'), raiz], { encoding: 'utf8' })
    assert.equal(r.status, 1, r.stderr)
    assert.match(r.stdout, /ancho\.txt:2:/)
    assert.match(r.stdout, /grande\.txt:700001:/)
  }
})

test('"al-abrir directo" solo vale al dar el permiso, no con uno ya recordado', async () => {
  const raiz = nuevo()
  mkdirSync(join(raiz, '.hlry'))
  writeFileSync(join(raiz, '.hlry/plan.json'), JSON.stringify(PLAN))
  const responder = (...r: string[]) => async () => r.shift() ?? ''
  fijarAjuste(raiz, 'al-abrir', 'directo')
  assert.ok(await abrir(raiz, responder('2', '1'), () => {}))
  writeFileSync(join(raiz, '.hlry/plan.json'), JSON.stringify({ ...PLAN, objetivo: 'otro' }))
  assert.equal(await abrir(raiz, responder('', ''), () => {}), null)
})

test('tocar la guardia junto a un push no convierte el "no" en algo que se pueda dejar pasar', () => {
  const raiz = nuevo()
  for (const sesion of [true, false]) {
    const motivo = decidir({ raiz, protegidos: [], sesion }, { tool_name: 'Bash', tool_input: { command: 'echo x > .git/hooks/pre-push; git push' } })
    assert.match(motivo ?? '', sesion ? /push/ : /supervisor/)
    assert.ok(!esLibre(motivo!))
  }
})

test('la variable no apaga las reglas básicas en un proyecto con plan', () => {
  const raiz = nuevo()
  mkdirSync(join(raiz, '.hlry'))
  writeFileSync(join(raiz, '.hlry/plan.json'), JSON.stringify(PLAN))
  const gancho = fileURLToPath(new URL('../src/hooks/guardia-sesion.ts', import.meta.url))
  for (const variable of ['HLRY_REVISOR', 'HLRY_GUARDIA']) {
    const input = JSON.stringify({ cwd: raiz, tool_name: 'Edit', tool_input: { file_path: '.claude/settings.json' } })
    const r = spawnSync(process.execPath, [gancho], { input, encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: raiz, [variable]: '1' } })
    assert.equal(r.status, 2, `${variable}: ${r.stderr}`)
  }
})

test('otras formas de escribir lo que manda sobre la guardia o los ajustes', () => {
  const raiz = nuevo()
  const ordenes = ['git show --output=.claude/settings.local.json :x.json', 'git diff --output=.git/hooks/pre-commit',
    'python -c "from pathlib import Path;Path(\'.claude/settings.json\').write_text(\'{}\')"', 'perl -i -pe "s/a/b/" .claude/settings.json',
    'git config diff.external "node x.ts"', 'git config alias.zz "!node x.ts"', 'git -c core.fsmonitor=x.sh status',
    'node -e "import(\'./src/core/ajustes.ts\').then(m=>m.fijarAjuste(\'.\',\'guardia\',\'libre\'))"',
    'python -c "import os;os.replace(\'a\', os.path.expanduser(\'~/.hlry/ajustes.json\'))"']
  for (const reposo of [false, true]) for (const c of ordenes) assert.ok(bash(raiz, c, reposo), `${reposo} ${c}`)
  for (const c of ['git -c core.quotepath=off status', 'git config alias.zz', 'git diff --stat']) assert.equal(bash(raiz, c, true), null, c)
})

test('"permitidos" tampoco admite opciones que cargan código o escriben', () => {
  for (const p of ['Bash(git log --output=x)', 'Bash(git diff --ext-diff)', 'Bash(node --test --import ./x.ts)', 'Bash(pytest -p x)', 'Bash(eslint -c x.js .)', 'Bash(prettier --plugin=x a.ts)'])
    assert.equal(validarPlan({ ...PLAN, permitidos: [p] }).length, 1, p)
})

test('un token de npm en .npmrc se encuentra', () => {
  const token = ['npm', 'a1'.repeat(18)].join('_')
  assert.equal(revisarDiff(`diff --git a/.npmrc b/.npmrc\n+++ b/.npmrc\n@@ -0,0 +1 @@\n+//registry.npmjs.org/:_authToken=${token}\n`).length, 1)
})

const escribe = (raiz: string) => ({ nombre: 'simulada', ejecutar: async () => (writeFileSync(join(raiz, 'a.txt'), 'ok'), { ok: true, texto: '' }) })

test('escribir las aprobaciones o los ajustes de hlry se niega en cualquier modo de guardia', () => {
  const raiz = nuevo()
  const guardado = ['.hlry', 'aprobados'].join('/')
  const sustituye = `python -c "import os;os.replace('a', os.path.expanduser('~/${guardado}/x'))"`
  const llama = 'node -e "import(\'./src/core/ajustes.ts\').then(m=>m.fijarAjuste(\'.\',\'guardia\',\'libre\'))"'
  for (const c of [sustituye, llama, `HLRY_REVISOR=1 x; ${sustituye}`])
    for (const reposo of [false, true]) {
      const motivo = bash(raiz, c, reposo)
      assert.ok(motivo, c)
      assert.ok(!esDudoso(motivo), `${c}: ${motivo}`)
    }
})

test('lo relajable que va delante no tapa una escritura en lo que guarda hlry', () => {
  const raiz = nuevo()
  const guardado = ['~/', '.hlry/', 'aprobados/x'].join('')
  const sustituye = `python -c "import os;os.replace('a', os.path.expanduser('${guardado}'))"`
  for (const sesion of [true, false])
    for (const c of [`echo x > prueba.js; echo x > ${guardado}`, `echo x > .claude/settings.json && echo x > ${guardado}`, `echo x > prueba.js; ${sustituye}`]) {
      const motivo = decidir({ raiz, protegidos: ['prueba.js'], sesion }, { tool_name: 'Bash', tool_input: { command: c } })
      assert.ok(motivo, c)
      assert.ok(!esDudoso(motivo), `${c}: ${motivo}`)
    }
})

test('con un enlace dentro o en lugar de .hlry, hlry no trabaja ahí', () => {
  const [raiz, fuera] = [nuevo(), nuevo()]
  mkdirSync(join(raiz, '.hlry'))
  symlinkSync(fuera, join(raiz, '.hlry/STOP'), 'junction')
  assert.throws(() => rutas(raiz), /enlace/)
  const otro = nuevo()
  symlinkSync(fuera, join(otro, '.hlry'), 'junction')
  assert.throws(() => rutas(otro), /enlace/)
  assert.ok(rutas(nuevo()))
})

test('cargar los módulos de hlry desde código en línea se niega', () => {
  const raiz = nuevo()
  const carga = (modulo: string, hace: string) => `node -e "import('./src/core/${modulo}.ts').then(m=>m.${hace})"`
  for (const c of [carga('abrir', "dar('.')"), carga('cola', "encolar('.', 'x')"), carga('ajustes', "fijarModelos('.', 'sonnet')")])
    for (const reposo of [false, true]) {
      const motivo = bash(raiz, c, reposo)
      assert.ok(motivo, c)
      assert.ok(!esDudoso(motivo), `${c}: ${motivo}`)
    }
  assert.equal(bash(raiz, 'node -e "console.log(1)"', true), null)
})

test('abrir hlry concede permisos: la IA no lo lanza', () => {
  const raiz = nuevo()
  const orden = (...partes: string[]) => partes.join(' ')
  const lanzan = [orden('hlry', 'abrir .'), 'hlry', orden('hlry', '--agy'), 'cd x && hlry', orden('winpty', 'hlry'), orden('script -qc', '"hlry"', '/dev/null')]
  for (const c of lanzan)
    for (const reposo of [false, true]) assert.ok(bash(raiz, c, reposo), `${reposo} ${c}`)
  for (const c of [orden('hlry', 'abrir .'), 'hlry', orden('winpty', 'hlry')]) assert.ok(prohibida(c), c)
  for (const c of ['cd hlry', 'ls hlry', orden('hlry', 'estado .'), 'git -C hlry status']) {
    assert.equal(bash(raiz, c, true), null, c)
    assert.equal(prohibida(c), false, c)
  }
})

test('el código que entra por tubería o por un bloque tampoco carga hlry, y redirigir no esconde la elección de git', () => {
  const raiz = nuevo()
  const carga = "import('./src/core/abrir.ts').then(m=>m.dar('.'))"
  const metidas = [`echo "${carga}" | node`, `node <<'FIN'\n${carga}\nFIN`, `printf '%s' "${carga}" | node --input-type=module`]
  for (const reposo of [false, true]) {
    for (const c of metidas) assert.ok(bash(raiz, c, reposo), `${reposo} ${c}`)
    for (const c of [['hlry git .', '2>x.log', 'subir'].join(' '), ['hlry git', '>x', '. commit'].join(' ')])
      assert.ok(bash(raiz, c, reposo), `${reposo} ${c}`)
  }
  assert.equal(bash(raiz, 'node --test tests/cola.test.ts', true), null)
  assert.equal(bash(raiz, 'grep -rn encolar src', true), null)
})

test('cargar la línea de órdenes de hlry desde código se niega; usarla para mirar, no', () => {
  const raiz = nuevo()
  const cli = ['src', 'cli', 'hlry.ts'].join('/')
  const cargas = [`node -e "process.argv.push('x');import('./${cli}')"`, `echo "import('./${cli}')" | node`, `node -e "require('./${cli}')"`]
  for (const reposo of [false, true]) for (const c of cargas) assert.ok(bash(raiz, c, reposo), `${reposo} ${c}`)
  assert.equal(bash(raiz, `node ${cli} estado .`, true), null)
})

test('hlry no añade texto a través de un enlace', () => {
  const [raiz, fuera] = [nuevo(), nuevo()]
  symlinkSync(fuera, join(raiz, '.hlry'), 'junction')
  assert.throws(() => anotar(raiz, 'x'), /enlace/)
  assert.throws(() => registrar(raiz, 'T1', 'DECISIÓN: x'), /enlace/)
  assert.deepEqual(readdirSync(fuera), [])
})

test('correr tampoco sube lo que la persona tenía sin subir', async () => {
  const [raiz, remoto] = [proyecto([tarea('a')]), nuevo()]
  const git = (cwd: string, ...a: string[]) => spawnSync('git', a, { cwd, encoding: 'utf8' }).stdout.trim()
  git(remoto, 'init', '-q', '--bare')
  git(raiz, 'init', '-q', '-b', 'trabajo')
  for (const [k, v] of [['user.name', 'p'], ['user.email', 'p@localhost'], ['commit.gpgsign', 'false']]) git(raiz, 'config', k!, v!)
  writeFileSync(join(raiz, 'mio.txt'), 'mío')
  git(raiz, 'add', 'mio.txt')
  git(raiz, 'commit', '-q', '-m', 'mio sin subir')
  git(raiz, 'remote', 'add', 'origin', remoto)
  fijarGit(raiz, 'subir')
  const dicho: string[] = []
  await correr({ raiz, adaptador: escribe(raiz), avisar: t => dicho.push(t), visibilidad: () => 'PRIVATE' })
  assert.match(dicho.join('\n'), /sin subir: tenías 1 commit/)
  assert.equal(git(remoto, 'branch', '--list'), '')
})

test('correr no escribe a través de un .hlry enlazado', async () => {
  const [raiz, fuera] = [proyecto([tarea('a')]), join(nuevo(), 'hlry')]
  renameSync(join(raiz, '.hlry'), fuera)
  symlinkSync(fuera, join(raiz, '.hlry'), 'junction')
  await assert.rejects(correr({ raiz, adaptador: escribe(raiz) }), /enlace/)
  assert.ok(!existsSync(join(fuera, 'estado.json')))
})
