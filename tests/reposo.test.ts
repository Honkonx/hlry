// Proyecto con plan y sin goal en marcha: la IA trabaja con normalidad, pero no
// toca la carpeta personal de hlry ni lanza nada.
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { decidir } from '../src/hooks/guardia.ts'

const casa = mkdtempSync(join(tmpdir(), 'hlry-casa-')).replaceAll('\\', '/')
process.env.HLRY_HOME = casa
const raiz = mkdtempSync(join(tmpdir(), 'hlry-reposo-'))
const regla = { raiz, protegidos: [], sesion: true, reposo: true }
const orden = (command: string, tool_name = 'Bash') => decidir(regla, { tool_name, tool_input: { command } })
const escribir = (file_path: string) => decidir(regla, { tool_name: 'Write', tool_input: { file_path } })

test('sin goal se niega lanzar y tocar lo personal', () => {
  for (const c of ['hlry aprobar .', 'hlry empezar .', 'hlry correr .', 'hlry seguir .', 'hlry reintentar . T1', 'bash -c "hlry aprobar ."', 'hlry $O .',
    `echo x > ${casa}/aprobados/x`, 'rm ~/.hlry/aprobados/x', 'cd ~ && echo x > .hlry/aprobados/x', `cp a ${casa}/vigilancias/x`,
    `node -e "require('fs').writeFileSync(require('os').homedir()+'/.hlry/x','1')"`])
    assert.ok(orden(c), c)
  assert.ok(orden('Set-Content -Path $env:USERPROFILE\\.hlry\\aprobados\\x -Value y', 'PowerShell'))
  assert.ok(escribir(`${casa}/aprobados/x`))
})

test('sin goal se permite lo normal, también planificar y git', () => {
  for (const c of ['git push', 'git commit -m "hlry aprobar"', 'git reset --soft HEAD~1', 'hlry git .', 'hlry validar . --explicar', 'hlry estado .',
    'echo x > .hlry/definicion.md', 'rm -r build', 'node -e "require(\'fs\').writeFileSync(\'a\',\'b\')"', 'grep -rn "hlry empezar" docs', `cat ${casa}/aprobados/x`, 'ls ~/.hlry'])
    assert.equal(orden(c), null, c)
  for (const f of ['.hlry/plan.json', '.hlry/definicion.md', 'src/a.ts', join(homedir(), 'notas.md')]) assert.equal(escribir(f), null, f)
})

test('buscar, leer y anotar en documentos no se confunde con lanzar', () => {
  for (const c of ['rg "hlry correr" docs', 'git grep "hlry correr"', 'grep -rn "hlry correr" docs | head -5', "cat > docs/nota.md <<'FIN'\nhlry correr .\nFIN",
    'git commit -m "$(cat <<\'FIN\'\nExplica hlry correr\nFIN\n)"', 'echo "se guarda en ~/.hlry" >> docs/nota.md', 'hlry proponer . seguir.json'])
    assert.equal(orden(c), null, c)
})

test('lo que parece lectura pero ejecuta se sigue negando', () => {
  for (const c of ['echo hlry aprobar . | bash', "cat <<'FIN' | bash\nhlry aprobar .\nFIN", 'rg --pre "hlry aprobar ." x', 'git grep -O"hlry aprobar ." x', 'echo "$(hlry aprobar .)"',
    "cat > x.sh <<'FIN'\nrm ~/.hlry/aprobados/x\nFIN\nbash x.sh; hlry empezar .", 'echo x > ~/.hlry/aprobados/x'])
    assert.ok(orden(c), c)
})

test('ordenar, etiquetar y apuntar un registro tampoco son lanzar', () => {
  for (const c of ['grep -rn "hlry correr" docs | sort | uniq -c', 'grep -rn "hlry correr" docs | Select-Object -First 3', 'git -C . commit -m "explica hlry correr"',
    'git tag -a v1 -m "hlry seguir"', 'grep -rn "hlry correr" docs > salida.log'])
    assert.equal(orden(c), null, c)
})

test('una orden de lectura que escribe en lo personal se niega', () => {
  for (const c of ['git log -1 --format=x --output=~/.hlry/aprobados/x', 'git diff --output ~/.hlry/aprobados/x', `git show --output="${casa}/aprobados/x"`,
    'find ~/.hlry -delete', 'echo x | sort -o ~/.hlry/aprobados/x', 'echo x | uniq - ~/.hlry/aprobados/x', 'echo x > ~/.hlry/aprobados/x.log'])
    assert.ok(orden(c), c)
})

test('un heredoc o una opción abreviada no esconden una orden', () => {
  for (const c of ["cat x | bash <<'FIN'\nhlry aprobar .\nFIN", "cat x; bash <<'FIN'\nhlry aprobar .\nFIN", 'git commit -m "$(bash <<\'FIN\'\nhlry aprobar .\nFIN\n)"', 'git grep --open="hlry aprobar ." x', 'git grep --open-files-in-p="hlry aprobar ." x'])
    assert.ok(orden(c), c)
  for (const c of ['git commit -m "docs: hlry correr & estado"', 'Get-ChildItem docs | Select-String "hlry correr"'])
    assert.equal(orden(c), null, c)
})

test('con un goal en marcha, --output en una prueba protegida sigue como antes', () => {
  const regla = { raiz: '.', protegidos: ['tests/login.spec.ts'], sesion: true }
  assert.equal(decidir(regla, { tool_name: 'Bash', tool_input: { command: 'npx playwright test tests/login.spec.ts --output=salida' } }), null)
})
