---
name: agente-con-frenos
description: Usar cuando se programa un agente de IA que actúa solo y hay que ponerle topes, permisos y una forma de pararlo antes de dejarlo correr. Frases típicas, que no se quede en bucle, cuánto puede gastar, cómo lo detengo.
---

# Un agente con frenos

Un agente sin topes solo se detiene cuando algo se rompe. Los frenos van en el programa, no en el texto que se le pide obedecer.

## Antes de la primera ejecución
1. **Topes:** pasos, tiempo, gasto y reintentos. Cada uno con un número y con lo que pasa al llegar: para y explica.
2. **Sin avance:** si repite la misma acción con el mismo resultado, se corta. Tres veces basta.
3. **Permisos:** lista de lo que puede hacer, no de lo que no. Lo que borra, gasta, publica o envía pide un sí humano.
4. **Parada:** una señal que corta desde fuera y deja el trabajo en un estado que se entiende.
5. **Rastro:** qué hizo, con qué datos y qué obtuvo, sin secretos.

## Cómo se comprueba
Provoca cada freno a propósito: una herramienta que siempre falla, un tope ridículo, la señal de parada a mitad. Un freno que nunca se ha visto actuar no cuenta.

## Lo que no hace
No sustituye al aislamiento: si el agente puede dañar algo real, ejecútalo en una copia o con una cuenta sin ese alcance.
