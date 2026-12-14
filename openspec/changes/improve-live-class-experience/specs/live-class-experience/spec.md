## ADDED Requirements

### Requirement: Entrar a una sala no depende del audio y video

El Hub MUST confirmar primero la presencia académica en la sala y MUST tratar la unión audiovisual como un mejor esfuerzo que informa su motivo sin revertir la ubicación académica.

#### Scenario: Subsesiones aún no abiertas
- **WHEN** un participante pulsa Entrar y las salas de audio y video no están abiertas
- **THEN** queda en la sala académica con chat y actividad, ve el motivo del audio/video pendiente y el runtime se une cuando la sala esté disponible

### Requirement: El participante ve la escena elegida por el instructor

El Hub MUST publicar la selección de escenas académicas importadas y MUST mostrar al participante, en orden, la pantalla compartida, la lámina activa y después las cámaras.

#### Scenario: Cámara encendida durante una lámina
- **WHEN** hay una lámina activa sin pantalla compartida y alguien enciende su cámara
- **THEN** la lámina permanece en el escenario y las cámaras aparecen como miniatura

### Requirement: El temporizador avisa al terminar

El Hub MUST mostrar el temporizador de forma destacada al participante y MUST emitir un aviso sonoro breve al llegar a cero para el instructor y, solo si el instructor lo habilitó, para los participantes.

#### Scenario: Ingreso con tiempo vencido
- **WHEN** un participante entra cuando el temporizador ya terminó hace más de unos segundos
- **THEN** ve «¡Tiempo terminado!» sin escuchar una alarma atrasada

### Requirement: SofLIA no descarta preguntas en silencio

El tutor individual MUST conservar en la conversación cada pregunta rechazada con su motivo y MUST ofrecer la acción que corresponda: aceptar la política vigente, habilitar IA si la persona es administradora, reintentar o editar.

#### Scenario: Falta el consentimiento
- **WHEN** el participante pregunta sin haber aceptado la política de IA vigente
- **THEN** su pregunta permanece visible, el compositor queda vacío y aparece «Aceptar política de IA y continuar»

### Requirement: SofLIA usa el contexto de la clase sin revelar el guion

El tutor MUST responder con el contexto académico de la sesión y, solo por petición del participante, con una descripción de la transmisión actual; MUST NOT revelar el guion, las notas del instructor ni respuestas de evaluaciones, y MUST NOT ejecutar acciones por sí mismo.

#### Scenario: Pregunta sobre la lámina proyectada
- **WHEN** el participante pregunta «¿qué estamos viendo?»
- **THEN** Hub captura solo el escenario del aula, añade su descripción como contexto no confiable y Soflia relaciona la lámina con la clase

### Requirement: Notas del aula en el cuaderno de Academy

El participante MUST poder guardar respuestas de SofLIA o notas libres en una lección del curso de la sesión y verlas en el aula y en el cuaderno de Academy; Learning MUST derivar el curso de la sesión.

#### Scenario: Guardar una respuesta
- **WHEN** el participante pulsa Guardar en notas en una respuesta y elige una lección
- **THEN** la nota se crea en Academy y aparece en la pestaña Notas
