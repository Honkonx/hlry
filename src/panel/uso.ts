// El panel pasa aquí el consumo que informa Claude Code: así hay dato sin línea de estado.
import { guardarUso } from '../core/uso.ts'

try {
  guardarUso(JSON.parse(process.argv[2] ?? '{}'))
} catch {}
