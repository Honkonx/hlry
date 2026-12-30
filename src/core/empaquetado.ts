// Lo que no viaja al copiar hlry: desarrollo, pruebas del plugin y tipos generados.
export const sinDesarrollo = {
  recursive: true,
  filter: (p: string) => !/__pycache__|[\\/]src[\\/](herramientas|lean)([\\/]|$)|[\\/]types[\\/]claude-code|\.test\.tsx$/.test(p),
}
