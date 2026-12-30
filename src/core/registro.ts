// Decisiones y preguntas que la IA deja en su respuesta, con numeración R-NNN.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { sinEnlace } from './enlaces.ts'

const TIPOS = { DECISIÓN: ['decisiones.md', 'R'], PREGUNTA: ['preguntas.md', 'P'] } as const

export function registrar(raiz: string, tarea: string, texto: string): number {
  let total = 0
  for (const [clave, [archivo, letra]] of Object.entries(TIPOS)) {
    const lineas = [...texto.matchAll(new RegExp(`^\\s*${clave}:\\s*(.+)$`, 'gm'))].map(m => m[1]!.trim())
    if (!lineas.length) continue
    const ruta = join(raiz, '.hlry', archivo)
    sinEnlace(join(raiz, '.hlry'), ruta)
    mkdirSync(join(raiz, '.hlry'), { recursive: true })
    if (!existsSync(ruta)) writeFileSync(ruta, `# ${clave === 'DECISIÓN' ? 'Decisiones delegadas' : 'Preguntas pendientes'}\n\n| Id | Fecha | Tarea | Texto |\n|---|---|---|---|\n`)
    let n = (readFileSync(ruta, 'utf8').match(new RegExp(`^\\| ${letra}-`, 'gm')) ?? []).length
    for (const linea of lineas) {
      appendFileSync(ruta, `| ${letra}-${String(++n).padStart(3, '0')} | ${new Date().toISOString().slice(0, 10)} | ${tarea} | ${linea.replaceAll('|', '\\|')} |\n`)
      total++
    }
  }
  return total
}
