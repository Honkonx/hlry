// Solo se borra lo de carpetas que ya no existen y los temporales viejos.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { registrarProyecto, rutaPersonal } from '../src/core/estado.ts'
import { limpiar, sobras } from '../src/core/limpiar.ts'

const casa = mkdtempSync(join(tmpdir(), 'hlry-home-'))
process.env.HLRY_HOME = casa

function proyecto() {
  const raiz = mkdtempSync(join(tmpdir(), 'hlry-limpiar-'))
  registrarProyecto(raiz)
  const aprobado = rutaPersonal(raiz, 'aprobados')
  mkdirSync(join(casa, 'aprobados'), { recursive: true })
  writeFileSync(aprobado, 'x')
  writeFileSync(`${aprobado}.goal`, 'x')
  return { raiz, aprobado, registro: rutaPersonal(raiz, 'proyectos') }
}

test('se borra lo del proyecto desaparecido y nada del que sigue', () => {
  const [vivo, ido] = [proyecto(), proyecto()]
  rmSync(ido.raiz, { recursive: true })
  const tmp = join(casa, 'uso.json.1.tmp')
  writeFileSync(tmp, '')
  utimesSync(tmp, new Date(0), new Date(0))
  const nuevo = join(casa, 'uso.json.2.tmp')
  writeFileSync(nuevo, '')

  const hay = sobras()
  assert.equal(hay.carpetas.length, 1)
  assert.equal(existsSync(ido.aprobado), true, 'mirar no borra')
  limpiar(hay.archivos)
  for (const f of [ido.aprobado, `${ido.aprobado}.goal`, ido.registro, tmp]) assert.equal(existsSync(f), false, f)
  for (const f of [vivo.aprobado, `${vivo.aprobado}.goal`, vivo.registro, nuevo]) assert.equal(existsSync(f), true, f)
})
