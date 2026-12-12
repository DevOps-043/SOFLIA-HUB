# Verificación

## Recuperación y aislamiento

- El registro local que motivó el cambio se leyó sin modificarlo. El analizador devolvió fecha de fin 30/11/2026 y estado vencido para ese registro.
- 124 pruebas dirigidas pasaron en siete archivos. Se comprobaron la ruta de Electron con WhatsApp desconectado, la confirmación, el rechazo de miembros y de identificadores inválidos, el estado vencido en el panel, y la ausencia de instrucciones y números en la respuesta.
- El planificador se probó con archivos temporales. Se cubrieron la fecha límite con la aplicación abierta, la recarga después del vencimiento, el reinicio después de cancelar y el reintento tras un error de escritura.
- Los comandos privados se probaron con ambas formas del prefijo mexicano, destinatarios ajenos, grupos, LID sin resolver e instrucciones de confirmación inválidas. El canal de baja de Skills pasivas y la herramienta general quedan acotados para impedir bajas ajenas.
- La aplicación instalada y la sesión de WhatsApp quedaron fuera de la ejecución de pruebas. La corrección surte efecto al ejecutar una versión que incorpore el cambio.

## Compuerta del repositorio

`npm run verify:pr` pasó. La ejecución incluyó typecheck, lint incremental,
documentación, OpenSpec, 71 pruebas del arnés, 33 pruebas Python y la suite con
cobertura. Vitest registró 8017 pruebas aprobadas y 5 omitidas.

## Revisión de permisos y persistencia

Se revisaron los límites del gateway, la verificación del destinatario y el orden de escrituras. El gateway valida la sesión, organización y rol del dispositivo antes de mostrar datos, y revalida tras la aprobación de una baja. El alcance del chat se limita al destinatario verificado. La cancelación comprueba que el registro aprobado siga vigente y recupera la programación en memoria si falla la escritura atómica.
