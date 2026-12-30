// Contrato de un adaptador: lanza un turno de una IA y cuenta qué pasó.
export type Peticion = { raiz: string; prompt: string; minutos: number; soloLectura?: boolean
  protegidos?: string[]
  archivos?: string[]
  permitidos?: string[] }
export type Respuesta = {
  ok: boolean
  texto: string
  sesion?: string
  /** El CLI avisó de un límite de uso: no cuenta como intento fallido. */
  limite?: boolean
  /** El CLI no llegó a arrancar: se para sin gastar intentos. */
  noDisponible?: boolean
}
export type Adaptador = { nombre: string; ejecutar(p: Peticion): Promise<Respuesta> }
