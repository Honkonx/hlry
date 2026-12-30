---
name: depurar
description: Usar cuando algo se rompe o actúa raro (mensaje de error, prueba roja, salida que no cuadra, fallo intermitente) y todavía no se conoce la causa.
---

# Causa primero, arreglo después

1. **Reproduce.** Anota la orden y el mensaje tal cual. Si es intermitente, repite muchas veces y cuenta.
2. **Acota.** Qué cambió, dónde empieza a ir mal el dato. Parte por la mitad hasta llegar al sitio.
3. **Explica** la causa en una frase y predice algo que puedas mirar. Si no se cumple, la explicación es falsa.
4. **Escribe la prueba** que falla por esa causa y después el arreglo más pequeño.
5. Vuelve a ejecutar el caso real y lo que pueda haberse roto al lado.

Dos arreglos fallidos seguidos: deja de probar y revisa lo que dabas por seguro. No tapes el síntoma con un intento repetido o un error silenciado.
