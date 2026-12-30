// Lo usa el panel de Claude Code para anotar un paso o un fallo.
import { apuntar } from '../core/diagnostico.ts'

const [raiz = '.', paso = '', detalle = ''] = process.argv.slice(2)
apuntar(raiz, paso, detalle)
