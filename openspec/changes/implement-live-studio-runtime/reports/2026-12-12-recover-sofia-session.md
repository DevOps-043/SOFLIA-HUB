# Recuperación de la sesión SOFIA en agenda y aula

El Hub de desarrollo mostró el mismo rechazo de autenticación en la agenda y
en el estudio. El botón de reintento repetía la consulta sin renovar la
credencial. El motivo concreto del rechazo original de Auth no quedó registrado.

Main comunica un rechazo 401 del handler bearer con un motivo tipado. El
renderer puede renovar la credencial de la cuenta actual una vez y debe esperar
la publicación verificada en main antes de repetir la lectura. Al observar la
denegación, el aula descarta el acceso anterior. El comando rechazado conserva
su resultado y el ingreso audiovisual sigue siendo explícito.

Después de la recompilación, la agenda autenticada cargó en la aplicación de
desarrollo. La sesión consultada aparecía en Historial como «Finalizada» y el
detalle limitaba la edición a sesiones programadas sin iniciar. La prueba no
realizó una transmisión ni determinó el evento de cierre. No se cambió el
estado de la sesión en Learning.

La prueba de integración también reprodujo un cierre local transitorio al
recibir la primera renovación posterior al inicio de sesión explícito. El
observador conserva el estado si el mismo usuario ya era dueño de la sesión.

La suite focalizada de Vitest aprobó 145 pruebas en nueve archivos. Cubre la
recuperación de agenda y aula, el doble rechazo, la publicación concurrente
y el cierre de sesión durante la renovación.

`npm run verify:pr` completó la verificación con Python 3.12.11 del runtime
local. La suite general aprobó 8043 pruebas y omitió cinco. La cobertura
cumplió la política en 2802 fuentes productivas. La validación estricta
individual también aprobó el cambio `persist-desktop-session`.

El cambio se limita al repositorio de Hub y puede revertirse con Git.
