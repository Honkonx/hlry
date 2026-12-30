// Qué órdenes de consola equivalen a aprobar o lanzar, que solo lo hace la persona.
// Ante la duda se niega: un falso positivo cuesta menos que una aprobación sin persona.
// Lo que sí se libra: nombrar la orden dentro de un texto, un archivo o una búsqueda.
const LECTORES = /^\s*(grep|rg|echo|printf|cat|ls|head|tail|wc|diff|findstr|select-string|get-content|write-output|write-host|git\s+(commit|log|grep|diff|add|show)\b)/i
// Para estas, "hlry" es una carpeta o un repositorio: no pueden ejecutarlo.
const RUTAS = /^\s*(cd|chdir|pushd|set-location|cp|mv|mkdir|rm|rmdir|du|copy-item|move-item|new-item|get-childitem|remove-item|robocopy|gh\s+(repo|issue|pr|release)\s+(view|list))(?![\w.-])/i
// Si además nombra lo que decide una persona, no hay exención.
const DECIDE = /\b(aprobar|empezar|archivar|anadir|cola|permisos|estado|config|agy)\b/i
// Con estas opciones una búsqueda lanza otro programa ("git grep -Ohlry", "rg --pre").
const LANZADOR = /\s--(pre|hostname-bin|op|ext-diff|textconv)[a-z-]*(?=[=\s]|$)|\b[gG][iI][tT](\.[eE][xX][eE])?\b[^;&|\n]*\sgrep\b.*\s-[a-zA-Z0-9]*O/
// Con un intérprete o una sustitución, un texto puede acabar ejecutándose: no hay exenciones.
const CONSOLA = /(^|[\s;&|/\\])(bash|sh|zsh|dash|ksh|cmd|iex|invoke-expression|xargs|pwsh|powershell|eval|source)(\.exe)?(?=\s|$)/i
const SUSTITUYE = /\x60|\$\(|[<>]\(/
const POR_TUBERIA = /\|\s*(\S*\/)?(python3?|py|node|perl|ruby|php|deno|bun)(\.exe)?(?=\s|$)/i
// "." al empezar una orden también ejecuta un archivo.
const PUNTO = /(^|[;&|\n({])[ \t]*\.[ \t]+\S/
// Lo que se lee y se escribe en un archivo que no es documentación puede ejecutarse después.
const ESCRIBE = />>?[ \t]*(?!(\/dev\/null|nul|\$null|[^\s>]*\.(md|txt|rst))(\s|$))[^\s>&]/i
// Tras el cuerpo solo puede quedar el cierre de un "git commit" y su push.
const COLA = /^\s*(\)["']?([ \t]*(&&[ \t]*git[ \t][^;&|\n]*|2>&1|\|[ \t]*(tail|head)\b[^;&|\n]*))*)?\s*$/
// El cuerpo de un << solo se ignora si no puede llegar a un intérprete: ni tuberías
// ni otra orden en la misma línea, y si va a un archivo, que sea de documentación.
function soloTexto(primera: string): boolean {
  const linea = primera.replace(/<<-?[ \t]*(['"])\w+\1/, '').replace(/^\s*cd\s+[^;&|]+&&/, '')
  if (/[|;&]/.test(linea) || /^\s*tee\b/.test(linea)) return false
  return [...linea.matchAll(/>>?\s*([^\s>]+)/g)].every(m => /\.(md|txt|rst)["']?$/i.test(m[1]!))
}
// Lo único que puede seguir a un texto guardado sin que haga falta leerlo: con
// variables, comodines, tuberías o un intérprete se podría ejecutar sin nombrarlo.
const INOFENSIVA = /^(?:(?:(?:python3? -m )?pytest|pnpm (?:run )?(?:test|tipos)|node --test)(?: -[qvx]+| [\w./-]+\.(?:py|ts|js))*|(?:git (?:status|diff|add|log)|ls|wc|echo)(?![\w.-])[^$`*?[\]{}<>|()&\\]*)$/
export const sigueInofensivo = (resto: string) => resto.split(/[\r\n;]|&+/).every(t => !t.trim() || INOFENSIVA.test(t.trim()))

// Un documento al que después nada vuelve a llamar.
function guardadoAparte(primera: string, despues: string): boolean {
  const doc = />>?\s*["']?([^\s"'>]+\.md)(?=["'\s]|$)/i.exec(primera)?.[1]
  return Boolean(doc) && sigueInofensivo(despues) && !despues.replace(/["']/g, '').toLowerCase().includes(doc!.split(/[\\/]/).pop()!.toLowerCase())
}
// Un ";" o un "|" dentro de comillas no separa órdenes: sin esto cortaban la búsqueda.
const sinSeparadores = (t: string) => t.replace(/"(?:\\[\s\S]|[^"\\])*"|'[^']*'/g, s => s.replace(/[;&|\r\n()]/g, '_'))
export function prohibida(orden: string): boolean {
  // El encargo puede llegar a agy por una tubería: se mira la orden entera, antes de partirla.
  const junta = [orden.replace(/["'^\x60\\]/g, ''), orden.replace(/["'^\x60]/g, '').replace(/\\/g, '/')]
  if (junta.some(t => /\/goal[\s/]+hlry\b/i.test(t)) && junta.some(t => /(^|[\s;&|(\/=])agy(\.(exe|cmd|bat|ps1))?(?![\w.-])/i.test(t))) return true
  let base = orden.replace(/\\\r?\n/g, ' ')
  // El cuerpo de un <<'FIN' entrecomillado que alimenta a cat o a git es texto, no órdenes.
  const sinTexto = base.replace(/^([ \t]*(?:cd[ \t]+[^\n;&|]+&&[ \t]*)?(?:cat|tee|git)\b[^\n]*<<-?[ \t]*(['"])(\w+)\2[^\n]*)\n[\s\S]*?\n[ \t]*\3[ \t]*$/gm, (todo, primera, _comilla, _marca, desde: number, entero: string) => (soloTexto(primera) && (COLA.test(entero.slice(desde + todo.length)) || guardadoAparte(primera, entero.slice(desde + todo.length))) ? primera : todo))
  if (!CONSOLA.test(sinTexto) && !PUNTO.test(sinTexto)) base = sinTexto
  const ejecuta = CONSOLA.test(sinTexto) || PUNTO.test(sinTexto) || SUSTITUYE.test(sinTexto) || POR_TUBERIA.test(sinTexto)
  // El diálogo de agy sabe aprobar y lanzar: cargarlo desde código es contestar por la persona.
  if (/\b(node|deno|bun|tsx)(\.exe)?\b/i.test(base) && /\b(import|require)\b[\s\S]*\bdialogo-agy\.ts\b/i.test(base)) return true
  // Quien arma la orden por partes: basta con que aparezcan las dos palabras.
  if (/\b(xargs|start-process|subprocess)\b/i.test(base) && /\bhlry\b/i.test(base) && /\b(aprobar|empezar)\b/i.test(base)) return true
  // Guardar el nombre en una variable para llamarlo después.
  if (/=\s*["']?[^\s;&|"']*hlry(\.ts|\.cmd)?["']?(?=[\s;&|]|$)/i.test(base) && /\b(aprobar|empezar)\b/i.test(base) && /\$[\w{]|%\w+%/.test(base)) return true
  // En PowerShell la comilla invertida al final de línea continúa la orden.
  const unida = base.replace(/\x60\n/g, ' ')
  const entera = sinSeparadores(base).replace(/(?<=\s)(""|'')(?=\s|$)/g, '_').replace(/["'^\x60]/g, '')
  base = base.replace(/(?<=\s)(""|'')(?=\s|$)/g, '_').replace(/["'^\x60]/g, '')
  const formas = [entera, base, base.replace(/\\/g, '/'), base.replace(/\\(?=[a-z])/gi, ''), unida.replace(/["'^\x60]/g, '')]
  return formas.some(forma =>
    forma.split(/[;&|\n()]+/).some(trozo => {
      const lanzador = LANZADOR.test(trozo)
      if (lanzador && /hlry/i.test(trozo)) return true
      if (!ejecuta && !lanzador && (LECTORES.test(trozo) || (RUTAS.test(trozo) && !DECIDE.test(trozo))) && !ESCRIBE.test(trozo)) return false
      if (/(^|[\s/\\=])(aprobar|cola|permisos|archivar)\.ts["']?(\s|$)/i.test(trozo) || /\bestado\.ts\b.*\baprobar\b/i.test(trozo)) return true
      if (/\/goal\s+hlry\b|\bgancho-agy-orden\b|\borden-agy\.ts\b/i.test(trozo)) return true
      // "hlry" a secas abre la IA y da permisos.
      if (/^\s*(?:(?:winpty|unbuffer)\s+)?hlry(?:\.cmd)?(?:\s+--agy)?\s*$/i.test(trozo)) return true
      const hlry = /(?:^|[\s/\\=!,[])hlry(?:\.ts|\.cmd)?([\s,]+.*|\s*\$)$/i.exec(trozo)
      if (!hlry) return false
      const args = hlry[1]!.split(/[\s,\]]+/).filter(Boolean)
      // Con opciones delante no se sabe cuál es el subcomando: ninguno puede ser ilegible.
      const dudosos = args.some(a => a.startsWith('-')) ? args : args.slice(0, 1)
      // Una orden que no se puede leer (variable o comodín) también se niega.
      if (args.includes('config') && args.includes('guardia') && args.some(a => a === 'normal' || a === 'libre' || /[$*?\[{]/.test(a))) return true
      // El control de la IA y el permiso de fábrica dan libertad, también con "auto": de estos
      // dos solo pasa verlos o poner el valor que restringe.
      for (const [clave, restringe] of [['control', 'no'], ['permiso', 'preguntar']] as const)
        if (args.includes('config') && args.includes(clave) && args.slice(args.indexOf(clave) + 1).some(a => !a.startsWith('-') && a !== restringe)) return true
      // El nivel de libertad, subir o bajar, lo cambia la persona; verlo no cambia nada.
      if (args.includes('config') && args.includes('libertad') && args.slice(args.indexOf('libertad') + 1).some(a => !a.startsWith('-'))) return true
      // Lo que relaja una protección, igual.
      if (args.includes('config') && ['permitidos', 'eleccion-git', 'al-abrir', 'ganchos-git'].some(k => args.includes(k)) && args.some(a => ['todos', 'ia', 'directo', 'si'].includes(a) || /[$*?\[{]/.test(a))) return true
      return (args.includes('cola') && args.includes('anadir')) || args.some(a => /^(abrir|aprobar|empezar|archivar)$/i.test(a)) || dudosos.some(a => /[$*?\[{]/.test(a))
    }),
  )
}

