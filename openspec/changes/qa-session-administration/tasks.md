## 1. Diagnóstico y contrato

- [x] 1.1 Leer plan/matriz e instrucciones, inspeccionar Academy primero y preservar worktrees previos.
- [x] 1.2 Inventariar operaciones existentes, elegibilidad confirmada y especificación.

## 2. Academy

- [x] 2.1 Migración reentrante: revisión, autorización bajo bloqueo, elegibilidad, edición y auditoría atómica.
- [x] 2.2 API y tipos: consulta de asignación/historial, edición administrativa, conflictos y mensajes por rol.
- [x] 2.3 UI administrativa accesible con confirmación, zona horaria y valores antes/después; acceso al catálogo organizacional.

## 3. Regresión local

- [x] 3.1 PostgreSQL sintético: permisos, estados, destino, integridad, auditoría y versiones concurrentes.
- [x] 3.2 Integración de API/UI, agenda Academy/Hub y acceso nuevo/anterior al estudio.
- [x] 3.3 Tipos, lint, suites y compuertas proporcionales; registrar fallos preexistentes.

## 4. Evidencia y cierre

- [x] 4.1 Actualizar documentación canónica y matriz con cobertura/evidencia/bloqueos.
- [x] 4.2 Revisión adversarial propia, correcciones y diff final.
- [ ] 4.4 Revisión adversarial independiente antes de archivar.
- [ ] 4.3 QA real autorizado de acceso audiovisual, estados e aislamiento de las fases 1 y 2.


## 5. Fase 2 · discrepancia del inicio en vivo

- [x] 5.1 Identificar la causa y definir confirmación auténtica, estados pendientes y compatibilidad.
- [x] 5.2 Migración transaccional idempotente de instancias y endpoint HMAC de Video SDK con aislamiento.
- [x] 5.3 Negociar session_status en Academy, main y renderer; invalidar por cambios de sesión.
- [x] 5.4 Mostrar confirmación pendiente/en vivo/cerrada y proteger la llamada ante respuestas tardías.
- [x] 5.5 Regresiones sintéticas: firmas, cuenta/aula, orden/duplicados, cierre, compatibilidad y UI.
- [x] 5.6 Verificar localmente, revisar adversarialmente y actualizar la matriz con evidencia y límites.

## 6. Fase 4 · P1 de programación híbrida

- [x] 6.1 Inspeccionar curso, plantillas, vínculos, autorización y efectos externos; especificar guía y reserva previa.
- [x] 6.2 Implementar diagnóstico por curso y enlaces directos desde In Live, con estados de carga/error y mensajes por rol.
- [x] 6.3 Reservar la plantilla antes de efectos externos; recuperar vínculo existente y conservar ID/preparación con reintentos coherentes.
- [x] 6.4 Cubrir SQL, API y UI con datos sintéticos, permisos, concurrencia y respuestas perdidas.
- [x] 6.5 Ejecutar verificaciones locales y revisión adversarial; registrar evidencia, baseline y límites.
- [x] 6.6 Actualizar documentación canónica, plan y matriz con casos cubiertos y pendientes, sin despliegue.

## 7. Integración y despliegue autorizados después de las fases locales

- [x] 7.1 Conciliar main de Hub y Academy preservando capacidades y verificar regresiones.
- [x] 7.2 Aplicar las cuatro migraciones de Academy y la de Architect en las instancias correctas; comprobar registro y permisos.
- [x] 7.3 Publicar Academy y Architect, verificar el commit publicado en Netlify y dejar Hub en main sin instalador.
- [x] 7.4 Actualizar matriz y evidencia operativa sin cerrar los casos reales pendientes.
- [x] 7.5 Configurar el webhook de Zoom Video SDK en Functions y verificar en producción los estados En vivo y Finalizada al iniciar y salir de Hub. [Evidencia](../../../docs/reports/qa-taller-ia-educacion/despliegue-2026-12-10.md#prueba-del-webhook-de-zoom-video-sdk-en-producción).

## 8. Fase 5 · P1 de apertura y autenticación

- [x] 8.1 Inspeccionar ambos consumidores, reproducir la causa y especificar el límite de confianza.
- [x] 8.2 Derivar enlaces de aula confiables al router nativo sin ampliar esquemas ni abrir medios.
- [x] 8.3 Mostrar la solicitud durante el login y descartar la referencia pendiente mediante el contrato IPC completo.
- [x] 8.4 Añadir guía de apertura y recuperación accesible en Academy, con traducciones.
- [x] 8.5 Cubrir navegación, autenticación y casos adversos con regresiones y QA visual local sintéticos.
- [x] 8.6 Ejecutar verificación y revisión propias; actualizar matriz, documentación y evidencia sin desplegar.

## 9. Fase 6 · P1 de preparación automática

- [x] 9.1 Inspeccionar creación, persistencia y lectura de preparación y especificar brechas verificadas.
- [x] 9.2 Reforzar la finalización atómica y persistir acuse sin alterar sesiones históricas.
- [x] 9.3 Mostrar estado de preparación autorizado en Academy y Hub con compatibilidad negociada.
- [x] 9.4 Cubrir programación nueva, integridad, reintentos, privacidad y lectura con datos sintéticos.
- [x] 9.5 Ejecutar verificación local, revisión propia y QA visual; actualizar matriz y evidencia sin desplegar.

## 10. Fase 7 · P1 de privacidad y aislamiento

- [x] 10.1 Reproducir brechas y cubrir rutas HTTP/SQL con instructor, participante y tenant sintéticos.
- [x] 10.2 Garantizar proyección por publicación y revalidación antes de entregar contenido privado.
- [x] 10.3 Proteger transporte y UI de Hub ante identidad/permisos cambiados y respuestas tardías.
- [x] 10.4 Verificar regresiones locales, revisar diff y actualizar documentación, matriz y evidencia.

## 11. Fase 8 · P2 de recuperación, título y medios

- [x] 11.1 Reproducir mensajes de carga y cambios de proveedor; documentar alcance desde la matriz.
- [x] 11.2 Añadir recuperación explícita de lecturas sin repetir mutaciones y explicar el título desde la plantilla.
- [x] 11.3 Verificar reproducción sintética y contratos de MP4/YouTube/Vimeo, conservando IDs y contenido.
- [x] 11.4 Ejecutar comprobaciones locales, revisar diff y actualizar matriz/evidencia sin publicar.

## 12. Integración de fases 5–8

- [x] 12.1 Registrar migración aplicada según confirmación del usuario en SofLIA Learning.
- [x] 12.2 Conciliar main remoto conservando evidencia y corrección de webhook, revisar diff del conjunto.
- [ ] 12.3 Completar gate global: Python 3.12, tipos/lint y regresiones QA aprobados; pendientes tres timeouts globales y métricas de cobertura.
- [x] 12.4 Integrar y comprobar despliegue de Academy; registrar entrega de Hub y pendientes del piloto.

## 13. Investigación de reutilización y regeneración

- [x] 13.1 Rastrear las validaciones históricas y reproducir la invalidación de Academy al cambiar solo el título de Hub; Architect 119/119 y Academy 22/22.
- [ ] 13.2 Especificar y corregir la reutilización de plantilla para imparticiones distintas, conservando idempotencia, autorización y aislamiento.
- [ ] 13.3 Separar vigencia pedagógica y cambios operativos sin rebajar validaciones ni exigir generación para asignar participantes.
- [ ] 13.4 Retomar configuración de 90 minutos con AlexEM y LordP y verificar aula/preparación independientes sin alterar la sesión histórica.

Evidencia: [investigación de reutilización](../../../docs/reports/qa-taller-ia-educacion/investigacion-reutilizacion-regeneracion.md).

## 14. Reconciliación del diseño original · 12 dic 2026

- [x] 14.1 Verificar los arreglos remotos de reutilización: Architect 4212301c y Academy 9e77348c3; SQL/servidor/UI y revocaciones tardías sintéticas.
- [x] 14.2 Confirmar revisión 1 de Academy como origen original para una edición QA independiente.
- [x] 14.3 Guardar recorrido de Architect sin tramo curricular QA, conservando materiales; revisión 13 y total 135 min.
- [x] 14.4 Ejecutar revalidación de 2.1, 3.1 y 4.1 sin generación y registrar que siguen bloqueadas por distribución.
- [ ] 14.5 Integrar recuperación histórica revisable de Hub, completar la reconciliación del plan asíncrono y volver a validar sin forzar marcas.
- [ ] 14.6 Programar y comprobar edición independiente AlexEM/LordP, copia automática, privacidad y acuse reales.

- [x] 14.7 Integrar recuperación histórica de borradores en main de Architect b9679f8b, con compuerta completa y 124 pruebas de impartición aprobadas. No acredita aplicación remota ni cierre de 14.5.
