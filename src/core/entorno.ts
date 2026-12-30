// Windows busca un programa en la carpeta actual antes que en el PATH: un "git.exe"
// puesto en un proyecto se ejecutaría en lugar de git. Con esta variable no lo hace.
// Para lanzar algo del propio proyecto hay que escribir su ruta (".\\gradlew.bat").
process.env.NoDefaultCurrentDirectoryInExePath = '1'
