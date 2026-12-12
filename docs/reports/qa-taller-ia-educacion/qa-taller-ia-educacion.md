# QA de producción · IA en la educación

Actualización operativa del 10 de diciembre: Hub integrado en main; Academy y
Architect publicados con sus migraciones, bajo autorización explícita. Los
resultados originales se conservan como evidencia histórica. El inicio y el fin
por webhook de Video SDK se verificaron en una sala de QA sin alumnos. El piloto
del taller sigue pendiente. [Prueba en producción](despliegue-2026-12-10.md#prueba-del-webhook-de-zoom-video-sdk-en-producción).

Corte del 9 de diciembre de 2026 alrededor de las 17:02, hora de Ciudad de México (UTC−06:00). Curso «IA en la educación: diseña una actividad de aula». Organización SofLIA (`soflia`), salvo las pruebas de aislamiento de Empresa Demo (`pulsehub`).

- **Entrega confirmada en Academy.** El historial de esta prueba registra una entrega para la sesión `61eac917-2a6c-43ac-bf3b-cb7579df76de`. El 9 de diciembre, el taller aprobado volvió a mostrar «Preparación de las sesiones», el título de la actividad, «Ver preparación y documentos» y un enlace a esa misma sesión. [Talleres híbridos](https://soflia.ai/soflia/instructor/hybrid) · [Sesión en Academy](https://soflia.ai/soflia/instructor/in-live/61eac917-2a6c-43ac-bf3b-cb7579df76de).
- **Preparación visible en Hub de escritorio. Pendiente.** El criterio de aprobación exige abrir el aula con la cuenta QA instructora y observar el título y el contenido de la preparación dentro de la aplicación.

## Pruebas realizadas

| Plataforma | Rol · organización | Paso y resultado esperado | Resultado observado | Hora CDMX |
|---|---|---|---|---|
| Architect | Instructor · SofLIA | Enviar el taller con el MP4 interno de la lección 1.1. | **Fallo inicial.** «Video de «Lección 1.1: Clasificación inicial de usos y límites»: El archivo requiere una referencia de Storage aprobada y única.» Referencia `c6cf56a4-d23d-470d-b8d3-4cb78eced0b2`. El taller se aprobó posteriormente en Academy. | Hora del intento no registrada. |
| Architect | Instructor · SofLIA | Comprobar las fuentes asignadas al taller aprobado. | **Verificado.** Cuatro de cuatro videos asignados. La lección 1.1 conserva el MP4 interno y las otras tres muestran YouTube. El artefacto actual no aporta evidencia de reproducción ni contiene un caso Vimeo. [Artefacto en Architect](https://soflia-coursegen.netlify.app/soflia/admin/artifacts/4047ad33-da73-445b-bdda-4f1aa69ac878). | 9 dic · ~14:58 |
| Academy | Instructor · SofLIA | Observar el taller recibido y aprobado. | **Verificado.** «Aprobado · Revisión 1». El detalle muestra cuatro lecciones de Academy y el tramo de Hub de 90 minutos. La primera consulta mostró «Failed to fetch», sin referencia visible. La recarga y un reintento abrieron el detalle. [Talleres híbridos](https://soflia.ai/soflia/instructor/hybrid). | 9 dic · ~15:00 |
| Academy | Instructor · SofLIA | Comprobar que el curso QA está libre de alumnos reales. | **Verificado en la revisión actual.** El curso exacto muestra «Aún no hay alumnos asignados». Esa comprobación corresponde al 9 de diciembre. [Estadísticas del curso](https://soflia.ai/soflia/instructor/statistics/33ed1af1-cb0f-4ceb-8339-bdbda31c95e6). | 9 dic · 14:59 |
| Academy | Instructor · SofLIA | Registrar una reunión de 90 minutos y su enlace. | **Reunión histórica verificada.** Academy muestra «Diseño y prueba de una actividad de aula con IA», 90 minutos y «Abrir Soflia Hub». El título actual difiere de «QA interno · IA en la educación», solicitado al programar. [Sesión en Academy](https://soflia.ai/soflia/instructor/in-live/61eac917-2a6c-43ac-bf3b-cb7579df76de). | Programada para el 8 dic · 08:20. Revisada el 9 dic · ~14:58. |
| Architect → Academy | Instructor · SofLIA | Entregar la preparación una sola vez a la sesión seleccionada. | **Entrega confirmada en Academy.** La ejecución previa registró una entrega. La revisión actual encontró la preparación vinculada a la misma sesión. El texto literal y la hora del acuse original no constan en la evidencia disponible. | Hora original no registrada. Vínculo comprobado el 9 dic · ~15:00. |
| Academy · automatización | Administrador e instructor · datos sintéticos | Proteger el alta de instructor y conservar el anfitrión de Zoom al repetirla. | **17/17 pruebas aprobadas**, más lint y tipos dirigidos. Se comprobó la confirmación previa, la visibilidad por rol y que repetir el alta conserva la vinculación de Zoom. | 8 dic · antes del despliegue |
| Netlify → Academy | Despliegue · producción | Publicar la revisión con el control de acceso. | **Verificado.** Netlify publicó `0ad06d9a2` y devolvió estado `ready`. [Despliegue en Netlify](https://app.netlify.com/projects/soflia-learning/deploys/6b182300be14beafb68fa822). | 8 dic · 09:36:14 |
| Academy | Administrador · SofLIA | Ver el formulario **In Live → Acceso de instructor**. | **Verificado.** La página mostró el formulario y el botón «Habilitar instructor». El formulario se verificó antes de habilitar a AlexEM. [In Live](https://soflia.ai/soflia/instructor/in-live#programar). | 9 dic · ~14:57 |
| Academy | Administrador · SofLIA | Habilitar el acceso de instructor de AlexEM, miembro activo de SofLIA. | **Alta confirmada.** Academy mostró «Acceso de instructor habilitado para [correo oculto]». | 9 dic · 15:11:20 |
| Academy | Instructor QA AlexEM · SofLIA | Entrar a In Live con la cuenta de AlexEM e identificar cursos disponibles. | **Acceso verificado.** In Live abrió con Alexis Mendoza. El selector mostró «Todavía no tienes cursos disponibles para programar una sesión». El catálogo administrativo mostró a Pedro como instructor del taller QA y «0 Estudiantes». | 9 dic · 15:17:04 |
| Academy | Administrador · SofLIA | Reasignar el taller QA a AlexEM y comprobar el selector de In Live. | **Verificado.** Tras guardar la configuración, el curso «IA en la educación: diseña una actividad de aula» apareció en In Live de AlexEM. El catálogo había mostrado «0 Estudiantes». | 9 dic · ~15:20 |
| Academy | Instructor QA AlexEM · SofLIA | Programar «QA interno · IA en la educación», reunión de 90 minutos con inicio previsto a las 15:35 CDMX. | **Bloqueado.** «Selecciona una plantilla aprobada en Talleres híbridos». Esta sección ofrece «Ver sesión programada» para la plantilla, que ya está vinculada a la sesión histórica. No se creó otra reunión ni apareció referencia de soporte. | 9 dic · ~15:21 |
| Academy | Instructor QA AlexEM · SofLIA | Abrir el aula histórica desde «Talleres híbridos». | **Acceso denegado en Academy.** «No tienes asignado este curso». El aviso apareció al abrir la ficha de esa sesión, aunque el curso ya figuraba en In Live de AlexEM. No apareció referencia de soporte. | 9 dic · ~15:23 |
| Hub de escritorio | Sesión de escritorio activa · SofLIA | Revisar la agenda y el historial del escritorio. | **Comprobación parcial.** «Tu agenda está despejada» y «Aún no hay historial» (0 sesiones). La identidad activa del escritorio no se verificó. La preparación sigue pendiente de confirmación en Hub. | 9 dic · 15:24:00 |
| Architect | Administrador · SofLIA | Guardar un segundo tramo de 90 minutos con una actividad sintética y actualizar su plan. | **Guardado.** «QA interno · IA en la educación». El recorrido muestra 180 minutos en Hub y 45 en Academy. Los dos planes de Hub se generaron. | 9 dic · revisión de las 16:25 |
| Architect | Administrador · SofLIA | Aprobar el plan completo y publicar la nueva revisión. | **Bloqueado.** «Regenera el plan de Academy: pertenece a otra distribución del recorrido híbrido.» Dos regeneraciones del plan de Academy volvieron de la iteración 2 a la 1. Publicar sigue deshabilitado. No apareció referencia de soporte. | 9 dic · ~16:25 |
| Architect · SofLIA Engine | Administrador · SofLIA | Identificar el fallo de regeneración del plan de Academy. | **Causa confirmada.** El módulo 1 registró INSTRUCTIONAL_PLAN_GENERATION_FAILED: «Module 1 generation failed: El plan no conserva una correspondencia exacta con los IDs de las lecciones del temario.» El prompt activo INSTRUCTIONAL_PLAN v1.0.0 de SofLIA omitía la lista de lecciones. Se dejó preparada la corrección en Configuración, pendiente de guardar. | Fallo del 9 dic · 16:18:17. Diagnóstico · 17:01:51. |
| Architect | Administrador · SofLIA | Corregir el prompt y regenerar el plan de Academy con los IDs del temario. | **Verificado.** El prompt de SofLIA quedó en versión 1.0.1. La segunda iteración generó las cuatro lecciones con sus IDs y Architect mostró «Aprobado y vigente» tras validar el plan completo. | 9 dic · regeneración registrada a las 17:08:46 |
| Architect | Administrador · SofLIA | Completar los materiales y habilitar la publicación de la nueva revisión. | **Bloqueado en aprobación conjunta.** Hub mostró 2 guardadas y 0 errores. Academy mostró 4 generadas y 0 errores. Al aprobar, Architect respondió «Hay materiales de Academy incompletos o de otra distribución. Regenera y valida las lecciones pendientes.» Publicar quedó deshabilitado. No apareció referencia de soporte. | Hora del intento no registrada |

## Casos pendientes agregados

| Plataforma | Rol · organización | Prueba y resultado esperado | Estado y evidencia a conservar |
|---|---|---|---|
| Academy | Instructor QA · SofLIA | Verificar nuevamente que el curso elegido tiene cero alumnos reales antes de programar. Comprobar que AlexEM tiene asignado el curso QA y crear una reunión de 90 min titulada «QA interno · IA en la educación». Si se usa un participante, verificar que sea exclusivamente la cuenta QA. | Bloqueada. Academy exige una plantilla aprobada, y la disponible ya está vinculada a la sesión histórica. No se creó otra reunión. |
| Architect → Academy | Instructor QA · SofLIA | Seleccionar «Diseño y prueba de una actividad de aula con IA» y entregar una sola vez a la nueva sesión de AlexEM. | Pendiente para la nueva sesión. Capturar el acuse exacto con hora. Registrar título e ID antes y después para comprobar el vínculo. |
| Academy → Hub de escritorio | Instructor QA · SofLIA | Abrir el aula desde Academy. Comprobar en Hub de escritorio el mismo título y que el contenido de la preparación del instructor se puede abrir. | Pendiente. Captura recortada del encabezado y del contenido, sin exponer notas o respuestas privadas. |
| Hub de escritorio | Participante QA inscrito · SofLIA | En un perfil de navegador separado, observar los materiales antes de compartir. Confirmar que el material sintético de prueba aún no aparece y que las notas y respuestas reservadas no están disponibles. | Pendiente. Captura de la vista anterior a la acción del instructor. |
| Hub de escritorio | Instructor y participante QA · SofLIA | Compartir exactamente un material sintético. Confirmar en el perfil de participante que aparece únicamente ese material y que notas y respuestas reservadas siguen privadas. | Pendiente. Capturas antes y después y hora de la acción. |
| Academy · agenda | QA · Empresa Demo (`pulsehub`) | Abrir la agenda con la cuenta QA de Empresa Demo. La sesión de SofLIA debe quedar fuera de su agenda. | Pendiente. Captura del resultado con datos personales ocultos. |
| Academy → Hub | QA · Empresa Demo (`pulsehub`) | Abrir el enlace directo con la misma cuenta. El acceso debe denegarse sin mostrar contenido. | Pendiente. Anotar la plataforma que deniega el acceso, el mensaje exacto y la referencia de soporte si aparece. |
| Academy | Participante QA · SofLIA | Reproducir lecciones de prueba con MP4 interno, YouTube y un caso Vimeo sintético. | Pendiente de comprobación interactiva. Vimeo requiere un caso QA independiente porque el taller revisado usa MP4 y YouTube. |
| Academy · In Live | Instructor QA AlexEM · SofLIA | Iniciar la nueva reunión desde Hub y comprobar la ficha de Academy con «Reunión · En vivo», «Abrir Soflia Hub» y «Finalizar sesión». | Pendiente en producción. El código de la revisión desplegada define esos controles para el estado activo. El panel en vivo queda pendiente hasta la publicación y el inicio del aula QA. |

Si aparece un inicio de sesión o un aviso del sistema, dejar la pantalla abierta para el paso manual. Registrar fechas y horas de Ciudad de México y recortar las capturas para ocultar correos, nombres de usuarios y cualquier contenido privado.

## Continuación del 9 de diciembre de 2026

Curso «IA en la educación: diseña una actividad de aula». Ventana de verificación de esta continuación: aproximadamente 17:43–17:51 CDMX (UTC−06:00). Se conservan arriba los resultados históricos y sus horas originales. La sesión histórica sigue vinculada a la revisión 1. La nueva reunión requiere desbloquear la publicación en Architect.

### Verificaciones realizadas

| Plataforma | Rol | Organización | Resultado esperado | Resultado observado | Hora CDMX |
|---|---|---|---|---|---|
| Architect | Administrador | SofLIA | Aprobar los dos destinos y habilitar Publicar. | **Bloqueado.** Hub: 2 guardadas, 0 con error. Academy: 4 generadas, 0 con error, «QA aprobado». El paso Publicar está deshabilitado y sigue visible «Hay materiales de Academy incompletos o de otra distribución. Regenera y valida las lecciones pendientes.» Sin referencia de soporte visible en ese aviso. | 9 dic · ~17:43–17:46 |
| Architect | Administrador | SofLIA | Comparar los componentes de la lección 1.1 con el plan vigente. | **Parcial.** «Listo» / APPROVABLE y «Aprobado por IA». DIALOGUE, READING, QUIZ, EXERCISE y VIDEO DEMO presentes. El estudio muestra el guion de VIDEO DEMO. Vigencia de los componentes y referencia del MP4 sin confirmar en este estudio. | 9 dic · ~17:47–17:49 |
| Architect | Administrador | SofLIA | Comparar los componentes de la lección 2.1 con el plan vigente. | **Parcial.** «Listo» / APPROVABLE y «Aprobado por IA». DIALOGUE, READING, QUIZ, EXERCISE y VIDEO DEMO presentes. Vigencia por componente sin confirmar. | 9 dic · ~17:47–17:49 |
| Architect | Administrador | SofLIA | Comparar los componentes de la lección 3.1 con el plan vigente. | **Parcial.** «Listo» / APPROVABLE y «Aprobado por IA». DIALOGUE, READING, QUIZ, EXERCISE y VIDEO DEMO presentes. Vigencia por componente sin confirmar. | 9 dic · ~17:47–17:49 |
| Architect | Administrador | SofLIA | Comparar los componentes de la lección 4.1 con el plan vigente. | **Parcial.** «Listo» / APPROVABLE y «Aprobado por IA». DIALOGUE, READING, QUIZ, EXERCISE y VIDEO DEMO presentes. Vigencia por componente sin confirmar. | 9 dic · ~17:43–17:49 |
| Architect · código local | Revisión técnica | SofLIA | Identificar qué comprueba la aprobación conjunta. | **Confirmado en el código local.** Para cada lección, la validación exige estado APPROVABLE, sus tipos esperados y que la última versión de cada componente corresponda a la distribución vigente. La interfaz muestra las dos primeras condiciones. La consulta de producción en Supabase quedó sin ejecutar en esta continuación porque la revisión automática denegó el acceso al panel administrativo. | 9 dic · ~17:45–17:49 |
| Academy · Estadísticas | Instructor QA AlexEM | SofLIA | Confirmar matrícula cero en el curso QA antes de programar. | **Verificado.** «Aún no hay alumnos asignados» en el curso exacto. | 9 dic · ~17:47 |
| Academy · Talleres híbridos | Instructor QA AlexEM | SofLIA | Comprobar qué revisión está aprobada. | **Verificado.** «Aprobado · Revisión 1». El taller muestra el tramo original de 90 min, «Preparación de las sesiones» y «Ver sesión programada», que apunta a la sesión histórica 61eac917-2a6c-43ac-bf3b-cb7579df76de. | 9 dic · ~17:50 |
| Academy · In Live | Instructor QA AlexEM | SofLIA | Confirmar la identidad instructora y que puede seleccionar el curso QA. | **Verificado.** La cuenta abierta es AlexEM y el selector incluye «IA en la educación: diseña una actividad de aula». | 9 dic · 17:50 |

### Verificaciones pendientes

| Plataforma | Rol | Organización | Resultado esperado | Resultado observado | Hora CDMX |
|---|---|---|---|---|---|
| Architect | Administrador | SofLIA | Identificar la versión obsoleta por lección y regenerar o validar solo los componentes afectados, conservando el MP4 y las asignaciones. | **Pendiente.** La interfaz no muestra la distribución de cada componente. El usuario confirmó que la regeneración ya se había ejecutado. La comprobación posterior volvió a reproducir el rechazo. El código local muestra que regenerar VIDEO DEMO puede reemplazar los metadatos de sus archivos, por lo que hace falta identificar primero los componentes afectados y la vinculación del MP4. | — |
| Architect → Academy | Administrador e instructor QA | SofLIA | Enviar la nueva revisión y observar su aprobación. | **Pendiente** por el bloqueo de materiales. | — |
| Academy · In Live | Instructor QA AlexEM | SofLIA | Programar una sola reunión de 90 min desde la plantilla nueva y registrar título, ID, enlace y hora CDMX. | **Pendiente.** No se creó reunión en esta continuación. | — |
| Academy → Hub de escritorio | Instructor QA AlexEM | SofLIA | Abrir el aula desde Academy e iniciar la sesión en Hub. | **Pendiente** hasta tener la reunión nueva. | — |
| Academy · ficha In Live | Instructor QA AlexEM | SofLIA | Mientras Hub esté en vivo, observar «Reunión · En vivo», «Abrir Soflia Hub» y «Finalizar sesión», con captura recortada. | **Pendiente.** No hubo sesión nueva activa para capturar. | — |
| Academy · preparación | Instructor QA AlexEM | SofLIA | Verificar si programar la plantilla carga la preparación automáticamente. | **Pendiente** para la plantilla nueva. | — |
| Architect → Academy | Instructor QA AlexEM | SofLIA | Solo si falta la preparación, entregarla una vez al ID nuevo y registrar el acuse exacto. | **Pendiente.** No se hizo un envío en esta continuación. | — |
| Hub de escritorio | Instructor QA AlexEM | SofLIA | Abrir el contenido de preparación y comprobar que pertenece al aula nueva y al instructor. | **Pendiente.** | — |
| Hub de escritorio | Participante QA inscrito | SofLIA | En un perfil separado, verificar que el material sintético, notas y respuestas reservadas estén ocultos antes de compartir. | **Pendiente.** | — |
| Hub de escritorio | Instructor y participante QA | SofLIA | Compartir exactamente un material sintético y verificar que las notas y respuestas reservadas continúan privadas. | **Pendiente.** | — |
| Academy · agenda | Cuenta QA | Empresa Demo (pulsehub) | Comprobar que la reunión nueva no aparece en su agenda. | **Pendiente.** | — |
| Academy → Hub | Cuenta QA | Empresa Demo (pulsehub) | Probar el enlace directo y registrar dónde se deniega el acceso, el mensaje exacto y la referencia de soporte si aparece. | **Pendiente.** | — |

### Reintento tras la confirmación de la regeneración

| Plataforma | Rol | Organización | Resultado esperado | Resultado observado | Hora CDMX |
|---|---|---|---|---|---|
| Architect | Administrador | SofLIA | Tras la regeneración informada por el usuario, recargar el artefacto y aprobar los materiales de ambos destinos. | **Rechazo reproducido.** Architect mostró Hub con 2 guardadas y 0 errores, Academy con 4 generadas y 0 errores, y «Academy: QA aprobado». Se pulsó una vez «Aprobar materiales de Hub y Academy». Volvió «Hay materiales de Academy incompletos o de otra distribución. Regenera y valida las lecciones pendientes.» y «Publicar» siguió deshabilitado. Sin referencia de soporte visible. La causa exacta del rechazo sigue pendiente. | 9 dic · 17:54 |

La regeneración es un paso ya realizado según la aclaración del usuario. Este reintento reprodujo la discrepancia entre el estado mostrado y la aprobación conjunta. En el código local, generación guarda una marca de distribución por componente y aprobación comprueba esa marca, el estado de la lección y los tipos requeridos. El mensaje visible no identifica cuál de esas condiciones falló en producción.

### Verificación después de subir la corrección

| Plataforma | Rol | Organización | Resultado esperado | Resultado observado | Hora CDMX |
|---|---|---|---|---|---|
| Architect | Administrador | SofLIA | Reintentar la aprobación conjunta con el diagnóstico corregido. | **Bloqueo identificado.** «Academy · Lección 1.1: Clasificación inicial de usos y límites — DIALOGUE pertenece a otra distribución.» «Publicar» siguió deshabilitado. Es el componente señalado en este intento. | 9 dic · 18:34 |
| Architect | Administrador | SofLIA | Regenerar solo «Diálogo con SofLIA» de la lección 1.1. | **Bloqueado al reservar.** El primer intento y el único reintento después de actualizar devolvieron «No se pudo reservar el reintento. Actualiza el estado y verifica la migración 20261121010000_coordinated_material_retries.sql.» La interfaz siguió mostrando 4 intentos restantes. Solo se seleccionó el diálogo. No se tocaron VIDEO DEMO, el MP4 ni las asignaciones. | 9 dic · 18:35 |

La publicación, la nueva reunión de AlexEM y las verificaciones en vivo, de preparación y de acceso siguen pendientes del reintento del diálogo.
La revisión del código local mostró que el mensaje de migración también se usa para errores de reserva distintos del límite de concurrencia. El RPC rechaza, entre otros casos, un paquete ya aprobado o una lección aún en estado APPROVABLE. El botón «Marcar para Corrección» solo cambia el estado de la lección. La pantalla mostraba el paquete como aprobado y la lección como lista. La causa exacta devuelta por el RPC en producción queda sin verificar.

### Reintento después de ejecutar la migración

| Plataforma | Rol | Organización | Resultado esperado | Resultado observado | Hora CDMX |
|---|---|---|---|---|---|
| Architect | Administrador | SofLIA | Reservar y regenerar solo el diálogo de la lección 1.1 después de la ejecución de la migración informada por el usuario. | **Bloqueado.** Tras recargar y enviar la selección exclusiva, se repitió «No se pudo reservar el reintento. Actualiza el estado y verifica la migración 20261121010000_coordinated_material_retries.sql.» Academy seguía en «QA aprobado», había 4 intentos restantes y «Publicar» seguía deshabilitado. El detalle interno del RPC queda pendiente. | 9 dic · 18:51 |

### Comprobación directa del panel de instructor en Academy

| Plataforma | Rol | Organización | Resultado esperado | Resultado observado | Hora CDMX |
|---|---|---|---|---|---|
| Academy · Estadísticas | Instructor QA AlexEM | SofLIA | Confirmar matrícula cero antes de intentar programar en el curso autorizado. | **Verificado.** «Aún no hay alumnos asignados». Se confirmó que la cuenta activa era AlexEM. | 9 dic · ~19:05 |
| Academy · In Live | Instructor QA AlexEM | SofLIA | Crear manualmente una reunión QA de 90 min en el curso autorizado para comprobar la ficha mientras Hub está en vivo. Inicio solicitado: 19:13 CDMX. | **Bloqueado.** «Selecciona una plantilla aprobada en Talleres híbridos». La vista de próximas sesiones siguió mostrando «Todavía no hay sesiones en esta vista». La reunión no se creó, no se obtuvo ID ni apareció referencia de soporte. La ficha en vivo no se pudo observar. | 9 dic · 19:06 |

### Reutilización de la revisión disponible en Academy

| Plataforma | Rol | Organización | Resultado esperado | Resultado observado | Hora CDMX |
|---|---|---|---|---|---|
| Academy · Talleres híbridos | Instructor QA AlexEM | SofLIA | Abrir la revisión ya publicada y comprobar qué acción ofrece su plantilla. | **Verificado.** «Aprobado · Revisión 1», con la preparación y el tramo de 90 min visibles. La plantilla ofrece «Ver sesión programada» y enlaza la sesión histórica `61eac917-2a6c-43ac-bf3b-cb7579df76de`. | 9 dic · ~19:07 |
| Academy · ficha In Live | Instructor QA AlexEM | SofLIA | Abrir la ficha de la sesión histórica para comprobar si se puede entrar a Hub. | **Acceso denegado en Academy.** Después de confirmar la cuenta de AlexEM, «Ver sesión programada» abrió la ficha, que mostró «No tienes asignado este curso». Sin referencia de soporte visible. La ficha en vivo queda pendiente. | 9 dic · 19:07:49 |

La cuenta instructora para este QA es AlexEM, según la aclaración del usuario. Se descartó el cambio de cuenta. La lectura del código de Academy confirma que programar consulta el instructor del curso, mientras que la ficha personal comprueba el instructor guardado en la sesión. La reasignación del curso no demuestra la asignación de la sesión histórica. La identidad guardada en ese registro de producción queda pendiente de confirmación.

### Confirmación de la asignación mediante consulta de solo lectura

| Plataforma | Rol | Organización | Resultado esperado | Resultado observado | Hora CDMX |
|---|---|---|---|---|---|
| Academy · base de datos | AlexEM, miembro activo e instructor In Live | SofLIA | Confirmar de forma independiente el instructor del curso y el de la sesión histórica. | **Causa confirmada con el resultado compartido por el usuario.** La sesión pertenece al curso QA. AlexEM figura como instructor del curso y está habilitado en In Live. La sesión tiene otro instructor y AlexEM no tiene una asignación de alumno para ese curso. La sesión conserva estado `scheduled` y su inicio registrado es el 8 dic a las 08:20 CDMX. | Consulta sin hora registrada; resultado incorporado al reporte el 2026-12-09 19:20 CDMX. |

### Precondiciones de la sesión histórica para la reasignación QA

| Plataforma | Rol | Organización | Resultado esperado | Resultado observado | Hora CDMX |
|---|---|---|---|---|---|
| Academy · base de datos | Consulta administrativa de solo lectura | SofLIA | Verificar estado, duración, plantilla, preparación, Video SDK y matrícula antes de reasignar. | **Confirmado mediante captura aportada por el usuario.** Sesión `scheduled`, proveedor `zoom-video`, 90 min, plantilla vinculada, preparación guardada, Video SDK configurado y 0 asignaciones vigentes. La reasignación y la apertura con AlexEM quedan pendientes. | Consulta sin hora registrada; evidencia incorporada el 2026-12-09 19:28 CDMX. |
| Academy · base de datos | Administrador QA | SofLIA | Reasignar exclusivamente la sesión histórica a AlexEM y conservar su estado. | **Confirmado por captura aportada por el usuario.** El cambio devolvió una fila, para la sesión histórica, con estado `scheduled` e `instructor_es_alexem = true`. | Hora de ejecución sin registrar; evidencia incorporada el 2026-12-09 19:30 CDMX. |

### Acceso después de reasignar la sesión

| Plataforma | Rol | Organización | Resultado esperado | Resultado observado | Hora CDMX |
|---|---|---|---|---|---|
| Academy · ficha In Live | Instructor QA AlexEM | SofLIA | Abrir la ficha de la sesión histórica y comprobar su estado antes de iniciar Hub. | **Acceso verificado.** «Reunión · Sin cierre registrado», 8 dic a las 08:20, 90 min y «Abrir Soflia Hub». La ficha abrió con AlexEM después de la reasignación. | Observación incorporada el 2026-12-09 19:43 CDMX. |
| Hub de escritorio | Cuenta instructora por validar en Hub | SofLIA | Abrir el aula desde Academy e iniciar la sesión. | **Pendiente de inicio de sesión.** Hub abrió en la vista Sesiones. Luego, «No pudimos cargar tu agenda» e «Inicia sesión para consultar tus sesiones». No se inició el aula ni se comprobó la ficha en vivo. | 2026-12-09 19:43 CDMX. |
| Hub de escritorio | Sesión de escritorio autenticada | SofLIA | Encontrar el taller en la agenda e iniciar el aula. | **Parcial.** «Mi agenda» mostró 0 próximas. Historial mostró la sesión del 8 dic a las 08:20, 90 min, «Sin cierre registrado». «Detalles» abrió la ficha de Academy. Se probó «Abrir Soflia Hub» desde Chrome y desde la ficha integrada en Hub. No se abrió el estudio en la ventana observada. La cuenta exacta de Hub quedó sin verificar. | 2026-12-09 19:50 CDMX. |
| Academy · ficha In Live | Instructor QA AlexEM | SofLIA | Ver «Reunión · En vivo», «Abrir Soflia Hub» y «Finalizar sesión». | **Verificación parcial.** Se confirmó «Abrir Soflia Hub». Academy seguía mostrando «Reunión · Sin cierre registrado». Sin sesión activa ni captura del estado en vivo. | 2026-12-09 19:50 CDMX. |

### Reprogramación y reanudación del QA

| Plataforma | Rol | Organización | Resultado esperado | Resultado observado | Hora CDMX |
|---|---|---|---|---|---|
| Academy · base de datos | Administrador QA | SofLIA | Reprogramar la misma sesión para que vuelva a Próximas. | **Confirmado por captura del usuario.** Una fila devuelta con estado `scheduled` y nuevo inicio el 9 dic a las 20:01 CDMX. | 9 dic · inicio programado 20:01 |
| Hub · navegador integrado | Cuenta autenticada | SofLIA | Abrir el enlace de Academy en el escritorio. | **Bloqueado en el navegador integrado.** «Solicitud bloqueada por seguridad» y «El protocolo no está permitido». Se volvió a la agenda nativa de Hub. | 9 dic · hora no registrada |
| Hub · agenda de la organización | Cuenta autenticada | SofLIA | Localizar el taller reprogramado y abrir el estudio mediante «Preparar aula». | **Parcial.** La reunión reapareció en «Próximas en tu organización», con 90 min a las 20:01 y «Preparar aula». Se pulsó el botón, pero quedó sin verificar el resultado de la apertura. | 9 dic · hora no registrada |
| Academy · ficha In Live | Instructor QA AlexEM | SofLIA | Verificar el estado de la sesión exacta al reanudar el QA. | **Parcial.** «Reunión · Sin cierre registrado» y «Abrir Soflia Hub». «Finalizar sesión» no estaba visible. La ventana de 20:01 a 21:31 del 9 dic había vencido. | 2026-12-10 08:26 CDMX |

### Apertura del estudio de Hub

| Plataforma | Rol | Organización | Resultado esperado | Resultado observado | Hora CDMX |
|---|---|---|---|---|---|
| Academy · base de datos | Administrador QA | SofLIA | Reprogramar la sesión histórica para el 10 dic. | **Confirmado por captura aportada por el usuario.** Una fila en estado `scheduled` con nuevo inicio a las 08:43 CDMX y el mismo ID. | 10 dic · inicio programado 08:43 |
| Hub · agenda de la organización | Acceso al estudio del instructor | SofLIA | Abrir el aula QA desde «Preparar aula». | **Verificado.** En «Próximas en tu organización», la reunión de 90 minutos de las 08:43 abrió «Estudio del instructor» con el título de la sesión histórica. | 2026-12-10 08:40 CDMX |
| Hub · preparación | Vista del instructor | SofLIA | Comprobar si la preparación está visible dentro del aula. | **Verificado.** Hub mostró «Preparación del instructor», con contenido del taller y referencia a la revisión de Engine del artefacto autorizado. No se reenviaron materiales. | 2026-12-10 08:40 CDMX |
| Hub · conexión | Vista del instructor | SofLIA | Conectar video para iniciar la sesión y verificar la ficha en vivo en Academy. | **Pendiente de acción manual.** «Conectar sesión» abrió «Aviso de privacidad de la grabación» y el botón «Aceptar y conectar». Se dejó el aviso abierto. No se verificó el estado en vivo. | 2026-12-10 08:40 CDMX |

### Comparación de Hub y Academy durante la conexión audiovisual

| Plataforma | Rol | Organización | Resultado esperado | Resultado observado | Hora CDMX |
|---|---|---|---|---|---|
| Hub de escritorio · Estudio del instructor | Instructor QA | SofLIA | Conectar el aula de forma real después del aviso de grabación. | **Conexión reportada por Hub.** «Sesión conectada» con «Verificando grabación…» y «Conectando chat…» desde la captura del usuario y durante las comprobaciones. Hub mostró el plan de 90 minutos y 0 participantes conectados. | 10 dic · 08:41–08:46 |
| Academy · ficha In Live | Instructor QA AlexEM | SofLIA | Mostrar «Reunión · En vivo», «Abrir Soflia Hub» y «Finalizar sesión». | **Fallo reproducido.** Al conectar Hub, Academy mostró primero «Reunión · Próximamente» y después «Reunión · Horario en curso · sin iniciar». «Abrir Soflia Hub» permaneció visible. «Finalizar sesión» no apareció después de recargar. [Recorte del estado](academy-estado-sin-iniciar.jpg). | 10 dic · 08:41–08:46 |
| Hub de escritorio · materiales | Participante QA inscrito | SofLIA | Verificar visibilidad antes y después de compartir un material sintético. | **Pendiente.** Se observaron 0 participantes conectados. No se compartieron materiales durante esta comprobación. | — |
| Academy y Hub | Cuenta QA | Empresa Demo (pulsehub) | Verificar ausencia en agenda y denegación del enlace directo. | **Pendiente.** | — |

### Seguimiento de resolución · fase 1 local · 10 dic 2026

La implementación de asignación visible, reasignación y reprogramación vive en
worktrees aislados, con datos sintéticos y producción sin modificar. El alcance
confirmado excluye sesiones con actividad e invitaciones vigentes. No sustituye
los resultados de producción anteriores por resultados locales.

| Plataforma | Rol · organización | Caso de esta matriz | Resultado de resolución | Hora CDMX |
|---|---|---|---|---|
| Academy · API/SQL/UI local | Administrador/instructor/alumno · organizaciones sintéticas | Asignación del curso frente a la sesión histórica; precondiciones y acceso tras reasignar. | Implementado y cubierto por regresión local: diagnóstico por rol, destino activo/habilitado, mismo ID/preparación/video, permisos, auditoría y conflicto. QA real pendiente. | 10 dic · sesión de desarrollo local; detalle en reporte. |
| Academy → Hub · contratos locales | Instructor nuevo/anterior · organizaciones sintéticas | Reprogramación, retorno a Próximas y acceso al estudio. | Implementado y cubierto localmente: mismo instante Academy/Hub, preparación y firma de aula conservadas, nuevo instructor autorizado y anterior sin facultades de instructor. No se conectó Zoom real. | 10 dic · sesión de desarrollo local. |
| Hub ↔ Academy · producción | Instructor QA · SofLIA | «Sesión conectada» frente a «Horario en curso · sin iniciar». | **Siguiente P0 pendiente**, conservado sin cambios en esta fase. | Continúa la evidencia del 10 dic · 08:41–08:46. |

[Casos QA-F1-01 a QA-F1-09, evidencia y bloqueos](fase-1-resolucion-local.md).


### Seguimiento de resolución · fase 2 local · 10 dic 2026

| Plataforma | Rol · organización | Caso | Resultado de resolución | Hora CDMX |
|---|---|---|---|---|
| Academy ↔ Hub · local | Instructor, administrador y participante · organizaciones sintéticas | «Sesión conectada» frente a «Horario en curso · sin iniciar». | **Corregido en código y regresión local.** Webhook HMAC de Video SDK confirma inicio/fin; Academy muestra En vivo/Finalizar y Hub distingue video conectado, confirmación pendiente y sesión en vivo. Producción no validada. | 10 dic · desarrollo local; detalle en reporte. |
| Academy y Hub · local | Eventos/actores sintéticos | Firma, tenant, duplicados, eventos tardíos, falla y cierre. | Rechazos y transiciones cubiertos; cierre no reabre con respuesta tardía y conserva mismo ID/preparación/video. Faltan proveedor y participantes reales. | 10 dic · desarrollo local. |

[Casos QA-F2-01 a QA-F2-07, evidencia y bloqueos](fase-2-inicio-en-vivo.md).
La fila de producción del 10 dic · 08:41–08:46 conserva su resultado histórico;
esta implementación local no la sustituye por una validación real.

### Seguimiento de resolución · fase 3 local · 10 dic 2026

| Plataforma | Rol · organización | Caso | Resultado de resolución | Hora CDMX |
|---|---|---|---|---|
| Architect · SQL/acciones locales | Editor autorizado · organizaciones sintéticas | No se pudo reservar el reintento de DIALOGUE en lección 1.1, incluso tras la migración anterior. | **Corregido en código y regresión local.** Se reproduce el conflicto anterior; reserva/marcado reabren el paquete aprobado y retiran QA de forma atómica. El error RPC exacto de producción sigue sin confirmarse. | 10 dic · desarrollo local. |
| Architect · generación selectiva local | Editor/revisor · datos sintéticos | Preservar MP4 y cuatro asignaciones; comprobar materiales vigentes y nueva QA. | Solo se regenera DIALOGUE. Se conservan videos de cuatro lecciones y referencias sintéticas; distribución obsoleta, QA concurrente y resultados tardíos siguen bloqueados. **Pendiente** probar archivos/asignaciones reales, nueva aprobación y habilitación de Publicar. | 10 dic · desarrollo local. |
| Architect · UI y seguridad local | Editor autorizado, actor sin identidad y tenant ajeno · sintéticos | Selección del componente, errores de reserva y permisos. | Cubiertos modal/hook con transporte simulado, móvil/teclado/doble envío, referencias de soporte, filtro de organización y denegación de ejecución RPC pública. No se probó Next/PostgREST integrado ni cuentas reales. | 10 dic · desarrollo local. |

[Casos QA-F3-01 a QA-F3-08, evidencia y bloqueos](fase-3-reintento-dialogo-architect.md).
Las filas fallidas del 9 dic y los pendientes de producción se conservan: no
hubo despliegue, SQL remoto, generación pagada ni publicación en esta fase.

### Seguimiento de resolución · fase 4 local · 10 dic 2026

| Plataforma | Rol · organización | Caso | Resultado de resolución | Hora CDMX |
|---|---|---|---|---|
| Academy · In Live/plantillas local | Instructor/administrador · organizaciones sintéticas | «Programar sesión» permite elegir híbrido y rechaza después por falta de plantilla. | **Corregido en código y regresión local.** Consulta previa distingue curso normal/híbrido y guía a la revisión aprobada/plantilla exacta, o a la sesión ya vinculada según permisos. Explica aprobación/activación pendientes y cuándo se necesita otra plantilla. | 10 dic · verificación local. |
| Academy · SQL/servicios local | Instructor autorizado · datos sintéticos | Reintentos no duplican reuniones ni reemplazan el vínculo histórico. | Reserva única anterior al proveedor; consultas repetidas, solicitudes diferentes, respuesta perdida y estado incierto conservan solicitud e identidad. Snapshot SQL conserva sesión, credenciales y preparación. Falta proveedor y contención PostgreSQL reales. | 10 dic · verificación local. |
| Academy · API/UI local | Actor sin identidad, tenant ajeno e instructor/administrador · sintéticos | Permisos, recuperación y precisión del horario. | Denegaciones y mensajes por rol, carga/error, recarga de reserva con el mismo instante, respuesta tardía y móvil cubiertos. 401 pruebas ampliadas y 53 finales afectadas aprobadas; tipos globales/compuerta conservan bloqueos previos documentados. | 10 dic · verificación local. |

[Casos QA-F4-01 a QA-F4-09, evidencia y pendientes](fase-4-programacion-hibrida-academy.md).
La revisión 1 y su sesión histórica no se recrearon ni se modificaron en producción.
La entrega/plantilla nueva real, su programación y la preparación en Hub siguen
pendientes. No hubo despliegue, SQL remoto, invitaciones ni llamadas reales al proveedor.

### Seguimiento de resolución · fase 5 local · 11 dic 2026

| Plataforma | Rol · organización | Caso | Resultado de resolución | Hora CDMX |
|---|---|---|---|---|
| Academy → Hub · navegador integrado local | Instructor/alumno · qa-local y sitios sintéticos | «El protocolo no está permitido» al pulsar Abrir Soflia Hub. | **Corregido y verificado localmente.** El origen Academy configurado deriva la referencia estricta al router nativo y cancela Chromium. No crea pestaña ni conecta medios. Se conservan rechazos de otros orígenes, subframes, redirecciones, políticas bloqueadas y otros comandos. Electron 44.9.3 confirma el contrato nativo. | 11 dic · verificación local. |
| Hub · login y estado pendiente local | Cuenta sin login y cuentas sintéticas | Aula solicitada antes de autenticar; solicitudes duplicadas/tardías y descarte. | Organización visible y referencia conservada al autenticar; SSO existente mantiene PKCE/state. Descarte IPC restringido al renderer principal y al destino coincidente; fallo recuperable y petición posterior preservada. Suites de SSO y acceso académico aprobadas con transporte simulado. | 11 dic · verificación local. |
| Academy y Hub · UI local | Instructor/alumno · datos sintéticos | Recuperación desde navegador externo y continuidad de identidad. | Ayuda en ficha/tarjetas es/en/pt, navegación a Sesiones y orientación para revisar cuenta/asignación. Capturas de componentes reales en escritorio/móvil, sin desbordamiento y descarte por teclado. **Pendiente** Chrome/Windows con esquema registrado, instalación actualizada, login y misma aula/cuenta QA reales. | 11 dic · verificación local. |

[Casos QA-F5-01 a QA-F5-08, evidencia y límites](fase-5-apertura-autenticacion.md).
Este P1 está implementado localmente; no se reemplaza la observación histórica
del protocolo bloqueado ni se acredita el recorrido operativo. No hubo despliegue,
push, instalador publicado, SQL remoto ni intervención en Zoom. El webhook sigue
pendiente con el compañero informado. Preparación nueva, privacidad/Empresa Demo,
participante QA y los P2 continúan pendientes.

### Seguimiento de resolución · fase 6 local · 11 dic 2026

| Plataforma | Rol · organización | Caso | Resultado de resolución | Hora CDMX |
|---|---|---|---|---|
| Academy · programación/SQL local | Instructor habilitado · organizaciones sintéticas | Preparación automática para una sesión nueva de plantilla aprobada. | **Reforzada y verificada localmente.** La creación valida estado completo y assets contra la plantilla y guarda acuse en la misma transacción. La prueba roja confirmó aceptación anterior de preparación ausente. Copia fallida o contenido alterado no dejan sesión/credenciales/vínculo parciales. Reintentos conservan el ID y no vuelven a importar. | 11 dic · verificación local. |
| Academy y Hub · contratos/UI locales | Instructor y participante · datos sintéticos | Acuse de carga y contenido disponible en el aula exacta. | Estado visible y fecha/revisiones coincidentes, sin fecha histórica inventada. Ausencia, modificación y fallo de consulta diferenciados; actualización sin escritura. Preparación privada y acuse excluidos para participante y rechazados por Hub si se filtran. Campo de snapshot negociado para clientes anteriores. | 11 dic · verificación local. |
| Academy → Hub · operativo | Cuentas QA por verificar · SofLIA y Empresa Demo | Nueva plantilla real, programación única y carga automática sin envío manual. | **Pendiente.** Falta plantilla nueva aprobada, migración/despliegue autorizados y recorrido con almacenamiento, API, instalación de Hub y cuentas reales. Esta fase no programó ni reimportó la sesión histórica. | — |

[Casos QA-F6-01 a QA-F6-08, evidencia y pendientes](fase-6-preparacion-automatica.md).
No hubo despliegue, push, SQL remoto, conexión audiovisual ni publicación de
instalador. La fecha de acuse de las capturas corresponde a datos sintéticos.
Preparación real nueva, aislamiento/participante QA y los demás pendientes
operativos conservan su estado hasta obtener evidencia real.

### Seguimiento de resolución · fase 7 local · 11 dic 2026

| Plataforma | Rol · organización | Caso | Resultado local | Hora CDMX |
|---|---|---|---|---|
| Academy · HTTP/SQL/snapshot | Instructor/participante · tenant sintético | Privacidad antes/después de compartir y retiro | Un documento público, sin notas, guía, claves, acuse ni entregas ajenas. Corregida inclusión de quizzes inactivos y carreras de bloqueo/retiro/acuse. | 11 dic · local |
| Academy y Hub · agenda/enlace | Participante/instructor · dos tenants sintéticos | Ausencia de sesiones ajenas y denegación directa | Rutas reales/PGlite verifican asignación y organización; no se confirmó defecto nuevo en ese filtro. Cuenta bloqueada/organización inactiva denegadas. | 11 dic · local |
| Hub · transporte/hook/UI | Degradación/cambio de cuenta · sintéticos | Payload reservado y respuestas tardías | Contrato rechaza campos incompatibles; denegación/degradación impide restauración tardía. UI con publicación/retiro y móvil. Falta QA/Empresa Demo real. | 11 dic · local |

[Casos QA-F7-01 a QA-F7-08 y límites](fase-7-privacidad-aislamiento.md).
El P1 queda corregido y cubierto localmente; las filas históricas de producción
siguen pendientes. Sin despliegue ni SQL remoto. Continúan preparación real nueva,
instalación/login, perfiles QA separados, webhook y P2. URLs ya autorizadas de
archivos públicos conservan TTL de hasta 15 minutos.

### Seguimiento de resolución · fase 8 local · 11 dic 2026

| Plataforma | Rol · organización | Caso | Resultado local | Hora CDMX |
|---|---|---|---|---|
| Academy · Talleres híbridos | Instructor · tenant sintético | Failed to fetch y recuperación | Mensaje de red/JSON legible y reintento explícito por lista/revisión, solo lecturas y cero mutaciones. Causa remota histórica sin confirmar. | 11 dic · local |
| Academy · plantilla y programación | Instructor · tenant sintético | Diferencia de título | Explica el origen en plantilla aprobada; contrato conserva título normal y pide uno breve si supera 160. No modifica título histórico. | 11 dic · local |
| Academy · reproductor | Participante sintético | MP4, YouTube y Vimeo | MP4 sintético reproducido hasta finalizar en Chromium. Embebidos probados con respuestas simuladas y activación por fuente. Reproducción de los videos reales pendiente. | 11 dic · local |
| Academy · contratos/regresión | Instructor/participante · tenants sintéticos | IDs, preparación y reserva | 52 pruebas/11 archivos aprobadas, incluidos recorrido por IDs, reserva, preparación y privacidad. Sin nueva generación/publicación de Architect. | 11 dic · local |

[QA-F8-01 a QA-F8-06 y evidencia](fase-8-recuperacion-titulo-medios.md).
El P2 queda atendido localmente en recuperación, claridad de título y cambio de
fuente. No acredita reproducción de los cuatro videos reales, Vimeo independiente,
nueva publicación ni QA operativo. Permanecen también cuentas/instalación,
preparación nueva, migración pendiente y webhook. No hubo operaciones de producción.

### Continuación de entrega · migración confirmada por el usuario

| Plataforma | Actor | Operación | Evidencia y alcance | Fecha |
|---|---|---|---|---|
| SofLIA Learning · base de datos | Usuario | Aplicar 20261211120000_hybrid_preparation_receipt.sql | El usuario confirmó «ya corrí la migración». No comprobada remotamente por el agente; no se reejecutó SQL. El código de fases 5–8 sigue pendiente de integración/despliegue. | 11 dic 2026 · hora de aplicación no informada |

[Seguimiento de integración](../../../openspec/changes/qa-session-administration/reports/integracion-fases-5-8.md).
Los resultados anteriores conservan su fecha. El fetch actual identificó evidencia
nueva del webhook en main, procedente de otra sala QA; no sustituye el piloto del taller.

### Entrega de Academy · fases 5–8 · 11 dic 2026

| Plataforma | Operación | Resultado observado | Hora CDMX |
|---|---|---|---|
| SofLIA Learning · migración | 20261211120000_hybrid_preparation_receipt.sql | Aplicada según confirmación del usuario; no reejecutada ni verificada remotamente por el agente. | Hora de aplicación no informada |
| Academy · main/Netlify | Integración de fases 5–8 preservando receptor de Zoom de main | Publicado f45588869; deploy 6b1c7d1c1890430396b78175 ready, publicado y activo en soflia.ai. | 11 dic · 16:49:43 |
| Academy · smoke público | Login y rutas protegidas sin cuenta | /auth 200; estudio y agenda sin identidad 401/no-store. No acredita piloto autenticado. | 11 dic · continuación de entrega |
| Hub · validación local | Python disponible y suite global | Pasaron 33 Python, tipos y lint; global 8001 aprobadas/3 timeouts/5 omitidas. Gate y cobertura sin aprobar. 91 pruebas focalizadas QA aprobadas tras conciliar main. | 11 dic · continuación de entrega |

[Commits, límites y resultados](../../../openspec/changes/qa-session-administration/reports/integracion-fases-5-8.md).
La evidencia de webhook incorporada desde main corresponde a otra sala QA; no
sustituye la prueba de este taller. Continúan instalación de Hub, participantes/
tenants reales, nueva plantilla y programación, publicación Architect y medios reales.

### Confirmación final de integración de Hub · 11 dic 2026

| Plataforma | Operación | Evidencia | Límite |
|---|---|---|---|
| Hub | Push de rama QA e integración en main | Ambas referencias remotas confirmadas en 519c7cdc66655e6132b97c96c0384f0bc17bfe24; trabajo de main preservado. | Sin instalador. Gate global/cobertura y piloto operativo siguen pendientes. |

Academy continúa publicada en f45588869. Esta constancia cierra la entrega del
código autorizado, sin cerrar el QA operativo descrito en las filas anteriores.

### Revisión de reutilización y regeneración · 11 dic 2026

| ID | Capa | Resultado confirmado | Estado |
|---|---|---|---|
| QA-REUSE-01 | Academy · servidor/SQL/UI | Una plantilla queda vinculada a una sola sesión; otra solicitud devuelve el aula previa. No es un requisito de generación para asignar participantes. | Restricción identificada; corrección pendiente. |
| QA-REUSE-02 | Architect · vigencia | Cambiar solo el título de la sesión Hub invalida el plan Academy aunque sus lecciones sean idénticas. Reproducido con validadores reales y datos sintéticos. | Acoplamiento excesivo confirmado; corrección pendiente. |
| QA-REUSE-03 | Verificación local | Architect 119/119 y Academy 22/22 pruebas existentes aprobadas. No acreditan la corrección de reutilización. | Diagnóstico, sin modificación de producto. |

[Investigación, causa, alcance y siguientes cambios](investigacion-reutilizacion-regeneracion.md).
La exigencia histórica de otra plantilla/publicación para repetir una impartición
se registra como comportamiento actual bajo revisión, no como requisito deseado.
Asignar LordP no requiere regeneración. La sesión AlexEM/LordP sigue pendiente;
no se creó un aula nueva ni se editó la histórica durante la investigación.

### Reconciliación del taller y ediciones independientes · 12 dic 2026

DEC-QA-015: la QA es una ejecución independiente de la plantilla aprobada; no se
agrega otra sesión curricular. Se sustituye la exigencia anterior de otra
plantilla para repetir la impartición. Los reintentos conservan su request_id;
una nueva edición usa otra solicitud y mantiene preparación y acuse propios.

| ID | Capa | Evidencia | Estado |
|---|---|---|---|
| QA-REUSE-04 | Academy · main y pruebas locales | main 9e77348c3 incluye b9afe96f4 y migración 20261212011025_reuse_hybrid_workshop.sql. 57 pruebas SQL/servidor/UI y 4 adicionales de permisos tardíos aprobadas en copia temporal; SQL solo en PGlite. | Verificación local aprobada. No se ejecutó SQL remoto. |
| QA-REUSE-05 | Academy · operativo | AlexEM ve revisión 1 aprobada: 45 min Academy + 90 min Hub, sesión histórica y formulario para otra edición de la misma plantilla. | Origen original reutilizable confirmado. No se creó todavía aula para LordP. |
| QA-REUSE-06 | Architect · operativo autorizado | Revisión 12 → 13 mediante Guardar recorrido híbrido: se retiró solo el tramo curricular QA; vuelve a 135 min, con una sesión en vivo. El material de esa sesión se comparó y permanece idéntico. | Recorrido reconciliado. Aprobaciones retiradas y contenido conservado. |
| QA-REUSE-07 | Architect · revalidación operativa | Se ejecutó Volver a validar en 2.1, 3.1 y 4.1, sin generación. Persisten los errores de otra distribución; no se consumieron iteraciones. | Revalidación ejecutada, no aprobada. No se alteraron hashes para forzar el resultado. |
| QA-REUSE-08 | Architect · recuperación local | Se implementa previsualización y recuperación como borrador de una revisión histórica aprobada, con filtros de curso/tenant, misma base curricular, hash confirmado, CAS y retirada de aprobaciones. | Compuerta completa aprobada, 124 pruebas de impartición; integrado en main de Architect como b9679f8b. No restaura automáticamente el plan asíncrono. |

La revisión histórica 6 conserva el plan y los materiales originales de Hub y
su aprobación, pero únicamente la huella del plan de Academy. Los objetivos y
especificaciones conservados en material_lessons respaldan conservar los
componentes de 2.1, 3.1 y 4.1 para revisión; no equivalen al texto completo del
plan original. El plan posterior cambió el caso/evaluación de 2.1 y un criterio
obligatorio de 4.1. No se declara reconciliada ni aprobada esa parte.

Los cambios remotos de reutilización se verificaron en Architect 4212301c y
Academy 9e77348c3: Architect 120 pruebas de impartición y 49 de generación;
Academy 57 y cuatro comprobaciones adicionales de revocación tardía. La prueba
HTTP local de video requirió ejecución fuera del sandbox y entonces pasó.
Se mantienen separados webhook, cuentas/perfiles reales, instalación/login de
Hub y piloto audiovisual; esta continuación no acredita esos pendientes.

Entrega técnica de recuperación: Architect main remoto confirmado en
b9679f8b277a6afe8493790f8d34ce88a726d05e. Sin migración adicional. La nueva
recuperación se comprobó en navegador local con transporte simulado; falta
observar el despliegue automático y aplicarla al historial real. No se declara
cerrada la reconciliación del plan de Academy ni la aprobación de materiales.

Netlify confirmó publicado Architect b9679f8b (deploy
6b1d839c10f97a0e7a073776). La recarga posterior del artefacto fue rechazada por
la revisión automática del navegador por límite de uso, antes de ejecutar la
acción. No se intentó otra vía de acceso ni se aplicó la recuperación histórica.
El estado operativo confirmado sigue siendo revisión 13, recorrido 135 minutos,
material de la sesión principal conservado y tres lecciones bloqueadas por
vigencia. La recuperación de revisión 6 y la reconciliación del plan asíncrono
quedan pendientes de acceso al navegador y revisión del contenido.
