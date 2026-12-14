# Verificación de permisos de salas · 2026-12-13

Video SDK 2.6.0 permite abrir salas con isHost o isManager. Learning sigue
autorizando el reparto. El indicador de disponibilidad de la llamada por sí
solo no acredita que el SDK haya emitido el error 7500.

- npx vitest run src/__tests__/services/studio-academic-rooms.test.ts src/__tests__/services/zoom-video-runtime.test.ts src/__tests__/components/room-connection-label.test.ts — 52 pruebas correctas. Incluyen administrador, participante sin permisos, subsesiones no disponibles y rechazo 7500.
- npm run zoom:build:prepared y node scripts/quality/smoke-zoom-runtime.mjs — compilación y carga de recursos de video correctas en Electron.
- npm run typecheck y npm run lint:changed — correctos.
- npm run verify:pr — pasaron harness:validate, docs:check y test:quality. Se detuvo en python-tools:test porque requiere 3.12 y el intérprete disponible es 3.15. No se ejecutó la cobertura completa.

## Revisión de la cuenta y reconexiones

El portal delegado de Zoom Build del proyecto Fernando Build Project 0001
mostró Account Settings > Session > In Session (Advanced) > Subsession activado.
El historial más reciente de Video Sessions mostró tres conexiones de dos
identidades con Web Video SDK 2.6.0. No acreditó el rol al abrir las salas ni
el resultado de la operación. Se volvió a la cuenta principal sin cambios.

Se reprodujeron dos fallos antes de corregirlos. La presencia confirmada no
recuperaba los medios al conectar y un cambio tardío de rol local no reactivaba
el reparto. Al añadir src/__tests__/components/connected-studio-rooms.test.tsx
al comando de Vitest anterior pasaron 61 pruebas, incluida la exclusión de
asignaciones retiradas. Se verificaron de nuevo compilación de Zoom, carga en
Electron, tipos, lint incremental, arnés y enlaces. La compuerta completa
sigue pendiente por la versión de Python.

Falta una llamada real con dos conexiones para verificar apertura, entrada,
aislamiento de audio y video y regreso al grupo principal. Sin despliegue.
