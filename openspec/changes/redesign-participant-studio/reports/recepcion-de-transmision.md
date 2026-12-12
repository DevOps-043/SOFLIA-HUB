# Recepción de la transmisión en el aula del participante

12 de diciembre de 2026. Trabajo en la rama codex/panel-participante-sincrono.

## Comportamiento

El aula del alumno solicita el acceso automáticamente y espera la confirmación
en vivo en Video SDK si Academy aún reporta que está programada. Retiene el
material disponible durante la conexión y lo distingue de la pantalla que
recibe. El iframe permanece montado durante cambios de contenido y tamaño.

Al ingresar, reconectar o cambiar de sala, el adaptador consulta la pantalla
activa y valida su pertenencia antes de adjuntarla. La llegada posterior del
usuario que comparte también permite recuperar la fuente. Si cambia la sala
durante la espera, el adaptador descarta el resultado anterior. El evento del
proveedor mantiene la imagen al día y retira la fuente cuando deja de emitir.
[API de pantalla compartida de Zoom Video SDK](https://developers.zoom.us/docs/video-sdk/web/share/).

Video SDK intenta reproducir audio solo por el altavoz. Si el navegador
bloquea la reproducción, aparece «Escuchar la clase». Activar el micrófono es
una acción aparte. Si el proveedor deniega el
micrófono, el adaptador intenta restaurar la escucha previa. La llamada
Meeting conserva sus controles integrados.

## Verificación ejecutada

| Prueba | Resultado |
| --- | --- |
| Vitest focalizado: aula del participante, salas, entrada a Learning, dispositivos y adaptador Video SDK | 77 casos aprobados en seis archivos. Incluye ingreso sin botón, StrictMode, espera de Video SDK, reintento, fuente de otra sala, reconexión y micrófono denegado. |
| Chromium local a 1280×720 y 600×740 | La fuente envió tres diapositivas y señal de audio por WebRTC. El participante ingresó con la primera lámina ya activa y recibió las tres láminas. Se verificaron píxeles decodificados, audio recibido, micrófono apagado, escenario estrecho, vuelta al material académico y retiro del iframe al salir. |
| npm run zoom:build:prepared y node scripts/quality/smoke-zoom-runtime.mjs | Compilación y carga nativa aprobadas. El iframe notificó SDK_READY_ORIGIN=soflia-zoom://meeting y el smoke verificó los assets Video. |
| node scripts/quality/smoke-studio-program.mjs | Electron comprobó cinco muestras de imagen, cambio de contenido sobre la misma pista, mezcla y transporte de audio y aislamiento del receptor. |
| node test/manual/live-studio-runtime/smoke.mjs con la fixture Vite | SSE, chat bidireccional, deduplicación, moderación, salas, entrega, quiz y material aprobados. |
| npm run verify:pr para el ingreso automático | 8.041 pruebas aprobadas, cinco omitidas y cobertura de líneas de 65,39 %. |

La demostración interactiva local confirmó la conexión automática y permite
avanzar, detener y reanudar la fuente. Se abrió una actividad desde la vista
del alumno con video visible. Pantalla completa y vuelta a Clase conservaron
el receptor. Cambiar a Conversaciones y volver conservó el borrador.
La pestaña quedó disponible para interacción.

El chat privado de la prueba requería simular el snapshot de política y su
proveedor. Con ambos conectados, «Dame una pista» y un mensaje libre devuelven
respuestas identificadas como simuladas. El chat de grupo conserva su estado.
Se verificaron el chat privado en Chromium y 31 pruebas dirigidas de participante
y tutor. El proveedor real y las reglas de consentimiento se mantienen en Hub.

La prueba Chromium usó el [servidor académico de prueba](../../../../test/manual/live-studio-runtime/server.ts)
y el receptor de Hub con un adaptador local de Video SDK. La pista procedió de
un canvas de tres láminas y una señal sintetizada. Se capturaron ambos tamaños
del escenario con datos de prueba.

## Acceso en Academy

El catálogo de SofLIA mostró el taller «IA en la educación: diseña una
actividad de aula». Con la sesión disponible, Usuarios de SofLIA devolvió
FORBIDDEN y el enlace a In Live abrió el panel de alumno. Academy requiere un
administrador o propietario de la organización para asignar el curso a sus
miembros activos o habilitar instructores. La prueba de dos computadoras sigue
pendiente de una sesión de QA habilitada y las asignaciones correspondientes.
La comprobación no cambió accesos ni programación de Academy.
