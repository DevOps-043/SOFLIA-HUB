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

## Cuarta ronda: calidad de la pantalla compartida

- En `js_media.min.js` de Video SDK 2.6.0:
  - `isSupportVideoShareSend()` devuelve falso sin `SharedArrayBuffer`.
  - `isSupportSendVideoShareFullHD` exige además `hardwareConcurrency >= 8` y el
    bit `SEND_1080P_VIDEO_SHARE`.
  - El control de suscripción es `High_End` solo con `SharedArrayBuffer`.
  - Esto explica por qué la cámara es fluida y la pantalla no.
- El código fuente de WebRTC (`pc/sdp_offer_answer.cc`) solo registra la
  colisión de payload type. Devuelve error únicamente con el experimento
  `WebRTC-SdpBundlePayloadTypeCollisionCheck`, que no está activo por omisión.
- La prueba nativa `smoke-zoom-runtime.mjs` exige ahora estos valores, y todos
  se cumplieron:

  | Variable | Valor esperado y obtenido |
  | --- | --- |
  | `COMPATIBLE_ISOLATED` | `false` |
  | `HQ_ISOLATED` | `true` |
  | `HQ_SAB` | `true` |
  | `HQ_WEBGPU` | `false` |
  | `HQ_ASSETS` | `true` |
  | `TOP_ISOLATED` | `false` |
- Sin credenciales de Video SDK locales no se pudo verificar que ocultar WebGPU
  evite el video en negro. Por eso existe el modo «Compatible» y el indicador
  de resolución y fps.

## Quinta ronda: sin efecto espejo

- El aviso de pantalla completa dependía de `displaySurface === 'monitor'`, y
  Electron puede no reportarlo para las fuentes elegidas por el selector nativo.
  Ahora la captura local nunca se reproduce en el iframe.
- La vista previa del instructor muestra una tarjeta mientras comparte, como en
  Zoom y Meet. Pruebas: el runtime no reproduce la captura en ningún video
  visible; la tarjeta ofrece «Dejar de compartir» y «Ver participantes».

## Sexta ronda: salas de audio y video

- En `index.esm.js` de Video SDK 2.6.0:
  - `createRooms` agrega con `addBreakoutRooms` (`rooms.push`); no hay API pública para borrar salas.
  - `openRooms` rechaza ids que aún no están en su estado.
  - `openRooms` espera `controlStatus === InProgress` sin plazo.
- La sincronización comparaba la lista completa con el plan. Tras un reparto
  anterior, la lista incluía las salas cerradas. Entonces cerraba las salas
  recién abiertas y repetía el ciclo, que coincide con la captura del usuario.
- Pruebas nuevas:
  - un nuevo reparto ignora las salas viejas y no vuelve a cerrar;
  - el límite de 50 salas;
  - el error con motivo y la visita rechazada no bloquean la cola de medios;
  - la etiqueta del panel.
- El simulador de las pruebas acumula salas como el SDK real.
- Se conservaron los cambios pendientes que ya estaban en `academic-rooms.ts`
  y `studio-call.ts`: límite de tiempo por llamada y estado `error` con detalle.

## Pendiente

- No se ejecutó `npm run verify:pr`.
- Falta una sesión real con dos equipos. Debe validar la pantalla compartida a
  pantalla completa, manos y reacciones inmediatas, y la moderación de audio con
  la cuenta de Video SDK. También la continuidad al minimizar el aula y SofLIA.
- La causa de que Realtime no confirme la suscripción sigue abierta. Main
  registra ahora `[Estudio] Realtime <estado>` para identificarla.
