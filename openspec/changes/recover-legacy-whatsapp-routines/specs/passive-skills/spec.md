## ADDED Requirements

### Requirement: El dispositivo expone las rutinas heredadas de WhatsApp a su administrador

Integraciones de WhatsApp SHALL mostrar las rutinas locales heredadas con su identificador, programación y estado, sin exponer instrucciones ni números. La baja SHALL requerir autorización nativa del administrador y confirmación, incluso si WhatsApp está desconectado.

#### Scenario: Se perdió la conexión de WhatsApp

- **WHEN** un administrador consulta las rutinas heredadas del dispositivo mientras el canal está desconectado
- **THEN** puede consultarlas y retirar una rutina tras confirmar la acción

### Requirement: El destinatario gestiona sus rutinas heredadas en privado

El chat privado SHALL permitir listar y cancelar las rutinas heredadas cuyo destinatario sea el remitente verificado. La baja SHALL exigir la confirmación explícita del identificador y persistir antes de informar éxito.

#### Scenario: El identificador pertenece a otro destinatario

- **WHEN** un contacto intenta cancelar una rutina de otro número, o lo hace desde un grupo
- **THEN** el planificador conserva la rutina y el canal no revela sus datos

### Requirement: El planificador respeta el fin explícito de un monitoreo heredado

Una rutina recurrente heredada de WhatsApp con la orden final «Después del [fecha], detén el monitoreo» SHALL dejar de dispararse a partir del día siguiente en la zona horaria del cron. El registro vencido SHALL seguir disponible para consulta y baja.

#### Scenario: Se recupera una rutina vencida

- **WHEN** el planificador carga una rutina después de su fecha de fin explícita
- **THEN** conserva el registro sin iniciar el cron
