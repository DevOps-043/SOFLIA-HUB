# Arquitectura frontend

Estado: vigente. Actualizado: 2026-10-25.

<!-- evidence: src/main.tsx -->
<!-- evidence: src/app/AppContent.tsx -->
<!-- evidence: src/app/AppWorkspace.tsx -->

## Entrada y composicion

### Ajustes de organización

La sección Organización de Ajustes se ofrece sólo a propietarios o administradores
activos de la organización seleccionada. [OrganizationSettingsSection](../../src/components/unified-settings/sections/OrganizationSettingsSection.tsx)
edita datos generales, logo, icono y colores mediante un formulario con guardado
explícito. El [servicio](../../src/services/org/settings.ts) usa una RPC SOFIA
cerrada por actor, organización y campos permitidos; no concede UPDATE directo.
Las imágenes PNG/JPEG/WebP de hasta 2 MiB usan un bucket específico, con rutas
inmutables y políticas administrativas. Cambiar de organización/sesión descarta
resultados tardíos. El contexto incorpora las confirmaciones sólo para la sesión
que guardó, actualiza nombre e imagen del menú y conserva la selección actual.

La [migración](../../database/sofia-learning/migrations/desktop-organization-settings.sql)
y su [rollback](../../database/sofia-learning/rollbacks/desktop-organization-settings.sql)
requieren aplicación remota autorizada. Sin la RPC se muestra un error accionable,
sin permitir cargas ni afirmar un guardado. El rollback bloquea el bucket nuevo
y retira la RPC conservando datos e imágenes existentes. Ver
[diseño y alcance](../../openspec/changes/configure-organization-settings/design.md).

El [chat flotante contextual](../../openspec/changes/floating-soflia-chat/design.md) reutiliza el ChatUI principal en presentación compacta únicamente desde las secciones de proyectos que no muestran su chat. El icono oficial abre un compositor interno de 380 px, con cabecera de 28 px sin marca/título, botones de icono para nuevo chat y modelos, asa de arrastre y minimización. El campo vacío mide 28 px y abrir con ratón no lo enfoca ni activa el resaltado de escritura; el acceso por teclado conserva el foco útil. El asa permite arrastrar o mover con flechas dentro de la superficie de la aplicación; posición y borrador sobreviven a minimizar, y los cambios de tamaño reajustan los límites. Sin selección activa de proyecto se ofrece una entrada compacta para preparar su chat autorizado, sin habilitar envíos en otra conversación. No crea una ventana del SO ni monta dos controladores de conversación. El ámbito de usuario/organización/proyecto y el cambio de conversación cancelan turnos obsoletos; la primera persistencia del borrador no corta su respuesta. El navegador usa exclusivamente su panel lateral ajustable y minimizable: no monta el lanzador ni el compositor inferior de proyectos y no reserva una franja inferior. Al minimizar el lateral devuelve ese espacio a la página; las selecciones externas vuelven a abrirlo. El chat lateral conserva el contexto visible del navegador, las conversaciones y el modelo seleccionado. Las vistas previas de archivos usan el diálogo interno sin desmontar el chat.

El chat lateral admite páginas con consultas o fragmentos en su URL, como Gmail.
Comprueba que la dirección completa se mantenga estable durante la lectura y
adjunta al turno la dirección saneada del DOM. Desde Inicio de SofLIA o una
pestaña en blanco, el chat envía el mensaje sin solicitar captura web.

`src/main.tsx` selecciona la superficie antes de importar el shell: `view=orb`
o `--view-mode=orb` carga `src/app/OrbApp.tsx`, con AuthProvider y tema, sin
gestores de conversaciones/carpetas/IRIS ni comprobaciones visuales del updater.
Conserva voz, herramientas, fuentes y reuniones del avatar. La ventana principal
carga `App`; `src/App.tsx` envuelve la aplicacion en
`AuthProvider`, renderiza `AppContent` y mantiene `UpdateNotification` global.
La [notificación de actualización](../../src/components/update-notification/UpdateNotification.tsx)
usa la tarjeta y los botones compartidos del tema activo. Presenta la versión
informada por el actualizador, una sola barra accesible durante la descarga y
las acciones disponibles en cada fase. Framer Motion anima el relleno y el
porcentaje visibles a partir del avance recibido. Si el sistema solicita
movimiento reducido, el indicador se actualiza directamente.
No se usa React Router: `ActiveView` es la union `chat | project | project-hub |
productivity | meetings | live-sessions`. `AppWorkspace` selecciona chat y herramientas
con render condicional; `AppContent` presenta la agenda y el aula de Learning.

En la ventana principal, una restauración que confirma la ausencia de sesión
revela el acceso sin esperar el mínimo de la introducción. La transición del
logotipo y el audio se conservan. La barra lateral, el espacio de trabajo y los
diálogos se importan al renderizar la sesión autenticada. La escucha de enlaces
y reuniones empieza en el shell de acceso para conservar eventos que llegan
antes del inicio de sesión.

`AppContent` coordina:

- autenticacion SOFIA/Lia y organizacion activa;
- managers de chat, carpetas e IRIS;
- tema y posicion de sidebar (`left`, `right`, `bottom`);
- enlaces compartidos y triggers de reunion recibidos por IPC;
- agenda de sesiones síncronas de la organización, estudio de diseño del instructor y lienzo del participante, independientes del navegador y del chat general;
- ventana normal frente a ventana `orb`;
- modales de share, folders y settings.

El intro de inicio dura 4200 ms, concede 700 ms adicionales al auth y anima la
salida 1250 ms. Son parametros UI en `src/app/AppContent.tsx`, no tiempos de SLA.

Reuniones, proyectos, agenda y aula se cargan bajo demanda con estados de espera;
las capacidades permanecen disponibles. Markdown histórico usa memo por texto
para evitar parsearlo otra vez por cada token de otro mensaje. No se recorta el
historial. El avatar limita actualizaciones visuales aproximadamente a 30 fps
cuando el navegador informa hasta 4 GB de RAM o hasta dos procesadores lógicos;
conserva voz/expresiones y respeta invisibilidad y movimiento reducido.

Los refrescos de chat y carpetas usan `src/services/visible-refresh.ts`: mientras
la ventana está oculta no inician lecturas periódicas; realtime conserva la
suscripción e invalida la vista para recuperarla al volver. Agrupan eventos en
50 ms y esperan a terminar antes de programar el siguiente poll. Las lecturas de
mensajes compartidas por refresco general y específico se unen por ámbito; los
resultados de otra sesión u organización y de hooks retirados se descartan.
El [alcance y la evidencia](../../openspec/changes/optimize-low-memory-runtime/reports/verification.md)
distinguen las mediciones locales del objetivo general de fluidez con recursos
limitados, expresado por el usuario mediante la analogía de 4 GB/Pentium.

El streaming de `src/hooks/chat-processor/process-message.ts` acumula todos los
fragmentos y publica texto intermedio como máximo cada 50 ms. Primer fragmento
inmediato, vaciado al terminar antes de esperar fuentes, y resolución completa
en stop/éxito/error; no añade timers. Si el proveedor pausa tras un fragmento
agrupado, ese resto se muestra con el siguiente fragmento o al finalizar el
stream. Fuentes, imágenes, herramientas y texto final no se recortan. La
actividad del avatar se deduplica por fase/expresión. Bootstrap descarta ajustes
tardíos de otro ámbito y contiene los rechazos de inicialización.

La pantalla de acceso monta `AppTitleBar` desde
`src/components/auth/AuthChrome.tsx`. La barra permanece encima del formulario
desplazable y reutiliza `WindowControls` para minimizar, maximizar/restaurar y
cerrar sin sesión, mediante `src/services/window-controls-service.ts` y la API
preload existente. La región libre de la barra permite arrastrar la ventana.
La tarjeta se centra en el espacio restante cuando cabe; si no cabe, se desplaza
verticalmente sin ocultar la barra.

### Recuperación de datos al iniciar sesión

La publicación de sesión reserva su espera antes de obtener los tokens SOFIA.
El wrapper de Project Hub espera las publicaciones pendientes antes de consultar
estado; después de diez segundos devuelve `SOFIA_SESSION_PENDING` sin adelantar
la llamada IPC. Las publicaciones siguen siendo concurrentes para no retrasar
logout; main conserva la validación de identidad y la revisión vigente.

La restauración Lia comparte intentos simultáneos del mismo correo y token, y
sincroniza el perfil una vez, en segundo plano. Un fallo del perfil no degrada una
sesión válida. Los eventos SOFIA difieren el trabajo al siguiente turno del bucle
para liberar el callback de Auth; `INITIAL_SESSION` lo cubre la restauración
explícita y logout cancela los eventos todavía programados.

La vista de conversaciones muestra carga durante dos intentos automáticos; sólo
al agotarlos presenta el error y su reintento manual. En la vista de chat el
mensaje accionable se concentra en ese panel, sin repetir el aviso en sidebar ni
en la banda superior. Proyectos recupera códigos transitorios hasta tres veces;
durante esos intentos muestra carga y conserva el rechazo real cuando persiste.
Desmontar cancela nuevos intentos; las solicitudes ya enviadas pueden terminar.
Ver [especificación y evidencia](../../openspec/changes/fix-login-data-loading/proposal.md).

### Adjuntos de contexto del turno

El compositor del chat admite dos origenes de contexto que comparten el area de
chips y el presupuesto del turno: las pestañas del navegador integrado y las
aplicaciones abiertas del equipo. `src/adapters/desktop_ui/chat-ui/` aloja
ambos: `input/TabAttachmentPicker.tsx` e `input/AppAttachmentPicker.tsx` para
elegir, `input/*AttachmentChips.tsx` para mostrar lo adjunto y
`app-attachments.ts` para armar el bloque que recibe el modelo.

Los dos difieren en cuando leen. Una pestaña resuelve su texto en `handleSend`
porque el navegador es nuestro y el contenido esta a una llamada. Una aplicacion
arranca su lectura al marcarse, porque el chip debe declarar la fidelidad real
—documento completo, texto de la ventana o captura— antes de que el usuario
envie: enterarse despues no le sirve de nada. Al enviar solo se espera lo que
siga en curso, y lo que no llegue se declara como no leido en lugar de retener
el turno.

## Apartado de proyecto dentro del workspace

El panel de proyectos reutiliza Sidebar, SidebarHeader, UserMenu, PanelResizeGrip
y las primitives Button/Card. La tipografía es la de interfaz existente
(`--font-system-ui`), también en títulos; el mockup no introduce una familia
distinta. Sus botones usan radios amplios y los iconos conservan la familia SVG
de trazo del Hub, sin dependencias nuevas.

`useProjectWorkspace` mantiene navegación y contexto por usuario, organización
y proyecto. El lateral cambia de contenido, conserva su envolvente flotante y
ofrece Nuevo chat, navegador, búsqueda y chats recientes. Las secciones cambian
la superficie principal sin pestañas o ventanas nuevas. En ancho reducido se
presenta el lateral compacto; la preferencia global de posición inferior se
conserva, pero este apartado usa una columna vertical para sus secciones.

Los proyectos de gestión cargan datos mediante Project Hub API y presentan
resumen, tareas, archivos/webs, colaboradores, métricas y actividad. Cada recurso
distingue carga, error y ausencia. Hitos/ciclos y detalle de equipos declaran la
capacidad no disponible del contrato actual; no se deducen de tablas o datos de
ejemplo. Las carpetas anteriores tienen el mismo lateral y conservan su dominio
de conversaciones y fuentes, sin convertirse en proyectos IRIS.

La lectura de `project_chat_bindings` es un adaptador de compatibilidad con el
contrato Lia existente y exige además que la carpeta figure entre las accesibles.
No crea carpetas por nombre ni inventa un vínculo. Si falta la tabla/vínculo o
los permisos, bloquea Nuevo chat para ese proyecto de gestión. El contexto de
carpeta se captura antes de guardar mensajes; los guards de las acciones de chat
descartan una selección tardía al cambiar de proyecto. El navegador conserva el
lateral en el layout y recibe sólo las conversaciones de ese proyecto, sin
publicar automáticamente historial o sesiones.

La implementación del panel no equivale a completar el almacenamiento portable,
los proveedores directos, las invitaciones externas ni las migraciones del plan.
Evidencia y límites en
[el reporte del panel](../../openspec/changes/add-portable-project-workspaces/reports/panel-implementation.md).

## Capas del renderer

| Ruta | Responsabilidad | Regla de dependencia |
|---|---|---|
| `src/app/` | composicion, vistas, notices, modales y triggers | puede usar hooks/components/services; no accede a Node |
| `src/components/` | pantallas y componentes de dominio | debe delegar I/O en services/hooks |
| `src/components/ui/` | primitives Button, Card, fields, Toggle, Badge, Select | no contiene reglas remotas |
| `src/hooks/` | estado coordinador y efectos | no crea clientes main ni secretos |
| `src/services/` | contratos renderer, Supabase y wrappers `window.*` | valida/normaliza respuestas y expone tipos |
| `src/contexts/` | sesion e identidad | SOFIA es principal; Lia se resuelve aparte |
| `src/lib/` | clientes Supabase y tipos compartidos | cada instancia usa storage key/config propia |
| `src/core/` | entidades/ports/use cases experimentales | no es aun la unica arquitectura del renderer |
| `src/adapters/` | adaptadores UI/infra de modulos migrados | implementa ports sin saltar preload |

## Flujo de datos

```text
interaccion UI
  -> componente / hook
  -> src/services/<dominio>
  -> window.<api> expuesta por preload  O  cliente Supabase renderer
  -> normalizacion/cache/estado React
  -> render de resultado, degradacion o error
```

Supabase renderer se usa para datos de UI; filesystem, procesos, canales, OAuth,
captura y automatizacion siempre cruzan preload. `createElectronSupabaseClient`
persiste sesiones en `localStorage`, deshabilita deteccion de sesion por URL y usa
fetch con timeout/retry controlados.

## Estado y cache

- Chat divide cache, remote, pending state, recovery y sync bajo
  `src/services/chat/`; no existe un store global de Redux.
  `sync.ts` coordina una pasada activa y una pendiente fusionada por identidad;
  `sync-pass.ts` conserva orden de borrados, conversaciones y mensajes. Los
  filtros pendientes se unen sin perder destinos; sólo una solicitud global
  amplía a toda la cola. El error de un lote no bloquea el siguiente.
  La revisión privada de sesión enlaza cada lote al sujeto/ciclo observado del
  SDK Lia y se libera al quedar ocioso; cierre/cambio impiden reconocer o publicar
  respuestas de otro ciclo. La cola persistida sigue disponible para otro intento.
  [Reconocimiento local y límites](../data/data-architecture.md#chat)
  explican protección del contenido nuevo y publicación de cache.
- Folder sigue el mismo patron bajo `src/services/folder/`.
- Auth se descompone en hooks de ciclo de vida, SOFIA, Lia y sign-out.
  El ciclo de restauración/eventos suscribe antes de leer y cancela la operación
  anterior al cambiar de evento o desmontar. Sus respuestas antiguas no publican
  identidad, contexto ni estado de carga. AbortSignal se propaga por recuperación
  y canje Lia para impedir pasos posteriores y liberar esperas de reintento.
  Login, SSO, reintentos y cierre comparten además un coordinador privado por
  proveedor. Una intención nueva revoca la anterior antes de esperar; una cola
  de una operación activa y una pendiente ordena mutaciones SDK y libera
  continuaciones sustituidas. El cierre retira perfil local inmediatamente.
  useAuthPublication separa publicación del modelo: revocación no espera tokens;
  publicaciones positivas comprueban señal y sujeto SDK. No revierte I/O enviado
  ni coordina ventanas/equipos. [Alcance y evidencia](../../openspec/changes/coordinate-authentication-intents/reports/verification.md).
- Settings usa carga/guardado y formularios por modal; la navegacion tiene once
  tabs declaradas en `src/components/unified-settings/settings-tabs.tsx`.
- Estado UI efimero (view, modal, sidebar) usa hooks locales; posicion/tema tambien
  se sincronizan con main cuando existe API.
- Las preferencias personales en `localStorage` se acotan al usuario activo con
  `scopedPreferenceKey` (`src/services/user-scope.ts`): favoritos y ajustes del
  navegador, modelo elegido y cache de ajustes personales. El ambito se fija en
  `useAuthProviderModel` durante el render, y al iniciar sesion se descarta lo
  guardado sin sesion. Una preferencia nueva que revele actividad del usuario
  debe usar esa clave, no una global.
- Borrar una conversacion es un borrado logico: se marca
  `conversations.deleted_at` en Supabase y ni la fila ni sus mensajes se
  destruyen. Esa marca es lo unico que viaja entre equipos; al cargar,
  `reconcileRemoteConversationDeletions`
  (`src/services/chat/operations/reconcile-deletions.ts`) la traduce a lapida
  local. Sin eso, el equipo que no ejecuto el borrado volvia a listar el chat y
  a subirlo desde su cache.
- Ademas queda una lapida durable por usuario
  (`lia_deleted_conversations_<id>`, `src/services/chat/tombstones.ts`) que
  sobrevive al sync. Los listados, la recuperacion de cache, el guardado de
  mensajes y la migracion de identidad la respetan: un borrado no se revierte
  porque el borrado remoto haya fallado en silencio.
- El cliente tolera que la migracion
  `database/lia/migrations/conversations-soft-delete.sql` no este aplicada:
  reintenta las lecturas sin el filtro y avisa una vez en consola, pero hasta
  ejecutarla los borrados solo valen en el equipo que los hizo.

## Estados visuales obligatorios

Cada pantalla remota debe distinguir carga, vacio, error, degradado y contenido.
Ejemplos existentes: `tool-library/ToolLibraryStates.tsx`, notices de Lia,
WhatsApp disconnected/pairing/unavailable y tarjetas de updater. Los nuevos
componentes deben reutilizar primitives y no depender de un `alert()` generico.

## Código y portapapeles del chat

Los bloques de `src/components/chat/markdown-renderer/CodeBlock.tsx` usan una
instancia acotada de highlight.js en `markdown-renderer/code-highlight.ts`, con
gramáticas explícitas para BAT/CMD, PowerShell, Bash, JavaScript/TypeScript,
Python, JSON, SQL, HTML/XML, CSS, Java, YAML y diff. La paleta compartida de
`src/index.css` mantiene colores claros sobre el fondo oscuro del bloque incluso
en el tema claro. El contenido se escapa; la prosa, los lenguajes desconocidos y
los bloques de más de 120000 caracteres se muestran como texto literal.

`src/services/clipboard-service.ts` reutiliza
`window.computerUse.clipboardWrite` y comprueba `success === true`. No cambia
permisos ni canales y respeta los rechazos del puente nativo. Sin puente, intenta
la API web en contexto seguro y después la selección temporal, restaurando el
foco y retirando el elemento auxiliar incluso si falla.
`src/hooks/useCopyToClipboard.ts` comparte estados de espera, éxito de dos
segundos y error con reintento entre bloques de código y citas. La copia general
del mensaje conserva su import compatible en `hooks/chat-processor/clipboard.ts`.
Siempre se copia el texto original, con sangría y líneas vacías, nunca el HTML
del resaltado. La clave del bloque se basa en su línea inicial para mantener su
estado durante respuestas en streaming.

## Seguridad del renderer

- `nodeIntegration: false`, `contextIsolation: true`, `sandbox: true`.
- Solo APIs expuestas por `contextBridge`.
- `SafeReleaseNotes` limita a 8000 caracteres y sanitiza el contenido antes de
  renderizar notas externas.
- URLs, archivos y comandos pasan a main; el renderer no los ejecuta.

## Deuda/limites documentados

- No toda la UI esta migrada a `src/features/<dominio>`; `components` y `services`
  siguen siendo la estructura dominante.
- `any` permanece en contratos legacy; TypeScript estricto no equivale a cero
  casts ni a validacion runtime.
- El bundle renderer mantiene advertencias de tamano registradas en reportes de
  verificacion; dividirlo requiere una iniciativa de performance separada.
- No existe libreria formal de rutas ni sistema i18n; el idioma operativo es
  espanol por politica del repositorio.


## Visor de entregables junto al chat

<!-- evidence: src/components/artifacts/ArtifactViewerProvider.tsx -->
<!-- evidence: src/components/artifacts/ArtifactViewerPanel.tsx -->
<!-- evidence: src/components/agents/TeamFiles.tsx -->

Las tarjetas de archivos del equipo abren `ArtifactViewerPanel` junto al chat,
con pestañas de entregables, vista previa/código cuando aplica, ampliación,
Guardar copia y apertura externa explícita. «Abrir archivo» en Herramientas usa
el selector del sistema. No necesita Word o Excel instalados para la lectura.
El visor comparte MarkdownRenderer y lectores existentes; tablas se representan
con texto escapado y los documentos/HTML en iframes aislados. Las presentaciones
del workspace conservan su visor existente. Para PPTX y Word se declara la vista
de contenido/lectura y se conserva el original para su aplicación de autoría.

El proveedor se remonta al cambiar chat, usuario u organización. Cada carga
activa descarta respuestas tardías; imágenes liberan sus blobs y PDF destruye su worker al cerrar.
En pantallas estrechas el visor flota sobre el chat y se puede cerrar; en escritorio
reserva espacio junto a la conversación. La carga, los errores recuperables y
los límites de vista son visibles.

En el navegador integrado, el visor ocupa el área del chat flotante y conserva
los límites nativos. PDF abre una página completa en un panel estrecho o
compacto. Texto y Página alternan en el mismo espacio y conservan el ajuste.
Editar incorpora notas de texto y resaltados sobre la página, un borrador por
archivo y guardado de la copia a través del selector nativo.
Word y HTML muestran un indicador hasta cargar su iframe;
Word usa el origen local de lectura con scripts denegados.


## Espacio de archivos adaptable

<!-- evidence: src/components/artifacts/useResizablePanel.ts -->
<!-- evidence: src/components/artifacts/ArtifactFileIcon.tsx -->

El panel Archivos combina búsqueda por nombre o trabajo, ámbito de conversación
y filtro por tipo. Presenta archivos locales abiertos en el chat y entregables
agrupados por encargo. El panel y el visor comparten la superficie flotante y
los tokens de ambos temas. La cabecera reúne la navegación y las acciones del
archivo. Una franja secundaria contiene los modos disponibles y las pestañas.

El editor Markdown ofrece formato en la selección y vista previa del borrador.
A partir de 740 px de ancho útil, la vista previa puede convivir con la escritura.
En paneles estrechos ambas vistas se alternan. El ajuste de ancho admite arrastre
y teclado, recuerda la preferencia y conserva la vista cargada al redimensionar.


<!-- evidence: src/components/PanelResizeGrip.tsx -->

El sidebar, el monitor de archivos y el visor reutilizan `PanelResizeGrip`.
Conserva la barra de 4 px y las alturas 32/64/96 px para reposo, hover y arrastre,
con el brillo original del sidebar. El color y el símbolo identifican el
formato en la cabecera, las filas y las pestañas.
