## ADDED Requirements

### Requirement: La clase continúa al salir del aula

El Hub MUST conservar la llamada del aula cuando la persona vuelve a la agenda o navega por otras vistas mientras la llamada está conectada o pendiente, y MUST requerir confirmación del instructor antes de abandonar la transmisión.

#### Scenario: Instructor vuelve a la agenda con la llamada activa
- **WHEN** el instructor pulsa Volver con la llamada conectada
- **THEN** el aula se oculta sin desmontarse, la llamada continúa y aparece «Volver al aula»

#### Scenario: Instructor pulsa Salir
- **WHEN** el instructor pulsa Salir o Cerrar aula con la llamada conectada
- **THEN** el Hub pide confirmación y solo abandona la llamada al confirmar «Salir de la transmisión»

### Requirement: Manos y reacciones llegan sin esperar a Learning

Con Video SDK conectado, el Hub MUST entregar manos levantadas y reacciones por el canal de comandos de la llamada, validar su esquema y remitente, y no publicar la mano como mensaje de chat.

#### Scenario: Participante levanta la mano
- **WHEN** un participante pulsa Levantar mano
- **THEN** el instructor ve su nombre en el indicador de manos y no se publica ningún mensaje en el chat

#### Scenario: Instructor llega después
- **WHEN** el instructor se conecta con manos ya levantadas
- **THEN** solicita una sincronización y los participantes vuelven a anunciar su mano

#### Scenario: Orden de un participante
- **WHEN** alguien sin rol de anfitrión envía «bajar mano» o «sincronizar»
- **THEN** el adaptador descarta la señal

### Requirement: El instructor modera el audio de la llamada

El instructor MUST poder silenciar a una persona o a todo el grupo, pedir que alguien active su micrófono y permitir o impedir que los participantes lo activen por sí mismos, mediante las APIs del proveedor.

#### Scenario: Micrófonos bloqueados
- **WHEN** el instructor desactiva que los participantes activen su micrófono y un participante lo intenta
- **THEN** el participante recibe un aviso y el micrófono permanece silenciado

### Requirement: El estado del aula no depende solo de Realtime

Mientras Realtime no confirme la suscripción, el Hub MUST consultar el snapshot periódicamente con la ventana visible y dejar de hacerlo al confirmarse.

#### Scenario: Realtime sin confirmar
- **WHEN** la suscripción no confirma durante 15 s
- **THEN** el chat indica que se actualiza cada pocos segundos y el estado se lee cada 3 s (instructor) o 5 s (participante)
