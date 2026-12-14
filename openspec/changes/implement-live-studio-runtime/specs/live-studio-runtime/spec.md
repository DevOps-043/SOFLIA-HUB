## ADDED Requirements
### Requirement: Colaboración autorizada y persistente
El sistema MUST derivar actor y rol en servidor, persistir comandos idempotentes y recuperar estado por Realtime.
#### Scenario: Participante restringido
- **WHEN** un participante con chat restringido envía un mensaje
- **THEN** Learning deniega la escritura y no publica un éxito local
#### Scenario: Reconexión
- **WHEN** Realtime se reconecta tras perder eventos
- **THEN** Hub recupera el snapshot autorizado y descarta respuestas obsoletas
#### Scenario: Integración aún no publicada
- **WHEN** Learning responde `401 UNAUTHENTICATED` desde su filtro web o la ruta studio está ausente (404/405)
- **THEN** Hub informa que el estudio aún no está habilitado, sin atribuir el fallo a permisos académicos del usuario
#### Scenario: Sesión vencida
- **WHEN** Learning responde 401 desde el handler bearer sin el marcador del filtro web
- **THEN** Hub descarta el acceso anterior al aula y, al consultar la agenda o el estado del aula, intenta renovar la credencial SOFIA de la misma cuenta y repite la consulta una vez
- **AND** si la renovación falla o el acceso vuelve a rechazarse, Hub solicita iniciar sesión nuevamente
- **AND** el rechazo académico 403 conserva su diagnóstico y el Hub no reactiva operaciones de escritura ni el ingreso audiovisual por su cuenta
#### Scenario: Sesión eliminada
- **WHEN** el handler responde 404 «Sesión no encontrada» después de un acceso válido
- **THEN** Hub revoca el aula y descarta el grant previo, sin confundirlo con una ruta no publicada

### Requirement: Preparación de Engine
El sistema MUST validar un manifiesto versionado de contenido de curso y mantener el acceso académico.
#### Scenario: Material de otro curso
- **WHEN** se importa un manifiesto cuyo curso no coincide con la sesión
- **THEN** el servidor rechaza la importación sin modificar el contenido

### Requirement: Medios y reunión reales
El sistema MUST distinguir captura local de conexión Zoom y liberar recursos al salir.
#### Scenario: SDK sin configurar
- **WHEN** faltan credenciales SDK en Learning
- **THEN** el panel informa que la conexión audiovisual requiere configuración
  administrativa en Learning, sin nombrar al proveedor ni afirmar transmitir
#### Scenario: Fallo al solicitar acceso audiovisual
- **WHEN** vence el plazo de la solicitud, falla el transporte o el Hub no puede validar la respuesta audiovisual
- **THEN** el panel distingue la etapa del fallo y el proceso main registra una categoría segura sin incluir el contenido de la respuesta ni credenciales
#### Scenario: Dependencia de ingreso audiovisual no disponible
- **WHEN** Learning rechaza el ingreso audiovisual con 503 y un motivo reconocido de grabación, cuenta anfitriona o acceso a datos
- **THEN** Hub presenta una indicación segura para ese motivo y reserva el aviso genérico para motivos desconocidos
#### Scenario: Rol del SDK
- **WHEN** un participante solicita ingreso
- **THEN** la firma usa rol participante aunque el cliente intente solicitar permisos de anfitrión
#### Scenario: Revocación del grant anterior
- **WHEN** un snapshot autorizado cambia el rol o deja de autorizar al usuario
- **THEN** Hub desmonta la reunión y descarta el grant anterior antes de mostrar otra vista

### Requirement: Presentación de la sesión en Hub
Hub MUST usar etiquetas de sesión sin nombres de proveedor en sus controles,
ayudas y errores audiovisuales propios. MUST conservar ingreso explícito del
instructor y automático del alumno, con sincronización autorizada y sin mostrar
la conexión técnica Realtime en el panel. Los controles oficiales dentro del
runtime externo conservan su implementación.

#### Scenario: Instructor o participante abre el estudio
- **WHEN** Learning confirma el acceso al aula
- **THEN** se ofrece Conectar sesión al instructor y se negocia automáticamente
  la conexión del alumno sin activar sus dispositivos de captura

### Requirement: Quiz de varias preguntas en sesiones síncronas
El instructor SHALL poder guardar y publicar un quiz con preguntas abiertas y de elección única. Academy SHALL conservar las respuestas con la sesión y calcular resultados por pregunta.

#### Scenario: Quiz mixto
- **WHEN** un participante responde una pregunta de cada tipo
- **THEN** puede recuperar ambas respuestas propias y solo se evalúa la de elección.

#### Scenario: Integridad
- **WHEN** se intenta responder dos veces, alterar un quiz respondido o enviar una opción inválida
- **THEN** Academy rechaza el cambio y protege las claves y respuestas ajenas.
