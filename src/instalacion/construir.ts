// Junta en una sola carpeta el plugin, el sistema y el kit: build/hlry
import { sinDesarrollo } from '../core/empaquetado.ts'
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { RAIZ_HLRY } from '../core/instalar.ts'
import { manifiestos } from './manifiestos.ts'

export const MCP = { hlry: { command: 'node', args: ['${CLAUDE_PLUGIN_ROOT}/src/mcp/servidor.ts'] } }


export function construir(destino = join(RAIZ_HLRY, 'build/hlry'), { agy = true } = {}): string {
  rmSync(destino, { recursive: true, force: true })
  mkdirSync(destino, { recursive: true })
  const copiar = (de: string, a = de) => cpSync(join(RAIZ_HLRY, de), join(destino, a), sinDesarrollo)
  copiar('src')
  copiar('kit')
  // La biblioteca viaja como datos: nada de ella se carga hasta que la persona lo instala en un proyecto.
  for (const f of ['rules', 'claude', 'agy', 'catalogo.json', 'encuesta.json']) copiar(`biblioteca/${f}`)
  // Lo que se instala no lleva lo de desarrollo.
  const { devDependencies, ...paquete } = JSON.parse(readFileSync(join(RAIZ_HLRY, 'package.json'), 'utf8'))
  writeFileSync(join(destino, 'package.json'), JSON.stringify(paquete, null, 2) + '\n')
  copiar('plugin/hooks', 'hooks')
  copiar('plugin/types', 'types')
  // El plugin busca sus skills y agentes en la raíz del paquete.
  copiar('kit/piezas/skills', 'skills')
  copiar('kit/piezas/agents', 'agents')
  // En la copia pública ya están en la raíz.
  for (const f of ['README.md', 'LICENSE']) copiar(existsSync(join(RAIZ_HLRY, 'kit/publico', f)) ? `kit/publico/${f}` : f, f)
  // Ya copiados a la raíz: los originales son del repositorio público.
  rmSync(join(destino, 'kit/publico'), { recursive: true, force: true })
  // Los archivos de agy sobran en la copia de Claude Code (su skill "hlry" chocaba con las órdenes).
  // Con agy, agents/ es el suyo: Claude Code toma los originales.
  const agentes = readdirSync(join(destino, 'kit/piezas/agents')).map(f => `./kit/piezas/agents/${f}`)
  manifiestos(destino, { license: 'MIT', ...(agy ? { agents: agentes } : {}) }, { agy })
  writeFileSync(join(destino, '.mcp.json'), JSON.stringify({ mcpServers: MCP }, null, 2) + '\n')
  return destino
}
