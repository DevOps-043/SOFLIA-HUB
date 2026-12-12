## Motivo

El panel Archivos muestra trabajos en segundo plano. El selector local vive en
otro menú y el visor permite consultar o exportar una vista de lectura. Las
capturas muestran filtros sin selección visible, acciones pequeñas y un PDF
con la transcripción debajo del documento.

## Cambio propuesto

- Dar acceso a selección local, archivos recientes del chat y búsqueda de entregables desde Archivos.
- Permitir editar Markdown, texto, JSON, CSV y HTML junto al chat. Guardar la edición como un archivo de la misma extensión con destino elegido por la persona.
- Dar al PDF controles compactos de página, ancho, página completa, zoom y texto bajo demanda.

## Capacidades

- `chat-file-editing`: explora y edita archivos autorizados desde el visor del chat.
- El preview de PDF, Office e imágenes conserva sus lectores de formato completo.

## Impacto

Renderer del Hub, contrato `artifact-viewer`, preload y servicio Electron. Usa
el almacenamiento existente y el selector nativo.
