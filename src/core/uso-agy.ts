// La cuota de agy, guardada con la misma forma que la de Claude Code pero en otro archivo.
// Llega por la línea de estado de agy ("quota") o por "agy usage", que no gasta tokens.
import './entorno.ts'
import { spawn } from 'node:child_process'
import { guardarUso } from './uso.ts'

type Cubo = { remaining_fraction?: number; reset_time?: string }

const ventana = (c?: Cubo) =>
  typeof c?.remaining_fraction === 'number' ? { used_percentage: (1 - c.remaining_fraction) * 100, resets_at: c.reset_time ? Date.parse(c.reset_time) / 1000 : undefined } : undefined

/** Marca este proceso (y lo que lance) como de agy: su uso no se mezcla con el de Claude. */
export function esAgy(): void {
  process.env.HLRY_HERRAMIENTA = 'agy'
}

/** cuota: { "gemini-5h": {…}, "gemini-weekly": {…}, "3p-5h": {…}, "3p-weekly": {…} } */
export function guardarCuota(cuota: Record<string, Cubo> | undefined, modelo = ''): void {
  const grupo = /claude|gpt/i.test(modelo) ? '3p' : 'gemini'
  esAgy()
  guardarUso({ five_hour: ventana(cuota?.[`${grupo}-5h`]), seven_day: ventana(cuota?.[`${grupo}-weekly`]) })
}

/** La salida de "agy usage --output-format json". */
export function guardarDeUsage(texto: string): void {
  try {
    const grupos = JSON.parse(texto).command?.data?.groups ?? []
    guardarCuota(Object.fromEntries(grupos.flatMap((g: { buckets?: (Cubo & { id: string })[] }) => g.buckets ?? []).map((b: Cubo & { id: string }) => [b.id, b])))
  } catch {}
}

/** Pide la cuota sin detener lo que se esté pintando. */
export function refrescarCuota(): void {
  const hijo = spawn('agy', ['usage', '--output-format', 'json'], { stdio: ['ignore', 'pipe', 'ignore'], timeout: 30_000 })
  let salida = ''
  hijo.stdout.on('data', d => (salida += d))
  hijo.on('close', () => guardarDeUsage(salida))
  hijo.on('error', () => {})
}
