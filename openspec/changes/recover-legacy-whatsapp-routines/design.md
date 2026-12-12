## Diseño

Las rutinas heredadas de WhatsApp permanecen en el almacén local del planificador. Los canales IPC de WhatsApp usan la autorización nativa del dispositivo y devuelven identificador, cron y vencimiento. La baja exige confirmación nativa. Los comandos privados verifican por separado el número completo del destinatario, incluido el alias mexicano histórico, y requieren confirmar el ID.

El planificador reconoce la orden final «Después del [día] de [mes] de [año], detén el monitoreo» en una rutina recurrente heredada. Usa la zona horaria local, igual que el cron. Conserva el registro vencido para que pueda retirarse. Serializa y persiste las cancelaciones antes de informar éxito.

Las reglas sincronizadas por cuenta conservan su gestión actual. El dispositivo no asigna dueño a las rutinas heredadas.
