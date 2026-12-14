# Aula de sesiones de Learning

Estado: implementación local para pruebas; despliegue pendiente. Actualizado: 2026-11-18.

<!-- evidence: src/components/learning-live/LearningWorkspace.tsx -->
<!-- evidence: src/components/learning-live/ConnectedStudio.tsx -->
<!-- evidence: electron/learning-studio-access.ts -->
<!-- evidence: electron/learning-studio-realtime.ts -->
<!-- evidence: src/shared/live-studio.contract.ts -->
<!-- evidence: src/shared/live-studio-domain.ts -->
<!-- evidence: packages/zoom-runtime/runtime.ts -->

La entrada Sesiones síncronas, debajo de Navegador y Reuniones, abre la agenda de la organización activa. Learning verifica bearer y asignación académica. Seleccionar una sesión sustituye navegador, conversaciones y agentes por un aula React; no abre automáticamente medios ni pestañas externas. Sin llamada, Volver o Salir regresan a la agenda. Con la llamada conectada o pendiente, Volver minimiza el aula: sigue montada y oculta, y la barra «Clase en curso · Volver al aula» la restaura. El instructor confirma antes de salir de la transmisión; ver [continuidad y moderación](#continuidad-de-la-clase-manos-y-moderación-de-audio).

`ConnectedStudio` consulta el snapshot del estudio y selecciona Instructor o Participante exclusivamente con el `can_manage` de Learning. La primera vista conserva chat y estadísticas a la izquierda, escenario y escenas al centro, herramientas a la derecha y barra de medios compacta. La segunda recibe contenido, chat permitido, materiales, quiz publicado y prácticas. El selector de rol existe solo en las fixtures de prueba.

El panel usa Conectar sesión para el instructor y Unirme a la sesión para el
participante. Las etiquetas, ayudas y errores propios de Hub no nombran al
proveedor audiovisual ni muestran el estado técnico de Realtime. La suscripción
y la recuperación de snapshots se conservan. El runtime aislado selecciona Meeting
o Video SDK según el grant de Learning; las sesiones anteriores siguen con Meeting.
Video ofrece controles de audio, cámara y pantalla en español y recursos locales
versionados. El aula no muestra el bloque informativo de grabación automática; la preferencia
de disponibilidad posterior se administra exclusivamente en Learning.

## Agenda y acceso a gestión

### Apertura desde Academy (QA fase 5 · local, 2026-12-11)

El navegador integrado deriva únicamente `soflia://learning-session` válido
desde el documento principal de la pestaña activa y visible del origen Academy
configurado. Reutiliza el router de protocolo del sistema sin abrir otra pestaña.
La navegación Chromium se cancela antes de enviar la referencia. Las ventanas
nuevas requieren además referrer nativo del mismo origen; los subframes, las
redirecciones, otros comandos y las políticas bloqueadas conservan el rechazo.
No se deriva mientras un agente controla el navegador, cambia el ámbito o cierra
la aplicación. La política general del navegador sigue admitiendo solo sus
protocolos web existentes.

Durante el login se muestra la organización solicitada y se conserva la referencia
del aula. Duplicados no reinician SSO y una lectura tardía no reemplaza una petición
nueva. El SSO existente conserva PKCE/state y su ticket de un solo uso. Recibir un
enlace no concede acceso: el snapshot de Academy decide el rol y los permisos de
la cuenta autenticada; los medios requieren la acción de conexión habitual.

Descartar usa `learning-live:dismiss-pending`, restringido al documento principal
actual de Hub, con validación estricta de la referencia. Main solo elimina la
solicitud coincidente. Renderer conserva la solicitud y explica cómo reintentar
si no recibe confirmación. La guía accesible de Academy permite volver a la
agenda nativa cuando el navegador externo no abre Hub. Requiere una compilación
de escritorio con esta corrección; estar en main no actualiza clientes instalados.

Verificación nativa focalizada: `npm run browser:smoke:native -- --learning-opening-only --electron RUTA_ABSOLUTA`.
Comprueba eventos Electron y parser real con perfil temporal y servidor loopback;
no sustituye la pasada del instalador, Chrome ni el canje remoto de SSO.
Evidencia y límites: [fase 5 del QA](../reports/qa-taller-ia-educacion/fase-5-apertura-autenticacion.md).

La agenda separa Mi agenda de Organización/Clases que imparto e Historial.
Learning confirma permisos por organización; el rol global de plataforma solo
identifica la etiqueta y no sustituye la membresía ni concede permisos académicos.
El usuario alumno solo recibe próximas sesiones de cursos asignados; historial
requiere vista instructor y permiso académico, con denegación antes de consultar.
Los gestores abren el panel existente de Learning mediante una acción explícita;
la programación y sus confirmaciones no se duplican en Hub. La preparación del
aula sigue en Hub. El navegador de Learning conserva su autenticación propia.

El catálogo negocia `capabilities` mediante `X-Soflia-Catalog-Capabilities: 1` y
acepta `period: past` opcional. Sin esa cabecera conserva el cuerpo v1 anterior.
Main construye el destino de gestión desde el origen Learning configurado y el
slug validado; no acepta URLs remotas ni transporta credenciales por parámetros.
Renderer solo ofrece rutas de gestión o detalles de sesiones de ese catálogo.
En servidores anteriores se mantienen próximas/clases autorizadas y se ocultan
historial y gestión web que no hayan sido confirmados.

La función `live_catalog` de SOFIA Learning filtra inicio más duración de las
programadas antes de contar y paginar. Las sesiones que siguen en vivo permanecen
visibles aunque superen la duración prevista, hasta que Learning las cierre. Las sesiones vencidas sin cierre permanecen en historial como
«Sin cierre registrado», sin cambiar su estado. Su migración canónica es
`supabase/migrations/20261111110000_live_catalog_session_periods.sql` en el repositorio
Learning; requiere aplicación y publicación antes de habilitar todo el flujo.
El hook de Hub aísla solicitudes, reinicia página/permisos al cambiar organización,
revalida al recuperar visibilidad y programa un solo vencimiento sin polling continuo.

La fixture `test/manual/live-agenda` verifica cuatro perfiles con datos ficticios,
temas, historial, estados vacíos/error y ancho reducido, sin credenciales ni llamadas
multimedia. Ejecutar `node test/manual/live-agenda/verify.mjs`; guarda las capturas
en el directorio temporal. El diseño y la evidencia están en el
[cambio de agenda](../../openspec/changes/refine-live-agenda/design.md).

## Estado y autorización

Learning es dueño del estado académico; Hub no escribe contenido directamente en Supabase. La API `POST /api/auth/live/studio` valida cuerpo estricto de 32 KiB, bearer, organización y curso. Los comandos académicos identifican operación con UUID y revisión; una transacción serializa la sesión, revalida autorización y deduplica por actor/comando. El chat, actividades y permisos requieren confirmación del servidor. Las escenas de producción y sus vínculos se preparan localmente y no dependen de esa confirmación.

Realtime suscribe INSERT/UPDATE de `live_studio_revisions` con RLS académico. Solo circulan sesión, revisión y fecha; mensajes, respuestas, entregas y tokens nunca se publican. Cada invalidación recupera un snapshot autorizado; lecturas concurrentes se agrupan y respuestas tardías se descartan. Reconexión fuerza lectura. La presencia renueva un lease de 90 segundos cada 30; SQL fusiona solo el miembro actual y no publica revisión por latidos sin cambios visibles. No se ha ensayado capacidad de 500 usuarios; ese número es un límite defensivo del contrato.

El instructor puede publicar mensajes, cerrar/abrir chat, habilitar el acceso al botón de reacciones, restringir escritura, bloquear y restablecer acceso académico. El bloqueo no expulsa a un usuario ya conectado en Zoom; Zoom conserva su propia moderación audiovisual. Las estadísticas abarcan los últimos 100 mensajes retenidos, no un historial completo. Las reacciones son eventos independientes que flotan cinco segundos sobre el video; no crean mensajes. El instructor puede configurar de 0 a 300 segundos de espera entre mensajes de participantes (0 desactiva), con validación transaccional en Learning. «Interacciones con SofLIA» (o `/soflia`) guarda `moderation.soflia` en Learning; el valor ausente equivale a deshabilitado. Con el interruptor activo, un mensaje que menciona `@SofLIA` se publica con el mismo UUID del comando y Hub solicita `soflia_public`; Learning genera la respuesta, la guarda una vez y la devuelve en `tutor_replies`, que el chat anida bajo la mención. Learning sigue exigiendo IA habilitada en la organización y consentimiento vigente de quien pregunta. El campo solo viaja a clientes que envían `X-Soflia-Studio-Tutor-Settings: 1`; publicar Learning antes de Hub. Un rechazo de SofLIA (deshabilitada, sin consentimiento o un Learning que aún no conoce `soflia_public`) o de un comando solo muestra un aviso: únicamente una lectura del aula puede acreditar una revocación y cerrar el aula.

Los participantes reciben sus entregas y respuestas, sin claves de quiz, respuestas ajenas ni conversaciones de otras salas. Las salas académicas distribuyen identidades realmente conectadas por tamaño o cantidad; se puede visitar su chat y regresar al principal. Video SDK sincroniza las salas académicas mediante user_key firmado, crea destinos audiovisuales y asigna participantes conectados; quienes llegan tarde se incorporan al actualizar la lista del proveedor. Entrar espera confirmación audiovisual antes de cambiar la presencia académica y compensa un fallo. Meeting conserva su gestión de salas en la llamada.

## Preparación, materiales y reloj

### Caja de herramientas del instructor

El [teleprompter flotante](../../src/components/teleprompter/TeleprompterReader.tsx)
usa el tema oscuro de Hub independientemente del tema del estudio. La barra
mantiene reproducción, navegación, velocidad y cierre a la vista. «Ajustes de
lectura» reúne letra, opacidad, espejo, guía y modo fantasma. El pie indica la
protección de captura cuando está activa y «Atajos» muestra las combinaciones
registradas. En ventanas estrechas el título ocupa una fila propia.

El lateral derecho del instructor se organiza en secciones plegables con un
encabezado de una línea (título, conteo o estado y chevron): Conducción
(teleprompter, plan de sesión y notas privadas del ponente), Documentos,
Actividades (salas y prácticas), Reloj, Quizzes y Material. Conducción,
Documentos y Actividades empiezan abiertas; Reloj, Quizzes y Material, plegadas,
muestran en el encabezado el tiempo, el quiz en curso o el número de elementos.
Plegar una sección no desmonta su contenido: el reloj, sus alarmas y los
formularios conservan su estado. La preferencia de cada sección es visual y local
(`localStorage`, clave `soflia.live.toolbox-sections`) y se tolera un
almacenamiento bloqueado. Los documentos de la preparación son filas compactas con
chip de estado («Solo instructor», «Sin compartir», «Compartido», «No aplica»);
al desplegarlas se revisa el contenido para el grupo y el reservado, y se comparte
o retira con un botón pequeño. Un contenedor `studio-toolbox` reduce espacios bajo
300 px de ancho y pasa las acciones a una columna bajo 250 px, sin desbordes
horizontales.

### Preparación automática de plantillas híbridas (QA fase 6 · local)

Academy deposita el estado inicial y los assets de la plantilla aprobada en la
misma transacción que crea la sesión. Valida el contenido completo y registra
fecha/revisiones del primer depósito en su vínculo privado. Falta de preparación
o assets revierte la creación. No se crea otra sesión al reintentar ni se vuelve
a importar el contenido de una ya vinculada; una corrección posterior se conserva.

Hub solicita el acuse con `X-Soflia-Studio-Preparation-Receipt: 1`. Solo el gestor
académico recibe `snapshot.preparation_delivery`; una respuesta sin cabecera
conserva su forma anterior. El contrato sigue distinguiendo disponible, ausente,
modificada e indisponible, pero Hub ya no muestra el resumen del acuse en la caja
de herramientas (disponibilidad, publicación/preparación, fecha de carga ni
revisión de Engine). Solo una preparación ausente o sin comprobar se avisa al
instructor, con el botón Actualizar preparación, que solo consulta de nuevo; se
indica revisión sin programar otra reunión. El contrato rechaza acuses privados
para participantes y acuses disponibles sin la preparación correspondiente. No se
cambian SDK, IDs ni medios.

Requiere la migración `20261211120000_hybrid_preparation_receipt.sql` en Academy
antes de un despliegue futuro. Esta fase está verificada localmente y no desplegada.

### Salas de trabajo por actividad

El [panel de salas](../../src/components/learning-live/rooms/InstructorRoomPanel.tsx)
ocupa el área principal del instructor y conserva chat lateral y barra inferior.
Permite elegir una práctica, leer sus instrucciones, revisar equipos equilibrados
por tamaño o cantidad y abrirlos con confirmación de Learning. Después permite
renombrar salas, reasignar personas conectadas o previamente asignadas, identificar
personas sin equipo, visitar salas y revisar sus entregas personales. El cierre
requiere una confirmación explícita y conserva prácticas y entregas. Abrir otro
reparto o cambiar la práctica vinculada exige cerrar primero las salas actuales.

Las prácticas del manifiesto v1 aceptan `collaboration` opcional: `{ mode:
'individual' }` o `{ mode: 'teams', team_size: 4 }`, con tamaño propuesto entre 2
y 50. Architect propone; el instructor puede ajustar la distribución efectiva
sin alterar esa propuesta. Ausencia del campo significa que no hay propuesta;
una práctica individual no se puede abrir como actividad de salas. El receptor
está preparado; el productor Architect todavía debe adoptar estos metadatos.

La ampliación se negocia por `X-Soflia-Studio-Rooms: 1`; el snapshot devuelve
`rooms_version: 1`. Los comandos administrativos son `open_rooms`, `assign_room`
y `rename_room`, además de `close_rooms` ya existente. `room_activity` conserva
práctica, modo, valor efectivo y fecha de apertura. Todos usan el canal Studio,
autorización de instructor, CAS y deduplicación existentes, sin nuevas tablas o
migraciones. Servidores anteriores ofrecen distribución básica y el cliente
deshabilita vinculación y ajustes nuevos. Learning retira los campos ampliados
de respuestas destinadas a clientes anteriores, independientemente de la
negociación de reacciones.

Al entrar o visitar una sala, el escenario principal muestra la galería de personas
presentes. El lateral separa el [detalle de sala](../../src/components/learning-live/rooms/RoomWorkspace.tsx)
con integrantes, actividad y entregas del chat del equipo. En ventanas estrechas
se alternan galería y lateral con la barra inferior disponible. Se conserva el
acceso a materiales, quizzes y otras prácticas, incluso en salas sin actividad vinculada.

El selector de vista de la sala ofrece Solo video, Chat, Actividad y Ambos. Solo
video oculta todo el lateral. En escritorio, Chat y Actividad dejan únicamente la
sección elegida junto al video y Ampliar lateral le da todo el ancho. En ventanas
estrechas el selector cambia entre la galería y el lateral. Cambiar de vista
conserva el iframe audiovisual, los borradores y los controles inferiores.

La galería mantiene montado un único iframe. Video SDK confirma la subsesión activa
antes de mostrarlo y aporta cámaras, nombres y fichas para cámaras apagadas.
La galería admite hasta nueve fichas por página y verifica identidad de subsesión
con el ID del proveedor o el GUID confirmado de un usuario presente. Mientras se
confirma la llamada, Hub muestra solo la presencia académica de esa sala.
Meeting conserva su gestión audiovisual desde sus propios controles.
Los dos accesos a una práctica comparten un
[borrador por actividad](../../src/components/learning-live/usePracticeDrafts.ts)
durante la sesión. La entrega de equipo compartida no está implementada.

Reasignar retira la pertenencia anterior y vuelve al contexto académico principal;
entrar al nuevo equipo sigue siendo explícito. Video SDK distingue usuarios sin
asignación, usuarios asignados y personas que ya entraron. La preparación inicial
se pasa a `openSubsessions`; la reasignación utiliza `moveUserToSubsession` y el
regreso automático al principal para quien estaba dentro. El estado de audio y
video continúa separado de la confirmación académica. Referencia: [subsesiones
Video SDK](https://developers.zoom.us/docs/video-sdk/web/subsessions/).

La sala académica es la fuente de verdad y no espera a la llamada. Entrar,
visitar o volver envía primero `presence` a Learning; el audio y video sigue
después como mejor esfuerzo. Si la subsesión no está abierta o no se confirma, la
persona conserva chat y actividad de su sala y el escenario muestra la llamada
del grupo principal en lugar de una galería vacía. Un aviso compacto y
descartable en el escenario (y en «Tus salas» o el panel de salas) explica el
motivo con un código del runtime: cuenta sin subsesiones (`disabled`), instructor
fuera de la llamada (`no-host`), salas aún cerradas (`not-open`), sala en
preparación (`pending`) o fallo del proveedor (`error`). Solo `pending` silencia
una vez al participante; en los demás casos decide la persona y el aviso indica
que la clase la escucha. Nada impide reactivar el micrófono. El bridge recuerda
la sala deseada y entra solo cuando el SDK abre las salas o invita a unirse. Una
visita audiovisual falla de inmediato si las salas no están abiertas; ya no
prepara salas por su cuenta. El panel espera hasta 45 s una respuesta de la llamada.

El inicio de la llamada tiene tres plazos independientes. Hub espera hasta
30 segundos por el acceso de Learning, 20 por la carga del marco y 40 por la
confirmación de ingreso de Zoom. El mensaje `ready` solo habilita un envío de
`join`. Solo `connected` confirma el ingreso. Si expira una etapa, se ignoran
sus respuestas tardías. «Reintentar» vuelve a solicitar el acceso y conserva
el aviso de grabación del instructor. Desmontar el marco antes de `ready` no
envía `leave`, para que la comprobación de montaje de React en desarrollo no
invalide el arranque.

Si Zoom emite `Fail` o `Closed` antes de que termine `join`, el adaptador
espera el resultado de ingreso dentro de ese plazo. El aviso conserva la
etapa y el código numérico incluso si después llega `disconnected`. El código
200 agrupa varios motivos. Solo se traducen las categorías conocidas, sin
exponer mensajes libres del proveedor, firmas ni contraseñas.

Durante `join`, el iframe observa únicamente el POST de ingreso a
`https://zoom.us/wc/lsdk` y restaura el constructor XMLHttpRequest al terminar.
Conserva el estado HTTP, la aceptación inicial y el código numérico si existen.
Si el SDK cambia de transporte se mantiene el mensaje genérico. La aceptación
inicial no confirma la conexión. Ante un fallo de conexión en alta calidad se
puede reintentar en modo compatible con el aviso habitual de grabación y sin
cambiar la preferencia guardada.

Learning autoriza al instructor y Zoom exige que su conexión tenga el rol de
anfitrión (`isHost`) o administrador de sesión (`isManager`) para abrir salas.
Si `isSubsessionEnabled()` devuelve falso, el panel informa de la indisponibilidad
en esa llamada. El código 7500 (`SUBSESSION_ACCOUNT_DISABLE`) solo se muestra
cuando el SDK lo devuelve al ejecutar una operación.

Al conectar Video SDK se recupera la sala en la que Learning confirma presencia
y acceso, sin reenviar la presencia ni activar cámara o micrófono. Si cambia el
rol local de Zoom, el cliente que recibió el plan vuelve a sincronizarlo aunque
ya se hayan agotado los reintentos. Los cambios de micrófono o de rol de otra
persona no disparan esa sincronización.

En Video SDK 2.6.0, `createRooms` añade salas a la lista local (`rooms.push`),
pero cada indicación de salas del servidor reemplaza esa lista completa. Solo
cuentan las salas del plan vigente: se crean las que faltan y se abren solo esas;
las salas abiertas se cierran y recrean solo si falta alguna del plan. El paso de
«cerrando» a «cerrada» lo ejecuta el cliente anfitrión. Mientras tanto el bridge
anuncia `waiting` con un motivo visible (`detail`) y vuelve a sincronizar con un
sondeo acotado (1,5 s, hasta 10 intentos) además de los eventos del SDK. Cada
llamada del SDK de salas tiene 12 s de límite y las salas usan una cola propia,
separada de micrófono, cámara y pantalla. Un fallo llega al panel como estado
`error` con el motivo del proveedor y un botón Reintentar; un plan inválido
también. Si la llamada alcanza 50 salas, se pide reconectar la sesión.

Retirar una asignación académica no acredita que Zoom haya retirado su invitación:
la API de regreso puede conservarla. El bridge anuncia `unavailable` con motivo
`assignment_revocation` y el panel exige cerrar y reabrir salas para completar esa
revocación audiovisual. No anuncia `ready` mientras exista la asignación antigua.

Publicar Learning antes de Hub. Para revertir servidor, conservar el lector del
JSON ampliado o retirar previamente `room_activity` y `collaboration`; un servidor
antiguo con validación estricta no puede leer estos campos persistidos. La
[evidencia local](../../openspec/changes/develop-session-rooms/reports/verification.md)
no acredita un piloto con audio/video real.

El dominio valida escenas, material, prácticas y quizzes. Archivos privados de hasta 25 MB se suben por URL firmada; el servidor comprueba pertenencia de ruta, existencia, tamaño y MIME antes de publicarlos. Lecturas usan el mismo flujo. Crear o importar un quiz JSON no lo publica hasta que el instructor lo indique. Entregas y reloj se guardan en Learning; el reloj se representa a partir de hora de servidor sin escribir cada segundo. Al llegar a cero el temporizador emite un aviso breve sintetizado con Web Audio (sin archivos): el instructor lo controla con una preferencia local y puede activar «Sonido también para participantes», que se guarda como `clock.alarm` opcional (se omite cuando está apagado para no romper servidores anteriores). Quien entra con el tiempo ya vencido no escucha una alarma atrasada. El participante ve el reloj como un indicador grande con estados de urgencia (último minuto) y fin.

El manifiesto Engine versión 1 incluye curso, revisión y bancos de escenas/materiales/quizzes/prácticas. La importación valida el curso y aplica una preparación completa. Sus rutas de archivos ya deben pertenecer al bucket de esa sesión. Engine permite entregar láminas y prácticas aprobadas a una sesión programada, mediante un endpoint firmado de Learning y comprobación académica del actor. La preparación completa reemplaza el banco anterior; se rechazan excesos y revisiones antiguas sin truncado. Las notas y la guía se reservan al instructor; las respuestas correctas no se proyectan al participante. Es un contrato de preparación nuevo, no el manifiesto audiovisual `film.json`. El panel del instructor ya no ofrece importar el manifiesto manualmente: la preparación llega desde Architect/Academy al crear la sesión. La operación `import_engine` permanece en el contrato para compatibilidad.

El banco del instructor contiene escenas locales: láminas, fuentes de pantalla, imágenes y videos. Crear, seleccionar y quitar no envía comandos ni archivos a Learning. El contenido del manifiesto puede servir como preparación inicial; el participante conserva el contenido académico publicado y recibe la pantalla por Zoom. Las URLs firmadas académicas se renuevan a los 10 minutos; las URLs blob locales se liberan al quitar la escena o salir.

Una escena de pantalla exige elegir una fuente real con miniatura. Main custodia un vínculo efímero a pantalla, ventana o pestaña; no se enlaza por un nombre escrito. Compartir usa la fuente de la escena activa sin volver a elegirla y detener conserva su vínculo. Se puede Cambiar fuente si se cierra. Solo hay una captura local de pantalla a la vez; cambiar escena reemplaza sus pistas. Las pestañas siguen su navegación mientras exista la misma vista/perfil. No se conservan permisos de captura entre cierres del estudio.

## Medios y SDK

MediaDevices enumera dispositivos reales y captura solo después de una acción humana. Cada fuente tiene dueño, cancelación por generación y liberación al salir. Cambiar entrada conserva la fuente previa si falla. El medidor usa audio real sin retorno; el selector de salida prueba un tono cuando el entorno soporta `setSinkId`.

Al conectar la llamada se liberan las capturas de prueba, se conservan vínculos y
el SDK administra sus dispositivos. El micrófono se silencia por API y la cámara
desde sus controles oficiales. Compartir sigue iniciándose desde la llamada.
En modo directo main entrega la fuente ligada y cambiar escena detiene esa pista.
Con la llamada conectada, «Compartiendo» solo se muestra cuando el grupo recibe
la pantalla; una vista local de la fuente no cuenta como compartir.
En el escenario del participante la prioridad es: pantalla compartida, lámina
académica vigente y, por último, cámaras. Si hay lámina y alguien activa su
cámara, las cámaras se muestran en una ventana pequeña sobre la lámina; la
cámara propia del participante no reclama el escenario.
El instructor puede preparar una salida continua: el programa compone láminas,
pantallas autorizadas, imágenes, videos con audio opcional y pantallas del curso en un
canvas estable. La llamada captura un WebContents dedicado y conserva su pista
al pasar entre escenas. Una acción explícita puede añadir una captura local de cámara al canvas y un rótulo. Se informa si el dispositivo está ocupado; no se accede a internals del SDK. El audio de videos se enruta mediante Web Audio y una pista local aislada hacia Video SDK, sin retorno local ni captura global del equipo. Actívalo antes de compartir.
No se usan selectores DOM internos, métodos SDK inventados ni cámara virtual.

### Escenas y salida compacta
Un único monitor comparte espacio con el dock de escenas a todo el ancho. Los estados y controles de medios permanecen en la barra inferior. Las escenas
se seleccionan en filas compactas que se reparten en columnas cuando el centro lo
permite; cuatro filas quedan visibles sin desplazar el escenario a 1280×720. Solo
la lista de escenas largas tiene scroll interno. «Ocultar escenas» / «Mostrar
escenas», en el encabezado del escenario, pliega el dock para que el monitor use
toda la altura. El banco permanece montado: no se pierde la escena activa, no se
interrumpe compartir ni la salida y al mostrarlo se puede volver a seleccionar.
La preferencia es visual y local (`localStorage`, clave
`soflia.live.scene-dock`); si el almacenamiento falla, el dock se muestra.
Bajo ~860 px de centro los modos de vista quedan solo con icono (con nombre
accesible y título) y bajo ~700 px se oculta el estado de vista previa.
Activar salida prepara la pista continua por acción explícita. Una vez activa,
seleccionar una fila cambia directamente el programa mediante corte. Si falla
la carga, conserva la escena anterior y muestra el error. No hay controles de
efectos, duración ni contenido intermedio. Nueva escena conserva pantallas del
curso con texto y reloj opcional.
El banco es local, con una excepción: al mostrar una lámina académica importada
(directo o salida), el estudio envía `select_scene` para que el grupo vea esa
lámina como material de la sesión. Las escenas locales nunca se envían. En la
salida, una lámina con imagen se emite como imagen y vuelve al texto si la
imagen no carga.
La salida se prepara por acción explícita y
solo se identifica como compartida cuando la llamada confirma compartir. Antes
de pasar de compartir directo a programa se debe detener la pista directa.
Espera, inicio, receso y cierre se crean desde Nueva escena,
que permite personalizar título, descripción y cuenta regresiva. El reloj empieza
al pasar a programa y permanece en cero; no reactiva una pantalla o cámara.
No se puede quitar la escena actual del programa.
Durante el cambio se bloquea la edición del banco. Cerrar salida detiene compartir
y libera los recursos; no cambia la política de grabación ni repetición Learning.

Una ventana oculta recibe solo video del canvas mediante WebRTC local sin
STUN/TURN. Tiene preload exclusivo y se captura como WebFrameMain; nunca comparte
los paneles del instructor. La composición conserva ejecución en segundo plano
mientras la salida está abierta y restaura la política previa al cerrarla.
Las fuentes entrantes se validan antes del cambio y las salientes se liberan al
terminar. En movimiento reducido se usa corte; el intermedio conserva su duración
sin fundidos. [Plan y decisiones](../../openspec/changes/add-studio-transitions/design.md).

Meeting SDK 6.5.0 usa React 18.3.1 en un paquete privado con lockfile propio, sin forzar su instalación contra React 19 de Hub. Se compila al construir la aplicación y carga desde `soflia-zoom://meeting`, con CSP y protocolo que solo sirve documento y assets compilados. El iframe no comparte preload, identidad ni almacenamiento del renderer. Comunicación limitada por ventana, origen y nonce. La firma y ZAK se obtienen exclusivamente en Learning; no se guardan en disco ni se incluyen en URLs.

## Contratos y pruebas
El aula del participante separa escenario/actividades de una columna de conversación
que ocupa toda la altura disponible. Comparte iconos, tokens y chat académico con
el instructor, sin sus controles de producción. Una barra flotante reúne medios,
mano levantada, reacciones y un único acceso a salas asignadas. El espacio
final dentro de las listas permite alcanzar entregas o materiales mientras la
barra flota sobre la parte inferior de actividades, sin un hueco externo.
En contenedores estrechos se alternan Clase y Conversaciones sin desmontar borradores.
El asa de la barra permite moverla dentro del área de clase y contraer sus acciones.
Pointer capture mantiene el arrastre; umbral de movimiento evita confundir clic
con arrastre, y ResizeObserver ajusta límites. Flechas/Escape ofrecen alternativa
de teclado. Cuando Academy confirma que el alumno puede abrir el aula, Hub
solicita la conexión sin otro botón. Si Video SDK sigue programado, el escenario
espera la confirmación de inicio y solicita un acceso vigente al recibirla.
Los controles de pantalla completa y subtítulos aparecen al pasar el cursor o
enfocarlos y se mantienen visibles en equipos táctiles.
Ocultar o mover controles no cambia dispositivos ni conexión.

En Video SDK, el receptor consulta quién ya comparte pantalla al ingresar,
reconectar o cambiar de sala. Los cambios posteriores llegan por el evento
de pantalla compartida. El escenario distingue «Pantalla compartida» de
«Material de la sesión» y conserva el iframe mientras cambia entre espera,
contenido y cámara. Al ingresar a Video SDK se intenta reproducir solo por el
altavoz. «Escuchar la clase» permite iniciarlo si el navegador bloquea la
reproducción automática. La cámara y el micrófono requieren sus propios controles.
Los tamaños de paneles son estado visual de cada vista, con un separador común
accesible (`StudioResizeHandle`) y medición acotada por `ResizeObserver`. El alumno
ajusta chat y altura de actividades; el instructor ajusta ambos laterales y el
dock de escenas. El arrastre usa captura de puntero y desactiva temporalmente la
intercepción del iframe mediante CSS dentro de la región que se redimensiona.
Flechas/Home/End ofrecen el mismo ajuste; doble clic/Enter restablece y Escape
cancela. Al cambiar viewport se limita el valor efectivo, preservando la preferencia
para cuando vuelva a haber espacio. Los paneles y medios permanecen montados.
No hay persistencia, contratos HTTP/IPC, solicitudes de red ni permisos nuevos.

La ayuda individual Soflia responde mediante `soflia_private` de Learning, que
añade el contexto académico (curso, lecciones, escenas, materiales legibles y la
orientación general de la preparación) sin revelar el guion ni las notas del
instructor, ni claves de evaluación. Si Learning no está disponible, Hub responde con el
puente nativo de OpenAI (`openai-chat/client`) y solo el contexto visible del
participante: tema, práctica abierta, actividades, materiales y documentos publicados.
Antes de cada solicitud consulta el contrato workspace: identidad y sesión deben
coincidir, la organización debe habilitar IA y el consentimiento debe corresponder a
la versión vigente. Cada denegación conserva el turno en la conversación con su motivo:
«Aceptar política de IA y continuar» registra `consent` por una acción explícita; si la
organización no habilitó IA, solo un administrador ve «Habilitar IA en la organización»
(`policy` conserva telemetría y retención vigentes). El borrador nunca se pierde.

Soflia mira la transmisión solo por petición del participante: el botón de pantalla del
compositor o una pregunta sobre lo que se proyecta. Main captura el rectángulo del
escenario de la propia ventana (`learning-live:capture-stage`, solo marco principal,
una captura a la vez, JPEG ≤1024 px). El puente describe la imagen y la descripción se
añade a la pregunta bajo `[Transmisión actual — descripción automática]`, como contexto
no confiable que Learning compara con las escenas y materiales.

Cada respuesta ofrece Copiar y Guardar en notas. Los enlaces de la respuesta, de las
instrucciones de una práctica y los materiales se abren en el navegador integrado con el
aula minimizada; la llamada continúa y «Volver al aula» la restaura. Soflia no tiene
herramientas: abrir, copiar o guardar siempre es una acción del participante. La
conversación vive en memoria, con cancelación al salir, 70 segundos de espera y
límites de 2000 caracteres de entrada y 8000 de salida.

La pestaña Notas usa `learning-live:notes` → `POST /api/auth/live/notes` de Learning
(contrato v2 espejado en `src/shared/live-notes.contract.ts`). Learning deriva el curso de
la sesión; Hub solo elige la lección (Academy exige lección) y las notas viven en
`user_lesson_notes`, de modo que aparecen en el cuaderno de Academy. Operaciones:
`context`, `list` (filtros `lesson_id`, `query` y `tag`), `get` (detalle con HTML y
enriquecimiento IA), `create`, `update` (título, `content_html` ≤80 000 caracteres y hasta
20 etiquetas), `delete` y `assist` (SofLIA: resumir, explicar, preguntas de estudio,
mejorar redacción o pregunta libre ≤1000). Main limita el cuerpo a 128 KiB y la respuesta
a 1 MiB, da 45 s a `assist` y 15 s al resto, atiende una sola petición `assist` a la vez y
descarta la respuesta si la nota devuelta no es la solicitada (o de otra lección al crear).

El cuaderno replica la estructura del de Academy con los tokens del estudio: inicio con
búsqueda (espera de 300 ms), filtro por lección, chips de etiquetas, tarjetas con extracto,
lección, etiquetas, fecha e insignia de origen («SofLIA» o «Clase en vivo»), estados de
carga, vacío, sin resultados y error con reintento, y «Abrir cuaderno en Academy» con
`notebook_url` en el navegador integrado. El editor usa TipTap 3.35 (como Academy) con
barra de formato navegable por flechas, etiquetas con sugerencias y autoguardado tras
1,2 s con estado «Guardando… / Guardado / Error, reintentar»; una nota nueva se crea al
escribir su título. El HTML que llega de Learning se sanea con DOMPurify antes de
editarse. Los paneles «Enriquecimiento IA» (resumen, conceptos y etiquetas sugeridas de un
clic) y «SofLIA» (resultado en Markdown con «Insertar en la nota» y «Copiar») trabajan
sobre la versión guardada. La nota abierta vive en el aula, así que «Abrir en ventana»
muestra el mismo estado en un diálogo amplio. «Guardar en notas» desde una respuesta del
tutor pide lección, título y etiquetas y, tras guardar, ofrece «Abrir nota».

El tutor recuerda en su estado vacío que la conversación es privada: no se publica en el
chat del grupo y el instructor solo ve temas anónimos y agregados para mejorar la clase.

El participante puede calificar la clase (1–5 estrellas y comentario opcional ≤1000)
desde «Calificar clase» en su barra. Hub envía la operación `rate` del canal studio y
negocia `X-Soflia-Studio-Rating: 1` para recibir `my_rating` en el snapshot; main acepta
`rating` solo como respuesta de `rate`. La invitación aparece una sola vez por sesión
(memoria y `sessionStorage`): al pulsar Salir —con «Salir sin calificar» a un clic— o
como tarjeta no bloqueante cuando la sesión termina en Academy. No aparece si ya calificó.

Actividades y materiales se muestran como tarjetas con estado (pendiente, entregada, quiz
en curso). «Abrir en ventana» presenta el mismo panel en un diálogo amplio que conserva
borradores y la actividad abierta; mientras está abierto, el panel acoplado indica
«Volver al panel».

Los controles del padre usan ventana, origen, nonce y esquemas estrictos para
capacidades y captions. Video SDK reporta micrófono/cámara reales y subtítulos
cuando la cuenta/anfitrión los permiten. Meeting conserva sus controles oficiales
para las funciones no expuestas por el adaptador. Fullscreen incluye escenario,
controles y último subtítulo temporal, sin guardar una transcripción en Hub.
El Video SDK publica listas acotadas de dispositivos y selección confirmada por
la llamada. El padre valida los payloads y envía solo tipo/ID; el iframe comprueba
que el ID existe antes de cambiarlo. Fuentes apagadas conservan una preferencia
sin capturar; activas usan los métodos switch del SDK. Meeting usa su selector
oficial y no presenta la prueba local como configuración de llamada.

El chat académico conserva una sola fuente de mensajes en Learning, independiente
del transporte audiovisual; la mano levantada no se publica como mensaje. Submit serializado evita Enter duplicado, conserva
texto escrito durante el envío y nunca publica tras una restricción local conocida.
El servidor sigue siendo la autoridad. Realtime muestra conexión y reintento;
la recuperación completa vuelve a leer, suscribir y renovar presencia. Una
suscripción antigua pendiente no puede cerrar la de una sesión posterior.
Reacciones y mensajes son comandos distintos: los primeros tienen eventos de cinco
segundos aislados por sala, sin incrementar el chat. El intervalo de mensajes es
configuración del instructor y usa una marca separada de los últimos cien mensajes.
Learning aplica ambas cadencias en dominio y RPC bajo bloqueo de sesión, con hora
de base de datos. El cliente usa reloj monotónico relativo al snapshot para la
cuenta regresiva, y deja de actualizar el reloj cuando vence su plazo. HTTP 429
se clasifica `rate_limited` y no se reintenta como un fallo de red.

La ampliación del contrato se negocia por cabecera `X-Soflia-Studio-Participation: 1`;
los consumidores anteriores reciben el snapshot sin campos de participación.
La respuesta confirma `snapshot.participation_version: 1`; sin confirmación se
ocultan ajustes de cadencia y reacciones, conservando el chat y medios anteriores.
Hub mantiene la unión Meeting/Video del contrato existente; ampliar su esquema
no activa un proveedor Video en el servidor ni modifica su configuración.

## Continuidad de la clase, manos y moderación de audio

<!-- evidence: src/components/learning-live/instructor/useStudioCallSignals.ts -->
<!-- evidence: packages/zoom-runtime/call-signals.ts -->

`AppContent` conserva el aula montada mientras exista la referencia de sesión.
Fuera de la vista del aula, el contenedor se oculta sin desmontar el iframe.
La llamada, la pantalla compartida y los borradores continúan. Abrir Sesiones
o «Volver al aula» la restauran. Solo Salir, con confirmación del instructor, o
seleccionar otra sesión desmontan el aula. Mientras el estudio está suscrito,
main desactiva el throttling en segundo plano de esa ventana. Así, minimizar
SofLIA para presentar otra aplicación no ralentiza la llamada. Al cerrar el aula
restaura el valor anterior.

Con Video SDK, manos levantadas y reacciones viajan por el canal de comandos de
la llamada. Son JSON de hasta 512 caracteres validado con `studioCallSignalSchema`.
El adaptador descarta mensajes propios, inválidos o con más de una reacción por
segundo del mismo remitente. También descarta «bajar mano» o «sincronizar» de
quien no sea anfitrión o gestor. La identidad del remitente es su `user_key` firmado.
La mano no se publica en el chat ni se persiste en Learning. Al conectarse, el
instructor pide una sincronización y los participantes con la mano levantada la
vuelven a anunciar. Las reacciones se registran también en Learning con el mismo
identificador. El cliente que ya la mostró por la llamada no la repite. El
instructor filtra las reacciones si las desactivó o si bloqueó a su autor.

El instructor abre Participantes desde el dock o desde el indicador de manos.
Puede dar la palabra, lo que pide activar el micrófono y baja la mano. También
puede silenciar a una persona o a todos y permitir o impedir que los
participantes activen su micrófono. Usa `muteAudio`, `unmuteAudio`, `muteAllAudio`
y `allowAudioUnmutedBySelf` de Video SDK, solo con rol de anfitrión. La lista
excluye al instructor y a personas en salas. El participante recibe avisos al
ser silenciado, al pedírsele el micrófono o si los micrófonos están bloqueados.
Meeting conserva sus controles oficiales; ahí la mano no está disponible.

Si Realtime no confirma la suscripción, el estudio lee el snapshot cada 3 s
(instructor) o 5 s (participante) con la ventana visible. Deja de hacerlo al
confirmarse. Tras 15 s sin confirmación, el chat deja de mostrar «Conectando chat…».
Main registra el estado no `SUBSCRIBED` del canal, sin contenido académico,
para diagnosticar la causa. El aviso de inicio confirmado en Academy se retiró;
el de video conectado sin confirmación sigue visible porque permite actualizar.

En el participante, la pantalla compartida ocupa todo el escenario y la cámara
del instructor queda como miniatura en la esquina. El diseño usa una celda de
grid común y no depende del `position` del contenedor del SDK. La ventana
principal concede `fullscreen` solo a sus propios contenidos. Así funciona la
pantalla completa del escenario.

### Rendimiento de la pantalla compartida

El código de Video SDK 2.6.0 (`js_media.min.js`) muestra por qué la cámara era
fluida y la pantalla no. Envía pantalla por su ruta de video solo si
`isSupportVideoShareSend()`, que exige `SharedArrayBuffer`. 1080p exige además
8 núcleos y un permiso de la cuenta. Sin él usa la pantalla normal con
resolución limitada (`isSupportLimitResolutionNormalSharing`). El receptor
también se suscribe en `Low_End`.

Por eso existe la variante de alta calidad, predeterminada, en
`soflia-zoom://meeting/hq/index.html`. Solo ese documento recibe
`Document-Isolation-Policy: isolate-and-credentialless` y oculta `navigator.gpu`
al SDK para forzar el render WebGL. El primer intento de aislamiento, con WebGPU
disponible, dejó una cámara en negro. Si vuelve a ocurrir, cada persona puede
elegir «Compatible» en «Configuración de la llamada»; el iframe se vuelve a
montar y reingresa. La etiqueta de la pantalla compartida muestra la resolución
y los fps medidos por `share-statistic-data-change`. Así se puede comprobar la
mejora en una sesión real.

La captura se limita a 1080p y 30 fps, con prioridad de nitidez. Así, un
monitor 2K o 4K no satura el codificador. El aviso de WebRTC `Bundled payload
type collision` es solo un registro: Chromium acepta la negociación salvo que
se active `WebRTC-SdpBundlePayloadTypeCollisionCheck`.

Como en Zoom y Meet, quien comparte nunca ve su propia captura, sea pantalla,
ventana o pestaña. El iframe no la reproduce y muestra «Estás compartiendo tu
pantalla». En las vistas Pantalla y Combinada, la vista previa del instructor
muestra una tarjeta con la resolución enviada, «Ver participantes» y «Dejar de
compartir». La tarjeta cubre el monitor sin detenerlo: el canvas de la salida
sigue emitiendo. Así se evita el espejo infinito, que además cambiaba cada
cuadro y acumulaba retraso.

Las señales de la llamada reintentan hasta cuatro veces mientras se conecta el
canal de comandos. Sobre el escenario del instructor aparecen las manos
levantadas con «Dar la palabra».
Con Realtime conectado se conserva una lectura de respaldo cada 20 s.

### Galería de participantes y chat sin retraso

La vista previa del instructor tiene el modo «Participantes». El escenario del
alumno tiene el botón «Ver a los participantes». Ambos envían `set-view: gallery`
al iframe: la sesión principal muestra a todas las personas, con iniciales si
su cámara está apagada, hasta nueve por página. Fuera de la galería solo aparecen
cámaras encendidas, como antes.

Tras cada comando confirmado por Learning, salvo presencia, el cliente envía la
señal `sync` por la llamada. Es un aviso sin contenido. Quien la recibe relee
el snapshot de Learning en 120 ms y los avisos seguidos se agrupan. Así, chat,
actividades y moderación llegan en menos de un segundo aunque Realtime no
conecte. El adaptador acepta un aviso cada 250 ms por remitente. Sin Realtime, la
lectura periódica es de 3 s para ambos roles. La suscripción se reintenta en
segundo plano cada 30 s. El chat ya no muestra el estado técnico de la conexión
ni el botón para reconectarlo.

Cambio: [fix-live-class-continuity-and-moderation](../../openspec/changes/fix-live-class-continuity-and-moderation/proposal.md).

La grabación automática y sus repeticiones usan el contrato recordings dentro
del canal studio existente. Learning conserva runs/files/jobs privados y el
permiso de publicación; Hub observa recording-change y muestra el estado real.
Los instructores utilizan anfitriones centrales de Soflia. Activación y archivo
se describen en [operación de grabaciones](../operations/webinar-recordings.md).
La selección de pantalla usa la [interfaz local de compartir](ipc-and-integrations.md#selector-local-de-pantalla),
con miniaturas reales, búsqueda y categorías de pantallas, ventanas y pestañas
materializadas del navegador del Hub. Abrir o seleccionar una tarjeta no inicia
la transmisión: el usuario confirma Compartir. El Meeting SDK mantiene sus
controles de llamada, pero sus solicitudes de captura pasan por este selector
propio sin cuadros nativos de Windows. La lista permite elegir antes de que
terminen de cargar las miniaturas. En Video SDK, al compartir, el monitor del
instructor reproduce la pista aprobada por Electron. La vista combinada deja
la cámara en una esquina. Los modos Pantalla y Cámara cambian solo el monitor
local. La miniatura de una escena vinculada identifica la fuente antes de emitir.


Los cuatro canales nuevos son `learning-live:studio`, `learning-live:watch-studio`, `learning-live:unwatch-studio` y `learning-live:studio-event`. Pasan por servicio main, handler, allowlist, API preload y wrapper tipado. Se comparte un presupuesto de cuatro solicitudes; cerrar, cambiar de sesión o cancelar una suscripción pendiente invalida su generación y libera listeners/canales. Los errores se traducen sin devolver cuerpos ni secretos del proveedor.

La fuente del contrato y dominio es Learning: `node scripts/quality/sync-learning-studio.mjs --check` comprueba la copia de Hub. `LEARNING_CHECKOUT` permite señalar otro checkout de desarrollo. El paquete distribuido no depende de carpetas externas.

La fixture visual anterior en `test/manual/live-sessions/` conserva ejemplos de diseño. La prueba funcional en `test/manual/live-studio-runtime/` arranca con `npx vite --config test/manual/live-studio-runtime/vite.config.mts`. Ofrece dos identidades explícitas en localhost:4321, dominio compartido, servidor HTTP y eventos SSE. Su estado en memoria se pierde al reiniciar o recargar configuración de Vite. No autentica cuentas reales, no usa Supabase de producción y no simula un ingreso Zoom exitoso. La captura local sí usa dispositivos del equipo.

Las pruebas SQL de Learning ejecutan migración reentrante, RLS, autorización, idempotencia, CAS y presencia concurrente en PGlite. La prueba `node scripts/quality/smoke-zoom-runtime.mjs` ejecuta Electron oculto y confirma carga del frame con la CSP real y origen aislado; no acredita ingreso, audio o video de una reunión.

Despliegue, configuración y barreras pendientes están en [operación del estudio](../operations/live-studio-runtime.md). Los cambios anteriores de diseño quedan como antecedentes en [diseño del instructor](../../openspec/changes/design-instructor-live-studio/design.md) y [reinicio del aula](../../openspec/changes/redesign-live-sessions/design.md). La práctica guiada por orbe conserva su contrato independiente en [acompañamiento visual](autonomous-orb-guidance.md).

## Recuperación local y composición

Las escenas creadas localmente se guardan en IndexedDB por usuario y sesión, con hasta doce archivos de 25 MB y 100 MB acumulados. No se guardan URLs firmadas ni vínculos de captura. Al volver se recuperan archivos y textos; una pantalla requiere vincularse de nuevo. Las URLs blob se liberan al cerrar. Las escenas académicas recibidas desde Learning se actualizan por revisión y se mantienen separadas de la preparación local. Un error de cuota o almacenamiento se presenta sin anunciar guardado exitoso.

Audio del programa y salas automáticas se ofrecen en Video SDK; Meeting conserva sus controles existentes. La pista de audio se clona al compartir, por lo que detener una emisión no destruye el programa. La mezcla conserva la voz en la llamada; no captura otros sonidos del equipo. El compositor y sus nodos/pistas se liberan al cerrar o cambiar de identidad/sesión.

## Privacidad y respuestas tardías · QA local, 11 dic 2026

El contrato rechaza snapshots de participantes con preparación, acuse, claves,
quizzes inactivos, respuestas/entregas ajenas o documentos exclusivos del instructor.
Main y wrapper validan; la autoridad sigue en Academy. Ocultar controles no basta.
useStudioSession ordena respuestas por solicitud además de revisión: una respuesta
anterior no restaura permisos tras denegación/degradación. El snapshot está ligado
a organización/aula; AppContent remonta por cuenta y ConnectedStudio desmonta
medios por actor/rol. Sin nuevos canales IPC.

[Cobertura sintética y límites](../reports/qa-taller-ia-educacion/fase-7-privacidad-aislamiento.md).
Faltan cuentas QA reales separadas e instalación de Hub. TTL de URLs ya emitidas:
900 s; una copia descargada no se revoca. Sin despliegue.
