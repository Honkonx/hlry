// Consumo del plan de Claude que informa la línea de estado, para parar antes de agotarlo.
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { escribirEntero } from './seguro.ts'

export const archivoDeUso = () => join(process.env.HLRY_HOME ?? join(homedir(), '.hlry'), process.env.HLRY_HERRAMIENTA === 'agy' ? 'uso-agy.json' : 'uso.json')
const archivo = archivoDeUso
type Uso = { t: number; horas5?: number; semana?: number; reinicia5?: number; reiniciaSemana?: number; gastos?: Record<string, number> }

const anterior = (): Partial<Uso> => {
  try {
    return JSON.parse(readFileSync(archivo(), 'utf8'))
  } catch {
    return {}
  }
}

export function guardarUso(limites: any, ahora = Date.now()): void {
  const horas5 = limites?.five_hour?.used_percentage
  const semana = limites?.seven_day?.used_percentage
  const usd = limites?.usd
  const hayVentanas = typeof horas5 === 'number' || typeof semana === 'number'
  if (!hayVentanas && typeof usd !== 'number') return
  mkdirSync(join(archivo(), '..'), { recursive: true, mode: 0o700 })
  const previo = anterior()
  // El coste llega aunque no haya ventanas (cuenta por API): no borra ni rejuvenece lo anterior.
  const ventanas = hayVentanas ? { t: ahora, horas5, semana, reinicia5: limites?.five_hour?.resets_at, reiniciaSemana: limites?.seven_day?.resets_at } : previo
  const gastos = typeof usd === 'number' && limites.proyecto ? { ...previo.gastos, [clave(limites.proyecto)]: usd } : previo.gastos
  escribirEntero(archivo(), JSON.stringify({ t: 0, ...ventanas, gastos }))
}

const clave = (raiz: string) => resolve(raiz).replaceAll('\\', '/').toLowerCase()

/** Gasto en dólares de la sesión que trabaja en ese proyecto, o undefined. */
export const gastado = (raiz: string): number | undefined => anterior().gastos?.[clave(raiz)]

/** Minutos desde el último dato de límite; null si nunca llegó. */
export const edadDelUso = (ahora = Date.now()): number | null => {
  const { t } = anterior()
  return t ? Math.round((ahora - t) / 60_000) : null
}

/** Cuándo se libera el límite que está frenando, en ms; undefined si no se sabe. */
export function liberaEn(maximo: number, ahora = Date.now()): number | undefined {
  const u = anterior()
  const horas = [(u.horas5 ?? 0) >= maximo ? u.reinicia5 : undefined, (u.semana ?? 0) >= maximo ? u.reiniciaSemana : undefined]
  const t = Math.max(0, ...horas.map(h => (h ?? 0) * 1000))
  return t > ahora ? t : undefined
}

/** Motivo para parar, o null. Un dato de hace más de media hora no cuenta. */
export function usoExcedido(maximo: number, ahora = Date.now(), corrida?: number): string | null {
  if (!existsSync(archivo())) return null
  const u = anterior() as Uso
  if (!u.t) return null
  // Sin dato en esta corrida no se puede exigir (cuenta por API, o agy); si llegaba y se cortó, se para.
  if (ahora - u.t > 30 * 60_000) return corrida !== undefined && u.t >= corrida - 30 * 60_000 ? 'dejó de llegar el dato de tu límite de uso (config sinuso seguir para ignorarlo)' : null
  // Una ventana que ya se reinició no frena aunque el dato sea de antes.
  if (u.reinicia5 && ahora > u.reinicia5 * 1000) u.horas5 = 0
  if (u.reiniciaSemana && ahora > u.reiniciaSemana * 1000) u.semana = 0
  if ((u.horas5 ?? 0) >= maximo) return `el límite de 5 horas va por el ${Math.round(u.horas5!)}% (tope ${maximo}%)`
  if ((u.semana ?? 0) >= maximo) return `el límite semanal va por el ${Math.round(u.semana!)}% (tope ${maximo}%)`
  return null
}
