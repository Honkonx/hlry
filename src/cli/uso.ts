// Lo que se enseña al escribir "hlry" sin una orden conocida. La prueba de documentación lo lee.
export const AYUDA = `uso: hlry <orden> [carpeta] [opciones]
  (sin orden) o abrir: concede permisos y abre Claude Code (--agy: abre agy)
  proyectos  lista los proyectos de este equipo con su avance
  permisos   muestra el permiso del proyecto (--quitar lo retira)
  (dentro de Claude Code: /hlry nuevo | aprobar | empezar | parar | tablero)
  ayuda      las órdenes /hlry y el tutorial en el navegador
  tablero    panel grande en una terminal aparte (--una-vez)
  instalar   copia el kit al proyecto (--con-piezas añade skills y agentes; --lite: solo en este proyecto)
  planificar de una idea a un borrador (--idea "...")
  adoptar    pasa el borrador revisado a .hlry/
  validar    comprueba el plan y el mapa
  aprobar    fija el plan revisado por ti (obligatorio antes de correr)
  correr     ejecuta los goals
  comprobar  <carpeta> <goal>: ejecuta las comprobaciones de un goal
  vigilar    encadena goals dentro de una sesión interactiva con el plugin
  goal       imprime el comando /goal de Claude Code para el siguiente goal
  proponer   <carpeta> <goal.json>: añade un goal si el plan lo permite
  casillas   escribe docs/planes/hlry.md, que se marca solo al avanzar
  exportar   genera .hlry/goals/ para lanzar goals a mano
  estado     muestra cómo va
  reintentar <carpeta> [goal|tarea]: rehacer lo bloqueado
  corregir   <carpeta> ["lo que viste mal"]: va primero en el siguiente goal; sin texto, las pendientes
  diagnostico <carpeta>: por qué no anda
  informe    escribe .hlry/informe.md con lo comprobado, lo bloqueado y lo que falta
  definir    decide si ya se sabe lo bastante del pedido o qué preguntar (--idea "...")
  importar   <carpeta> <plan.md>: convierte un plan con casillas en borrador
  cola       <carpeta> [anadir <plan.json> | quitar <n> | subir <n>]: planes en fila
  mutar      <carpeta> [tarea]: estropea lo hecho y mira si las comprobaciones lo notan
  texto      <archivo> [--min-palabras N] [--max-palabras N] [--contiene X] [--no-contiene X] [--seccion T]
  actualizar reinstala desde la carpeta de origen (--jalar: antes git pull)
  desinstalar quita hlry (--todo: también aprobaciones y estados)
  linea      una línea para la statusLine (lee su JSON por stdin)
  gancho-agy hook Stop de agy (lo llama agy; se instala con: instalar <dir> --para agy)
  kit        mira si el proyecto usa kit-agents y lo anota en .hlry/kit-agents.md
  modelos    <carpeta> [haiku|sonnet]: modelo de los subagentes (--global: para todos los proyectos)
  git        <carpeta> [no|commit|subir|preguntar]: qué hace hlry al cerrar un goal (--global)
  resumen    lo que quedó hecho y lo que te toca
  registro   <carpeta>: últimos pasos y errores anotados
  archivar   <carpeta>: guarda el plan en .hlry/archivo y deja el proyecto limpio
  biblioteca <carpeta>: encuesta e instala en el proyecto las reglas y skills elegidas
  config     <carpeta> [clave valor]: ver o cambiar ajustes; "auto" quita el tuyo; "libertad cuidado|normal|libre" (--global, --una-vez)
  secretos   busca claves en lo preparado en git (--todo: en todos los archivos)
  version    muestra la versión (también --version)
  limpiar    borra datos de carpetas que ya no existen y temporales viejos (pregunta antes)
  pedir      lanzar|rehacer: en agy, la IA te pide el sí (ajuste "control")
  detener    crea .hlry/STOP
  seguir     quita .hlry/STOP
opciones: --adaptador claude|agy|codex  --modelo nombre  --tipo software|web|juego|libro|investigacion|documentos`
