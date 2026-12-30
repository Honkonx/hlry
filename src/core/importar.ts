// De un plan con casillas escrito a mano a un borrador para hlry. Lo que falte se completa a mano.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { BORRADOR } from './planificar.ts'

type Fila = { titulo: string; criterio: string; hecha: boolean; id?: string }
type Fase = { titulo: string; filas: Fila[] }

export function leerCasillas(texto: string): { objetivo: string; fases: Fase[] } {
  const fases: Fase[] = []
  let objetivo = ''
  let fase: Fase | undefined
  let columnas: string[] = []
  const nueva = (titulo: string) => fases[fases.push({ titulo: titulo.replace(/`?\[[ x~-]\]`?/g, '').trim(), filas: [] }) - 1]!
  const numeradas = new Map<string, Fase>()
  const porNumero = (clave: string) => {
    if (!numeradas.has(clave)) numeradas.set(clave, nueva(clave))
    return numeradas.get(clave)!
  }
  for (const linea of texto.split(/\r?\n/)) {
    const encabezado = linea.match(/^(#{1,3})\s+(.+)$/)
    if (encabezado) {
      if (encabezado[1] === '#') objetivo ||= encabezado[2]!.replace(/^Plan:\s*/i, '').trim()
      else {
        // "Fase F1 — nombre" da título a las filas F1.x.
        const numero = encabezado[2]!.match(/^Fase\s+(F\d+)\b/i)?.[1]
        if (numero) (fase = porNumero(numero)).titulo = encabezado[2]!.replace(/^Fase\s+/i, '').replace(/`?\[[ x~-]\]`?/g, '').trim()
        else fase = nueva(encabezado[2]!)
      }
      columnas = []
      continue
    }
    const celdas = linea.startsWith('|') ? linea.split(/(?<!\\)\|/).slice(1, -1).map(c => c.trim()) : []
    if (celdas.length && !columnas.length) columnas = celdas.map(c => c.toLowerCase())
    else if (celdas.length && !/^:?-+:?$/.test(celdas[0]!)) {
      const de = (...nombres: string[]) => celdas[columnas.findIndex(c => nombres.some(n => c.includes(n)))] ?? ''
      const titulo = de('entregable', 'tarea', 'descrip') || celdas[1] || ''
      // "F2.3" en la primera columna manda: esa fila es de la fase F2 aunque la tabla sea una sola.
      const numero = celdas[0]!.match(/^\W*(F(\d+)\.\d+)\b/)
      if (titulo) (numero ? porNumero(`F${numero[2]}`) : (fase ??= nueva('General'))).filas.push({ titulo, criterio: de('criterio', 'verific', 'comprob'), hecha: /\[x\]/i.test(de('hecho')), id: numero?.[1] })
    }
    const casilla = linea.match(/^\s*[-*]\s+\[([ xX~-])\]\s+(.+)$/)
    if (casilla && casilla[1] !== '-') (fase ??= nueva('General')).filas.push({ titulo: casilla[2]!.trim(), criterio: '', hecha: /x/i.test(casilla[1]!) })
  }
  return { objetivo: objetivo || 'plan importado', fases: fases.filter(f => f.filas.some(x => !x.hecha)) }
}

// Solo se toma como orden lo que va entre comillas invertidas y empieza por un programa conocido.
function orden(criterio: string): string[] | undefined {
  const m = criterio.match(/`((node|pnpm|pytest|python|go|cargo|hlry|make|dotnet)(\s[^`]*)?)`/)
  return m?.[1]!.split(/\s+/)
}

/** Escribe el borrador y devuelve las tareas que quedaron sin comprobación. */
export function importar(raiz: string, archivo: string): { goals: number; tareas: number; sinComprobacion: string[] } {
  const { objetivo, fases } = leerCasillas(readFileSync(archivo, 'utf8'))
  if (!fases.length) throw new Error('no encontré fases con casillas pendientes en ese archivo')
  const sinComprobacion: string[] = []
  const origen = relative(raiz, archivo).replaceAll('\\', '/')
  const usados = new Set<string>()
  const goals = fases.map((f, i) => ({
    id: `G${i + 1}`,
    titulo: f.titulo,
    depende: i ? [`G${i}`] : [],
    revision: true,
    tareas: f.filas.filter(x => !x.hecha).map((x, j) => {
      const id = x.id && !usados.has(x.id) ? x.id : `T${i + 1}.${j + 1}`
      usados.add(id)
      const cmd = orden(x.criterio)
      if (!cmd) sinComprobacion.push(id)
      return { id, titulo: x.titulo.slice(0, 120), area: `a${i + 1}`, instruccion: `${x.titulo}${x.criterio ? `\nCriterio: ${x.criterio}` : ''}\nAntes lee ${origen} (objetivo, restricciones y fuera de alcance)${x.id ? `; esta tarea es la fila ${x.id}` : ''}.`,comprobacion: cmd ? [{ cmd }] : [] }
    }),
  }))
  const dir = join(raiz, BORRADOR)
  mkdirSync(dir, { recursive: true })
  const escribir = (n: string, t: string) => writeFileSync(join(dir, n), t)
  escribir('plan.json', JSON.stringify({ objetivo, goals }, null, 2) + '\n')
  escribir('mapa.json', JSON.stringify({ capas: [{ id: 'plan', nombre: 'Plan importado', areas: fases.map((f, i) => ({ id: `a${i + 1}`, nombre: f.titulo })) }] }, null, 2) + '\n')
  escribir('definicion.md', `# ${objetivo}\n\nImportado de un plan con casillas.\n\nSin comprobación ejecutable: ${sinComprobacion.join(', ') || 'ninguna'}\n`)
  return { goals: goals.length, tareas: goals.flatMap(g => g.tareas).length, sinComprobacion }
}
