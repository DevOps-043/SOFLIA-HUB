## ADDED Requirements

### Requirement: Preparación legible en la identidad visual de cada producto
Las vistas SHALL reutilizar los tokens de su repositorio, permitir lectura en tema claro y oscuro y distinguir por texto el contenido reservado, compartible y publicado. Las acciones SHALL ofrecer foco visible y estados de espera, y el contenido largo SHALL ajustarse a paneles estrechos.

#### Scenario: Consultar y compartir un documento
- **WHEN** el instructor consulta un documento aplicable
- **THEN** distingue las secciones reservadas y públicas y su estado de publicación antes de compartirlo
- **AND** el participante visualiza únicamente las secciones públicas publicadas

### Requirement: Documentos completos y publicación por audiencia
El sistema SHALL generar los documentos de apoyo faltantes desde el plan y fuentes aprobadas, validar su integridad y permitir al instructor publicar únicamente las secciones destinadas al participante.

#### Scenario: Nueva generación de materiales
- **WHEN** termina una nueva generación de materiales de sesión
- **THEN** contiene instrumentos de evaluación, contingencias, plantilla de registro y aplicabilidad de los tres entregables condicionales

#### Scenario: Documento reservado
- **WHEN** un participante consulta la sesión con documentos publicados
- **THEN** recibe solo las secciones públicas publicadas y carece de respuestas esperadas y notas del facilitador

#### Scenario: Cambio de entradas
- **WHEN** cambian el plan o las fuentes que respaldan los documentos
- **THEN** la aprobación queda obsoleta y la entrega exige actualizar los materiales

#### Scenario: Cliente de primera entrega
- **WHEN** el cliente negocia preparación pero omite la cabecera de documentos
- **THEN** recibe bloques y notas con la forma anterior y sin campos de documentos

### Requirement: Preparación de sesión autorizada
El sistema SHALL conservar el plan por bloques y las notas de una revisión aprobada de Architect y entregar la preparación privada únicamente al instructor autorizado.

#### Scenario: Conducción en Hub
- **WHEN** el instructor abre una sesión con preparación recibida
- **THEN** Hub muestra la revisión, bloques en orden, duración y notas disponibles

#### Scenario: Participante consulta snapshot
- **WHEN** un participante autorizado consulta el estudio
- **THEN** Academy excluye toda la preparación privada y conserva sus recursos públicos

### Requirement: Compatibilidad y consistencia
El sistema SHALL admitir manifiestos anteriores y negociar campos de respuesta nuevos.

#### Scenario: Cliente anterior
- **WHEN** el cliente omite la cabecera de preparación
- **THEN** la respuesta conserva la forma anterior aunque el estado almacenado incluya preparación

#### Scenario: Plan incompatible
- **WHEN** el plan repite identificadores, sus duraciones son inconsistentes o refiere recursos ajenos
- **THEN** la entrega es rechazada antes de aplicar contenido parcial

### Requirement: Lectura privada adaptable en Hub
El teleprompter SHALL mantener el contraste del tema oscuro de Hub y permitir el acceso a todos los controles desde 360 × 200 px.

#### Scenario: Ventana compacta y título largo
- **WHEN** el instructor reduce la ventana con el tema claro de Hub
- **THEN** la reproducción, la velocidad y el cierre siguen visibles, los ajustes y atajos se pueden consultar completos y el guion se ajusta al ancho disponible
