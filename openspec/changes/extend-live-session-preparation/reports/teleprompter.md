# Revisión del teleprompter de Hub

El fondo oscuro heredaba el acento del tema claro. La barra ocultaba ajustes a
560 px y la lista horizontal de atajos perdía información. El lector aplica ahora
los tokens oscuros de Hub, separa ajustes y atajos en paneles y reserva las
flechas de la guía para los márgenes. El tamaño inicial pasa de 44 a 32 px.
Las preferencias guardadas prevalecen.

## Comprobaciones

- `npm exec -- vitest run src/__tests__/components/Teleprompter.test.tsx electron/__tests__/teleprompter.test.ts` pasó las 13 pruebas.
- `npm run typecheck`, `npm run lint:changed`, `npm run harness:validate`, `npm run docs:check` y la validación estricta de OpenSpec pasaron.
- En Chromium se montó el componente real con una API simulada, un título largo y siete atajos. Se abrieron ambos paneles en 360 × 200, 510 × 300, 511 × 280, 620 × 380 y 1100 × 400 px. El ancho del contenido no superó al visible en barra, lector, pie ni paneles. Ambos paneles mostraron todas las filas sin desplazamiento.
- La validación visual se hizo con las hojas de estilo del renderer y sin escaneo de utilidades de Tailwind. Queda fuera de esa comprobación la interacción nativa de Electron con una videollamada.
- La primera ejecución de `npm run verify:pr` se detuvo con Python 3.15. Se seleccionó Python 3.12.14 mediante `SOFLIA_TEST_PYTHON` solo para la verificación. Las 33 pruebas de Python pasaron.
- La segunda ejecución de `npm run verify:pr` completó la compuerta, incluida la cobertura global.
