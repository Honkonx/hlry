export type Fila = { id: string; texto: string; situacion: string }
export type Vista = { fase: string; total: string
  paso: string; aviso: string; filas: Fila[]; preguntas: string[] }

declare module 'claude-code' {
  interface PluginState {
    hlry: { vista: Shaped<Vista>; aprobadas: string[] }
  }
}
