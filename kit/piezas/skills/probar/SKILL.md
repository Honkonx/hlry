---
name: probar
description: Usar cuando se vaya a programar algo nuevo, cambiar cómo se comporta o corregir un fallo, para tener antes la prueba que demuestra que funciona.
---

# La prueba va delante

1. Escribe una prueba del comportamiento que quieres, con un caso concreto.
2. Ejecútala y mira que falla por el motivo esperado, no por un error de montaje.
3. Haz lo mínimo para que pase.
4. Ordena el código con la prueba en verde.

Cubre también el borde: vacío, repetido, enorme, mal formado. El resultado esperado lo calculas por otra vía que la función probada. Si algo no admite prueba automática, di cómo lo comprobaste a mano.
