## Why

Las pruebas del aula síncrona encontraron fallos que impiden usarla en clase: las salas aparecen creadas pero nadie puede entrar, el participante ve la lámina 1 aunque el instructor cambie de escena y cualquier cámara tapa la presentación, SofLIA parece no responder y su interruptor del chat no se puede activar. Además, actividades, materiales y reloj son poco visibles y faltan notas y apoyo contextual de SofLIA.

## What Changes

- Salas: la presencia académica se confirma primero y el audio/video de la sala es un mejor esfuerzo con motivo visible; el runtime se une a la sala deseada cuando las subsesiones quedan disponibles.
- Escenas: el instructor publica `select_scene` solo para escenas académicas importadas; el escenario del participante prioriza pantalla compartida, luego lámina y muestra las cámaras como miniatura; la salida transmite la imagen real de la lámina.
- Panel del instructor: se retira «Importar preparación de Engine» (la preparación llega desde Architect/Academy) y se rediseñan quizzes y materiales.
- Reloj: indicador grande para el participante, alarma breve al terminar para el instructor y, si este lo habilita, para participantes (`clock.alarm` opcional).
- Actividades y materiales del participante: tarjetas con estado y botón «Abrir en ventana».
- SofLIA individual: responde con el contexto académico de Learning (`soflia_private`) y respaldo local; conserva el turno fallido con su motivo, consentimiento explícito y habilitación por administrador; puede mirar la transmisión a petición; copiar, guardar en notas y abrir enlaces en el navegador integrado.
- SofLIA en el chat del grupo: interruptor `moderation.soflia` persistido en Learning y respuestas a menciones `@SofLIA` anidadas en el chat.
- Notas: pestaña Notas conectada al cuaderno de Academy mediante `POST /api/auth/live/notes`.

## Capabilities

### New Capabilities
- `live-class-experience`: salas tolerantes a fallos audiovisuales, escenas sincronizadas, reloj con alarma, SofLIA contextual y notas en el aula.

### Modified Capabilities
- `studio-local-scenes` (RF-SCENE-001): las escenas académicas importadas publican su selección.

## Impact

Hub: renderer del aula, runtime `packages/zoom-runtime`, canales IPC `learning-live:notes` y `learning-live:capture-stage`, cabecera `X-Soflia-Studio-Tutor-Settings`. Learning: contrato del estudio (`clock.alarm`, `moderation.soflia`), compuerta de menciones, contexto del tutor y ruta `/api/auth/live/notes`. Sin migraciones. Publicar Learning antes de Hub. El bundle `soflia-zoom://` debe recompilarse (`npm run zoom:build:prepared`).
