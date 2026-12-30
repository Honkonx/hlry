// Aviso del sistema operativo. Nunca interrumpe el trabajo si falla.
import './entorno.ts'
import { spawn } from 'node:child_process'

export function avisarSistema(texto: string): void {
  if (process.env.HLRY_SIN_AVISOS) return
  const limpio = texto.slice(0, 200)
  // El texto viaja como variable o argumento, nunca dentro del código que se ejecuta.
  const [programa, args] =
    process.platform === 'win32'
      ? ['powershell', ['-NoProfile', '-NonInteractive', '-Command', "Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $n = New-Object System.Windows.Forms.NotifyIcon; $n.Icon = [System.Drawing.SystemIcons]::Information; $n.Visible = $true; $n.ShowBalloonTip(5000, 'hlry', $env:HLRY_AVISO, 'Info'); Start-Sleep 6; $n.Dispose()"]]
      : process.platform === 'darwin'
        ? ['osascript', ['-e', 'on run argv', '-e', 'display notification (item 1 of argv) with title "hlry"', '-e', 'end run', limpio]]
        : ['notify-send', ['hlry', limpio]]
  try {
    const hijo = spawn(programa as string, args as string[], { env: { ...process.env, HLRY_AVISO: limpio }, detached: true, stdio: 'ignore', windowsHide: true })
    hijo.on('error', () => {})
    hijo.unref()
  } catch {}
}
