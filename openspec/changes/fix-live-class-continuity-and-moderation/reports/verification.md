# Verificación de continuidad y moderación del aula

12 de diciembre de 2026. Verificación local; falta la prueba con dos equipos.

## Diagnóstico de la prueba reportada

- Ambos paneles mostraban «Conectando chat…». Sin invalidaciones Realtime, el
  snapshot solo llegaba con el latido de presencia de 30 s. Las reacciones duran
  5 s según la hora del servidor, por eso ya habían vencido al llegar al instructor.
- `window-controller` solo concedía el permiso `media`, así que
  `requestFullscreen()` del escenario siempre se rechazaba.
- En el iframe del participante, la miniatura de cámara quedaba en el flujo
  del escenario y reducía la altura de la pantalla compartida.
- Volver, Cerrar y Salir desmontaban `LearningWorkspace` y el iframe enviaba
  `leave` a la llamada.

## Pruebas ejecutadas

| Prueba | Resultado |
| --- | --- |
| `npm run typecheck` y `tsc` del runtime de video | Sin errores. |
| ESLint sobre los archivos nuevos y modificados | Sin errores. `AppContent.tsx` conserva dos errores `set-state-in-effect` que ya existen en `main`. |
| Vitest: componentes, hooks, servicios y app del renderer, más ventana, throttling, descarte y preload de Electron | 274 archivos y 2.187 pruebas aprobadas. |
| Suites focalizadas tras los últimos ajustes | 7 archivos y 71 pruebas aprobadas. |
| `npm run zoom:build:prepared` y `node scripts/quality/smoke-zoom-runtime.mjs` | Compilación correcta; `SDK_READY_ORIGIN=soflia-zoom://meeting` y `VIDEO_ASSETS=true`. |
| `npm run harness:validate`, `docs:check` y `docs:system:check` | Válidos. Se sincronizó el inventario de pruebas. |

Pruebas nuevas:

- [Señales en el adaptador](../../../../src/__tests__/services/zoom-call-signals.test.ts).
- [Estado de manos y reacciones](../../../../src/__tests__/hooks/useStudioCallSignals.test.tsx).
- [Panel de participantes](../../../../src/__tests__/components/StudioCallParticipants.test.tsx).
- [Aula en segundo plano](../../../../src/__tests__/app/learning-room-background.test.tsx).
- [Throttling en main](../../../../electron/__tests__/learning-studio-throttling.test.ts).
- Casos añadidos de salida confirmada, consulta sin Realtime y permiso de pantalla completa.

## Segunda ronda: rendimiento y avisos

- Con y sin la cabecera, la prueba en Electron mostró:
  - Sin la cabecera, el iframe reportaba `crossOriginIsolated=false` y sin
    `SharedArrayBuffer`. Video SDK solo usa sus workers multihilo de video
    cuando existe `SharedArrayBuffer`.
  - Con `Document-Isolation-Policy: isolate-and-credentialless`, el iframe queda
    aislado y la ventana principal no.
  - Aislado, el CDN de Zoom respondió 200 con CORS para `audio_simd.min.js`,
    `video.simd.wasm` y `js_audio_process.min.js`. Un worker `blob:` recibió
    `SharedArrayBuffer`.
- En la sesión real siguiente, el video del instructor llegó en negro y una
  conexión quedó en «Conectando con la transmisión…». Se retiró la cabecera;
  la prueba del protocolo exige ahora que no exista.
- Los avisos `DtlsTransport … incomplete TLS information` y `No DTLS-SRTP
  selected crypto suite` vienen de WebRTC de Chromium. Aparecen con
  transportes solo de datos (sin SRTP) y no indican un fallo de la llamada.
- Pruebas nuevas cubren:
  - límites de captura;
  - cabecera del protocolo;
  - pantalla completa sin vista previa;
  - reintento de señales;
  - aviso de manos;
  - lectura de respaldo.
- En desarrollo, el iframe se sirve desde `dist/zoom-runtime`. Tras cambiar
  `packages/zoom-runtime` hay que ejecutar `npm run zoom:build:prepared`.
  Ambos equipos necesitan esta versión: un instructor con una compilación
  anterior no procesa manos ni reacciones por la llamada.

## Estado de conexión del participante

El escenario vacío se estiraba solo al ancho de su contenido y quedaba pegado a
la izquierda. Ahora ocupa todo el escenario e integra el estado (esperando o
conectando) con un indicador animado, que respeta movimiento reducido. Se revisó
con una captura de Chrome sin interfaz a 1560 × 900 sobre la fixture local.

## Tercera ronda: galería, tutor y chat

- El tutor seguía llamando a `gemini-chat/client`. La clave de Google ya no llega
  al renderer, así que la solicitud se quedaba en «Pensando…» hasta el límite.
  Ahora usa `openai-chat/client`, con `stream: true`, `store: false` y sin
  herramientas.
- La verificación de política fallida por saturación mostraba «la organización
  debe habilitar IA». Ahora reintenta una vez y la distingue.
- Captura en Chrome sin interfaz, sobre la fixture con proveedor simulado:
  estado vacío y respuesta con el diseño del chat de SofLIA.
- Pruebas nuevas cubren:
  - galería del runtime con iniciales;
  - límite de avisos `sync`;
  - relectura y anuncio tras un cambio confirmado;
  - botón de participantes del alumno;
  - reintento de suscripción;
  - verificación reintentada del tutor.

## Pendiente

- No se ejecutó `npm run verify:pr`.
- Falta una sesión real con dos equipos. Debe validar la pantalla compartida a
  pantalla completa, manos y reacciones inmediatas, y la moderación de audio con
  la cuenta de Video SDK. También la continuidad al minimizar el aula y SofLIA.
- La causa de que Realtime no confirme la suscripción sigue abierta. Main
  registra ahora `[Estudio] Realtime <estado>` para identificarla.
