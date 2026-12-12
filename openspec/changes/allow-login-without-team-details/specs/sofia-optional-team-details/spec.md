## ADDED Requirements

### Requirement: Los detalles de equipo son opcionales para el acceso

El Hub MUST permitir el acceso con identidad SOFIA verificada, perfil disponible y al menos una membresía organizacional activa aunque no haya equipo asignado o SOFIA no pueda devolver los detalles del equipo.

#### Scenario: Lectura del equipo denegada
- **WHEN** un usuario con membresía activa y equipo asignado recibe un error al consultar sus equipos
- **THEN** el Hub permite el acceso y conserva su organización, con la lista de equipos vacía

#### Scenario: Membresía activa sin equipo
- **WHEN** las membresías activas del usuario no tienen equipo asignado
- **THEN** el Hub permite el acceso sin consultar el catálogo de equipos

#### Scenario: Membresía inactiva o desconocida
- **WHEN** el usuario carece de membresía activa o falla la lectura de sus membresías durante el inicio de sesión
- **THEN** el Hub deniega el acceso sin consultar el catálogo de equipos
