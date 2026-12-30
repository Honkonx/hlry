import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { aprobar, rutas } from '../src/core/estado.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-home-'))

/** Tarea cuya comprobación pasa cuando existe el archivo con su id y contiene "ok". */
export const tarea = (id: string, extra: object = {}) => ({
  id,
  titulo: id,
  instruccion: id,
  comprobacion: [{ cmd: [process.execPath, '-e', `process.exit(require('fs').readFileSync('${id}.txt','utf8')==='ok'?0:1)`] }],
  ...extra,
})

export function proyecto(tareas: object[], limites: object = {}) {
  const raiz = mkdtempSync(join(tmpdir(), 'hlry-m-'))
  mkdirSync(rutas(raiz).dir)
  writeFileSync(rutas(raiz).plan, JSON.stringify({ objetivo: 'x', limites, goals: [{ id: 'G', titulo: 'g', tareas }] }))
  aprobar(raiz)
  return raiz
}

export const actual = (prompt: string) => /solo esta\): (\S+)/.exec(prompt)![1]!
