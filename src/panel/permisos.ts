// Lo ejecuta el panel de Claude Code después de que la persona responda en su diálogo.
import { dar, quitarPermiso, tienePermiso } from '../core/abrir.ts'
import { rige } from '../core/ajustes.ts'

const [raiz = '.', accion = 'ver'] = process.argv.slice(2)
try {
  // "falta": solo mira si antes de lanzar hay que preguntarle a la persona.
  if (accion === 'falta') console.log(rige(raiz, 'permiso') === 'preguntar' && !tienePermiso(raiz) ? 'preguntar' : 'nada')
  else if (accion === 'dar') dar(raiz)
  else if (accion === 'quitar') console.log(quitarPermiso(raiz) ? 'permiso quitado' : 'no había permiso guardado')
  if (accion !== 'quitar' && accion !== 'falta') console.log(tienePermiso(raiz) ? 'permiso concedido para este proyecto' : 'sin permiso guardado')
} catch (error) {
  console.error((error as Error).message)
  process.exit(1)
}
