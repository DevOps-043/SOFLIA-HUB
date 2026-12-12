## Motivo

En una prueba con dos equipos (instructor compartiendo pantalla y un participante) se observaron estos fallos:

- Al salir del panel, el instructor desmontaba el aula y cortaba la llamada del grupo.
- El participante veía la pantalla compartida reducida: la miniatura de cámara ocupaba espacio en el flujo del escenario.
- La pantalla completa del participante fallaba porque la ventana principal rechazaba el permiso `fullscreen`.
- Levantar la mano publicaba «✋ Solicito la palabra.» en el chat y tardaba en aparecer.
- Las reacciones no llegaban al instructor. Ambos paneles mostraban «Conectando chat…»: sin invalidaciones Realtime, el estado llegaba con el latido de 30 s, cuando la reacción ya había vencido (5 s).
- El instructor no tenía controles para silenciar o dar la palabra.
- El aviso «Inicio confirmado en Academy» ocupaba espacio sin aportar una acción.

## Cambio

- El aula permanece montada mientras exista la referencia de sesión. Volver con la llamada activa la minimiza y muestra «Clase en curso · Volver al aula». Salir pide confirmación al instructor.
- Manos levantadas y reacciones viajan también por el canal de comandos de Video SDK. Learning sigue registrando las reacciones con el mismo identificador para evitar duplicados.
- El instructor obtiene la lista de participantes de la llamada. Puede dar la palabra, bajar manos, silenciar a una persona o a todos y bloquear que activen su micrófono.
- La pantalla compartida ocupa el escenario del participante y la cámara queda como miniatura flotante.
- Main concede `fullscreen` solo a la ventana de SofLIA y desactiva el throttling en segundo plano mientras el aula está abierta.
- Sin Realtime confirmado, el estudio consulta el snapshot cada 3 s (instructor) o 5 s (participante) con la ventana visible. Tras 15 s sin confirmación deja de mostrar «Conectando chat…».
- Se retira el aviso de inicio confirmado.
- Segunda ronda, por retraso al compartir pantalla y avisos que no llegaban:
  - El aislamiento del iframe con `Document-Isolation-Policy` se probó y se retiró: el video del instructor llegó en negro.
  - La captura se limita a 1080p y 15 fps ideales.
  - El instructor ya no ve una vista previa de su propia pantalla completa.
  - Las señales reintentan mientras se conecta el canal de comandos.
  - Las manos levantadas aparecen sobre el escenario del instructor.
  - Con Realtime conectado se lee el estado cada 20 s como respaldo.
- Tercera ronda:
  - La galería de participantes está en la vista previa del instructor y en el escenario del alumno.
  - El tutor SofLIA del aula usa el puente nativo de OpenAI y el diseño del chat de SofLIA. Antes usaba el cliente Gemini retirado.
  - La señal `sync` relee el estado tras cada cambio confirmado.
  - El chat deja de mostrar el estado de la conexión.

## No objetivos

- No persiste manos levantadas en Learning ni crea comandos académicos nuevos.
- No corrige la causa de que Realtime no confirme la suscripción: se registra el estado del canal en main para diagnosticarla.
- Meeting SDK conserva sus controles oficiales; las señales requieren Video SDK.

## Capacidad

`live-class-continuity` agrupa continuidad de la llamada, señales efímeras y moderación de audio del instructor.
