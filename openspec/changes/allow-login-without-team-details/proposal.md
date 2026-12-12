## Motivo

El Hub cierra la sesión tras un rechazo de lectura de `organization_teams` incluso cuando SOFIA autenticó al usuario y confirmó su membresía organizacional activa.

## Cambio

- Consultar equipos únicamente para membresías activas con equipo asignado.
- Conservar el perfil y la organización autenticados si el catálogo de equipos falla. La sesión comienza sin detalles de equipo.
- Aplicar el mismo comportamiento al acceso por contraseña, al acceso federado y a la restauración. Se conservan las comprobaciones de identidad y membresía.

## Capacidad

`sofia-optional-team-details` separa la disponibilidad del catálogo de equipos de la admisión al Hub. El cambio se limita al renderer.
