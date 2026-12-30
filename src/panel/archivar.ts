// Lo ejecuta el panel de Claude Code después de que la persona diga que sí.
import { archivar } from '../core/archivar.ts'

const [raiz = '.', confirmado = ''] = process.argv.slice(2)
try {
  if (confirmado !== 'ya') throw new Error('usa /hlry archivar')
  console.log(`plan guardado en ${archivar(raiz)}`)
} catch (error) {
  console.error((error as Error).message)
  process.exit(1)
}
