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

## Seguimiento del cierre silencioso

En la aplicación abierta se observó que el instructor volvió a «Conectar sesión»
sin aviso. En Electron se reprodujo el mismo síntoma con un acceso sintético
inválido. Antes del ajuste se recibía disconnected sin error. Tras compilar
con npm run zoom:build:prepared, el mismo ensayo en ambos marcos mostró
join, código 200 y categoría account. Este código corresponde solo al ensayo
sintético. No identifica la causa de un intento real.

Se ejecutaron los cuatro archivos de Vitest anteriores con 62 pruebas correctas.
Pasaron typecheck, lint:changed, docs:check y harness:validate. No se cambió la
cuenta. Queda pendiente capturar el código del ingreso real tras aceptar el
aviso de grabación.

## Seguimiento de los cuatro intentos autorizados

En el aula real, el ingreso falló en `join` con código 200 y motivo
`connection error`. Zoom aceptó la solicitud inicial y el servicio regional
devolvió un destino por HTTP 200. No se confirmó la conexión de la llamada.
El panel mostró cero sesiones activas. No se alcanzó la preparación de salas.
El fallo se presentó en alta calidad y en modo compatible. La prueba con
Video SDK 2.6.10 tampoco lo resolvió y se restauró 2.6.0.

Se retiraron las sondas temporales de red. Con acceso sintético inválido, ambos
modos comunicaron HTTP 200, aceptación falsa y código de proveedor 300.
Este rechazo difiere del observado en el aula. Para separar la ruta de red de
un rechazo posterior de Zoom queda pendiente comparar otro acceso a Internet
con autorización y, si persiste, consultar a Zoom con la hora del intento.
