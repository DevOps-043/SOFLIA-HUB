# Inicio de Zoom · 2026-12-14

En modo estricto la limpieza de prueba enviaba leave antes de ready.
El receptor en packages/zoom-runtime/runtime.ts marca el documento como
descartado al recibir leave e ignora join. Además, tras ready se cancelaba el
único temporizador. El registro de main aportado no confirma qué etapa falló
en el equipo.

Antes de la corrección fallaron tres casos nuevos en StudioCallBridge y
studio-lifecycle. Después se comprobó que el montaje no manda una salida
prematura, el ingreso es único, la espera vence y se descartan respuestas
tardías. Reintentar vuelve a mostrar el aviso al instructor.

- npx vitest run src/__tests__/components/StudioCallBridge.test.tsx src/__tests__/components/studio-lifecycle.test.tsx src/__tests__/components/connected-studio-rooms.test.tsx src/__tests__/services/zoom-video-runtime.test.ts — 58 pruebas correctas.
- npm run typecheck, npm run lint:changed, npm run docs:check y npm run harness:validate — correctos.
- node scripts/quality/smoke-zoom-runtime.mjs — origen aislado y recursos de ambas variantes comprobados.
- npm run verify:pr — se detuvo en python-tools:test por requerir Python 3.12. El equipo tiene 3.15.

Queda pendiente validar el ingreso en una sesión real autorizada con aviso de grabación.
