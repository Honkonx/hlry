// Cada plan deja su copia en .hlry/archivo/, y al aprobar uno con otro objetivo lo
// que era del anterior se va con él: nada se pierde ni se mezcla. No borra el plan actual.
import { createHash } from 'node:crypto'
import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { huella, rutaPersonal, rutas } from './estado.ts'

// Lo que produce una corrida; el plan, la definición y el mapa se copian, no se mueven.
const DE_LA_CORRIDA = ['estado.json', 'informe.md', 'resumen.md', 'revisiones', 'goals', 'decisiones.md', 'preguntas.md', 'diario.jsonl']
const DEL_PLAN = ['plan.json', 'definicion.md', 'mapa.json']

const marca = (raiz: string) => createHash('sha256').update(String(JSON.parse(readFileSync(rutas(raiz).plan, 'utf8')).objetivo ?? '')).digest('hex').slice(0, 8)
const carpeta = (raiz: string, m: string) => join(rutas(raiz).dir, 'archivo', `plan-${m}`)
const esEnlace = (ruta: string) => existsSync(ruta) && lstatSync(ruta).isSymbolicLink()
// Nunca se escribe a través de un enlace traído por el proyecto.
const seguro = (raiz: string, m: string) => ![rutas(raiz).dir, join(rutas(raiz).dir, 'archivo'), carpeta(raiz, m)].some(esEnlace)

/** Copia el plan actual y lo que lleve hecho. */
export function guardarCopia(raiz: string): void {
  const m = marca(raiz)
  if (!seguro(raiz, m)) return
  mkdirSync(carpeta(raiz, m), { recursive: true })
  for (const nombre of [...DEL_PLAN, ...DE_LA_CORRIDA]) {
    const origen = join(rutas(raiz).dir, nombre)
    if (existsSync(origen) && !esEnlace(origen)) cpSync(origen, join(carpeta(raiz, m), nombre), { recursive: true, force: true })
  }
}

/** Al aprobar: si el plan es otro, lo de la corrida anterior pasa a su carpeta. */
export function relevo(raiz: string): void {
  const dicho = `${rutaPersonal(raiz, 'aprobados')}.objetivo`
  const antes = existsSync(dicho) ? readFileSync(dicho, 'utf8').trim() : ''
  const ahora = marca(raiz)
  if (/^[0-9a-f]{8}$/.test(antes) && antes !== ahora && seguro(raiz, antes)) {
    const destino = carpeta(raiz, antes)
    mkdirSync(destino, { recursive: true })
    // Lo ya comprobado de este plan (al aprobarlo) se queda en el diario.
    const diario = rutas(raiz).diario
    const lineas = existsSync(diario) && !esEnlace(diario) ? readFileSync(diario, 'utf8').split('\n').filter(Boolean) : []
    const suyas = lineas.filter(l => l.includes(`"plan":"${huella(rutas(raiz).plan)}"`))
    for (const nombre of DE_LA_CORRIDA) {
      const origen = join(rutas(raiz).dir, nombre)
      if (!existsSync(origen) || esEnlace(origen)) continue
      rmSync(join(destino, nombre), { recursive: true, force: true })
      renameSync(origen, join(destino, nombre))
    }
    if (suyas.length) writeFileSync(diario, suyas.join('\n') + '\n')
    for (const tipo of ['estados', 'vigilancias'] as const) rmSync(rutaPersonal(raiz, tipo), { force: true })
  }
  writeFileSync(dicho, ahora + '\n', { mode: 0o600 })
  guardarCopia(raiz)
}
