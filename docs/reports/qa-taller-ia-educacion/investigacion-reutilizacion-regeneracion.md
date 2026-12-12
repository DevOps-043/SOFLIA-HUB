# Investigación · reutilización y regeneración

Estado: diagnóstico confirmado localmente, corrección pendiente. 11 dic 2026.

El usuario cuestionó la necesidad de regenerar para asignar el curso a otra
persona. La configuración de una sesión inmediata de 90 minutos con AlexEM
como instructor y LordP como participante se pausa para revisar esta restricción.
No se creó sesión ni se publicó una revisión durante esta investigación.

## Dos bloqueos independientes

Academy limita la plantilla a una única sesión, incluso ante otra solicitud o
revisión. El servicio scheduleHybridTemplate devuelve linkedSessionId al encontrar
el template_id. El SQL refuerza la unicidad por organización de origen, artefacto
y plantilla; la reserva usa la misma clave. La UI indica que otra reunión requiere
otra plantilla aprobada. DEC-QA-013/014 preservaron expresamente este comportamiento.
Es una restricción de modelado/programación, no una necesidad de generación de IA.
Una mera asignación de participante no requiere cambiar la plantilla.

Architect calcula la huella de vigencia de Academy sobre temario, recorrido
completo y agenda completa de Hub. assertAcademyPlans y
assertAcademyMaterialsCurrent rechazan planes/componentes con otra huella.
El registro histórico del 9 dic identifica DIALOGUE de la lección 1.1 como
perteneciente a otra distribución; el mensaje y la comprobación existían.
Eso no demuestra que su contenido fuera semánticamente inválido ni que asignar
otra persona requiriera regenerarlo. La explicación anterior confundió el bloqueo
técnico de publicación con un requisito de reutilización.

## Reproducción sintética con validadores reales

Se compiló y ejecutó la suite existente de impartición de Architect. Después,
se cargaron academyScope y assertAcademyPlans desde esa salida compilada.
Un documento híbrido sintético con una lección de Hub y otra de Academy acepta
su plan inicial. Al cambiar únicamente el título de la sesión de Hub:

- Las lecciones y módulos asíncronos permanecen idénticos.
- La huella routeHash cambia.
- El mismo plan antes aceptado se rechaza con «Regenera el plan de Academy:
  pertenece a otra distribución del recorrido híbrido.»

El acoplamiento es reproducible sin usuarios, datos remotos ni generación.
No se atribuye este cambio exacto como causa retrospectiva del caso remoto.

## Evidencia de código

Rutas relativas a cada repositorio; no son copias de implementación:

- Academy: apps/web/src/features/live/hybrid-publications.server.ts,
  CourseSchedulingGuidance.tsx y supabase/migrations/
  20261128124000_hybrid_review_and_schedule.sql y
  20261210140000_hybrid_scheduling_guidance.sql.
- Architect: apps/web/src/domains/course-delivery/lib/academy-scope.ts,
  services/academy-scope.server.ts y domains/materials/lib/
  material-component-distribution.ts; publicación invoca esa validación en
  domains/publication/hybrid-publication.service.ts.

## Validación y corrección pendiente

Architect: npm run test:course-delivery --workspace=apps/web, 119/119 aprobadas.
Academy: tres suites existentes de programación/guía, 22/22 aprobadas.
Estas pruebas acreditan el comportamiento actual, no la corrección del defecto.

La corrección propuesta debe permitir varias imparticiones explícitas de una
plantilla aprobada, con idempotencia por solicitud de impartición y copia inicial
independiente del contenido; conservar sesiones, respuestas, grabaciones y
permisos anteriores. También debe distinguir cambios pedagógicos que requieren
revisión de cambios operativos, evitando invalidar todo Academy por la agenda de
Hub. No basta ocultar el mensaje ni cambiar hashes para hacer pasar el contenido.
Falta especificar e implementar ese cambio en servidor, SQL y UI con regresiones.

Antes de esta investigación se inició en la UI el reintento pendiente de la lección
1.1. Su resultado no fue comprobado después; no se afirma que haya terminado,
fallado o sido cancelado. No se iniciaron más regeneraciones en esta investigación.
La sesión histórica y su grabación no se editaron. LordP no quedó asignado.

## Continuación verificada · 12 dic 2026

El diagnóstico del 11 dic fue corregido prospectivamente por el compañero:
Architect 4212301c conserva contenido compatible; Academy 9e77348c3 permite
ediciones independientes desde una plantilla. Se verificaron 120 + 49 pruebas
Architect y 57 + 4 Academy, con dobles de proveedores y PostgreSQL embebido.

El usuario eligió conservar el diseño original. En Academy se confirmó revisión
1 aprobada, 45 + 90 min, con formulario de nueva edición disponible para AlexEM.
En Architect, con autorización del usuario, se guardó revisión 13 retirando el
tramo curricular QA. El material de la sesión principal quedó idéntico. No se
creó aula nueva ni se modificó la sesión histórica.

Se revalidaron 2.1, 3.1 y 4.1 sin generar; siguen rechazadas por distribución.
La conservación de huella del arreglo nuevo no reconcilia retrospectivamente
este paquete mixto. La recuperación local añadida en el OpenSpec de Architect
reuse-hybrid-workshop-materials permite recuperar autoría de Hub con revisión
explícita; no inventa el plan asíncrono perdido ni aprueba sus componentes.
La reconciliación de Academy y aprobación conjunta siguen pendientes.

La recuperación histórica quedó integrada en main de Architect b9679f8b.
Compuerta completa aprobada, incluidas 124 pruebas de impartición. Las cuatro
regresiones nuevas cubren el historial por curso/tenant, hash previsualizado,
dependencias cambiadas, permisos de revisor y edición tardía. El componente
real se comprobó en navegador local con confirmación obligatoria y conflicto.
Aplicación remota de esta recuperación y plan asíncrono siguen pendientes.
