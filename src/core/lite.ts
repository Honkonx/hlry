// Versión lite: el plugin y su kit dentro del proyecto, sin instalar nada global.
import { sinDesarrollo } from './empaquetado.ts'
import { cpSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ordenDelPlugin } from '../instalacion/manifiestos.ts'
import { ponerBarra } from './barra.ts'
import { RAIZ_HLRY } from './instalar.ts'

export const CARPETA_LITE = '.claude/skills/hlry'


export function instalarLite(destino: string): { carpeta: string; barra: boolean } {
  // En el repositorio el plugin está en plugin/; en el paquete, en la raíz.
  const plugin = existsSync(join(RAIZ_HLRY, 'plugin')) ? join(RAIZ_HLRY, 'plugin') : RAIZ_HLRY
  const carpeta = join(destino, CARPETA_LITE)
  const manifiesto = join(carpeta, '.claude-plugin/plugin.json')
  if (existsSync(carpeta) && !(existsSync(manifiesto) && JSON.parse(readFileSync(manifiesto, 'utf8')).name === 'hlry'))
    throw new Error(`${carpeta} ya existe y no es de hlry`)
  mkdirSync(carpeta, { recursive: true })
  const copiar = (de: string, a: string) => cpSync(de, join(carpeta, a), sinDesarrollo)
  copiar(join(RAIZ_HLRY, 'src'), 'src')
  copiar(join(RAIZ_HLRY, 'package.json'), 'package.json')
  for (const d of ['.claude-plugin', 'hooks', 'types']) copiar(join(plugin, d), d)
  copiar(join(RAIZ_HLRY, 'kit'), 'kit')
  for (const d of ['skills', 'agents']) copiar(join(RAIZ_HLRY, 'kit/piezas', d), d)
  ordenDelPlugin(carpeta)
  // Ruta relativa: settings.json se suele versionar y no debe llevar rutas de usuario.
  const barra = ponerBarra(join(destino, '.claude/settings.json'), `node ${CARPETA_LITE}/src/cli/hlry.ts linea`)
  return { carpeta, barra }
}
