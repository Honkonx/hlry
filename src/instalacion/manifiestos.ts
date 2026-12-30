// Lo que hace que una carpeta se pueda instalar con "claude plugin install".
import { chmodSync, cpSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { RAIZ_HLRY } from '../core/instalar.ts'

// En el repositorio el plugin está en plugin/; en el paquete armado, en la raíz.
const origen = () => {
  try {
    readFileSync(join(RAIZ_HLRY, 'plugin/.claude-plugin/plugin.json'))
    return join(RAIZ_HLRY, 'plugin')
  } catch {
    return RAIZ_HLRY
  }
}

// agy rechaza el agente entero si una herramienta no es suya: se le quitan las de Claude (con mayúscula).
function agentesDeAgy(destino: string): void {
  mkdirSync(join(destino, 'agents'), { recursive: true })
  for (const f of readdirSync(join(destino, 'kit/piezas/agents'))) {
    const texto = readFileSync(join(destino, 'kit/piezas/agents', f), 'utf8')
    writeFileSync(join(destino, 'agents', f), texto.replace(/^tools: \[(.*)\]/m, (_, lista: string) => `tools: [${lista.split(', ').filter(t => !/^[A-Z]/.test(t)).join(', ')}]`))
  }
}

// agy lee sus propios manifiesto y ganchos (las reglas las pone el gancho); Claude Code los ignora. El
// resto (src, skills, agentes) es el mismo para los dos.
function paraAgy(destino: string, base: any, skills: unknown): void {
  const escribir = (ruta: string, dato: object) => writeFileSync(join(destino, ruta), JSON.stringify(dato, null, 2) + '\n')
  mkdirSync(join(destino, '.antigravity-plugin'), { recursive: true })
  mkdirSync(join(destino, 'assets'), { recursive: true })
  cpSync(join(destino, '.claude-plugin/icon.png'), join(destino, 'assets/logo.png'))
  escribir('.antigravity-plugin/plugin.json', {
    name: base.name,
    displayName: 'hlry',
    description: base.description,
    version: base.version,
    logo: 'assets/logo.png',
    author: 'hlry',
    license: 'MIT',
    ...(skills ? { skills } : {}),
  })
  const gancho = (orden: string, timeout: number) => ({ type: 'command', command: `node ./src/cli/hlry.ts ${orden}`, timeout })
  escribir('hooks.json', { hlry: { PreInvocation: [gancho('gancho-agy-orden', 600)], PreToolUse: [{ matcher: '.*', hooks: [gancho('gancho-agy-guardia', 60)] }], Stop: [gancho('gancho-agy', 600)] } })
  escribir('mcp_config.json', { mcpServers: { hlry: { command: 'node', args: ['${PLUGIN_ROOT}/src/mcp/servidor.ts'] } } })
  // La skill solo pone "/hlry" en el menú de agy; la orden la contesta el gancho.
  cpSync(join(RAIZ_HLRY, 'kit/agy/skill'), join(destino, 'skills/hlry'), { recursive: true })
  // agy solo lee los agentes de agents/ en la raíz.
  agentesDeAgy(destino)
}

/** La orden "hlry" que Claude Code pone en el PATH mientras el plugin está activo. */
export function ordenDelPlugin(destino: string): void {
  mkdirSync(join(destino, 'bin'), { recursive: true })
  writeFileSync(join(destino, 'bin/hlry'), '#!/bin/sh\nexec node "$(dirname "$0")/../src/cli/hlry.ts" "$@"\n')
  chmodSync(join(destino, 'bin/hlry'), 0o755)
  writeFileSync(join(destino, 'bin/hlry.cmd'), '@node "%~dp0..\\src\\cli\\hlry.ts" %*\r\n')
}

export function manifiestos(destino: string, extra: Record<string, unknown> = {}, { agy = true } = {}): void {
  const plugin = origen()
  const base = JSON.parse(readFileSync(join(plugin, '.claude-plugin/plugin.json'), 'utf8'))
  const escribir = (ruta: string, dato: object) => writeFileSync(join(destino, ruta), JSON.stringify(dato, null, 2) + '\n')
  mkdirSync(join(destino, '.claude-plugin'), { recursive: true })
  cpSync(join(plugin, '.claude-plugin/icon.png'), join(destino, '.claude-plugin/icon.png'))
  escribir('.claude-plugin/plugin.json', { ...base, ...extra })
  escribir('.claude-plugin/marketplace.json', {
    name: 'hlry',
    description: base.description,
    owner: { name: 'hlry' },
    plugins: [{ name: base.name, source: './', description: base.description }],
  })
  ordenDelPlugin(destino)
  if (agy) paraAgy(destino, { ...base, ...extra }, extra.skills)
}
