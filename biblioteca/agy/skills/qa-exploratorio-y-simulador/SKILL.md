---
name: qa-exploratorio-y-simulador
description: Usar cuando hay que probar una aplicación web, de escritorio o un simulador de móvil como lo haría una persona, con misiones, matriz de estados y evidencia, con frases como «pruébala como usuario», «recórrela entera», «busca lo que se rompe», «prueba en el móvil».
---

# Exploración como persona: misiones, matriz de estados y evidencia

La exploración manual prueba lo que una persona hace de verdad: sigue una tarea, se equivoca, vuelve atrás y mira lo que queda guardado. Esta skill la organiza en misiones y una matriz de estados, y deja evidencia de cada tropiezo.

## Pasos

1. Preparar el entorno: versión, datos ficticios, un usuario con permisos normales y otro con permisos limitados. En un simulador de móvil, elegir al menos un tamaño pequeño y uno grande. Anotar todo lo usado.
2. Definir de 3 a 6 misiones. Cada una es una tarea de persona con criterio de éxito, por ejemplo: "reservar una mesa para cuatro y cambiar la hora antes de confirmar".
3. Armar la matriz de estados y marcar cada celda como probada o no probada: sin conexión o servicio caído, vacío, lleno, sesión caducada, doble clic, botón Atrás, recargar, pegar texto, número con coma o con punto, orientación de pantalla.
4. Ejecutar cada misión solo con lo que vería una persona, sin consultar el código. Anotar cada tropiezo en el momento, con el texto exacto del mensaje.
5. Mirar el efecto: recargar y comprobar lo guardado, revisar lo enviado y lo mostrado. Si la herramienta da consola o red, registrar los errores.
6. Guardar evidencia por hallazgo: pasos, datos, hora, captura o descripción exacta de la pantalla. Una captura sin pasos no sirve.
7. Clasificar cada hallazgo con el formato de informe de fallo del proyecto.
8. Informar: misiones completas, parciales y fallidas; la matriz; y lo no probado, por ejemplo un dispositivo real que no estaba disponible.

## Cuándo NO usar

- Para comprobar una regla concreta con datos fijos: eso son casos de prueba.
- Para revisar código sin ejecutar la aplicación: eso es revisión técnica.
- Para medir rendimiento: hace falta una medición con números, no una impresión.

## Excusas → realidad

| Excusa | Realidad |
|---|---|
| "Si el código está bien, la pantalla también." | La pantalla falla por el orden de los eventos y por datos que el código no imagina. |
| "El simulador es igual que el móvil." | El simulador no reproduce batería, notificaciones, tacto ni red inestable. Anotar lo no probado. |
| "Lo probé una vez y funcionó." | Un tropiezo que no se repite todavía es un tropiezo. Anotar la frecuencia. |

## Ejemplos

- No: "La app va bien, la probé."
- Sí: "Misión 2 (reservar y cambiar la hora): completa en escritorio. En pantalla pequeña el botón Confirmar queda tapado por el teclado al escribir la hora; el dato se guarda bien. Pasos: … Sin probar: móvil real."

## Errores comunes

- Consultar el código para saber qué hacer, y así probar solo lo que ya se sabe.
- Dejar de anotar tropiezos "menores" que luego son síntoma de algo grande.
- Probar siempre con el mismo usuario y los mismos datos.

## Verificación

- Cada misión tiene un resultado (completa, parcial o fallida) con sus pasos.
- La matriz de estados muestra qué se probó y qué no.
- Ningún hallazgo queda sin pasos reproducibles. Ver regla `verificar` y regla `documentar`.

## Qué se ajusta por proyecto

- Qué dispositivos y navegadores son los de referencia.
- Qué datos ficticios y usuarios de prueba existen.
- Qué misiones son críticas para ese producto.
