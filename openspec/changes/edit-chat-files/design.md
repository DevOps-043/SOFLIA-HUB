## Recorrido de archivos

| Origen | Autoridad y persistencia | Superficie |
| --- | --- | --- |
| Entregables generados | El repositorio de equipos asocia trabajo, organización, persona, UUID y hash | [Tarjeta de resultado](../../../src/components/agents/TeamFiles.tsx) y [panel Archivos](../../../src/components/agents/AgentActivityPanel.tsx) |
| Archivo local elegido | Electron entrega una referencia opaca ligada a sesión y hash; los bytes residen en el disco de la persona | [Selector y visor](../../../electron/artifact-viewer/handlers.ts) |
| Adjuntos del compositor | Preparación para el turno y reglas del lector de adjuntos | [Preparación de adjuntos](../../../src/adapters/desktop_ui/chat-ui/useAttachmentPreparation.ts) |
| Archivos de proyectos | Ubicación del usuario y documentos del proyecto, con permisos de proyecto y proveedor | [Archivos de Proyectos](../../../src/components/project-workspace/ProjectFiles.tsx) |
| Archivos de canales externos | Contratos de cada integración y permisos del runtime | [WhatsApp](../../../electron/whatsapp-remote-hub/file-transfer.ts) y [adjuntos de Gmail](../../../electron/gmail/attachments.ts) |

## Diseño

La revisión en panel lateral y la edición junto a la conversación orientan el
flujo de SofLIA. [Referencia de Codex](https://openai.com/index/introducing-the-codex-app/)
y [referencia de Artifacts de Claude](https://support.claude.com/en/articles/17153992-what-are-artifacts-and-how-do-i-use-them).

El listado combina búsqueda sin distinción de tildes, conversación y formato.
Separa recientes del chat de los entregables agrupados por trabajo. El selector
de escritorio conserva su acceso principal. La referencia para descubrir y
filtrar viene de la [Biblioteca de ChatGPT](https://help.openai.com/en/articles/20001052-using-library-to-manage-files-in-chatgpt).

El visor organiza navegación y exportación en la cabecera, y los modos de
trabajo y archivos abiertos en una franja propia. Usa la superficie flotante,
bordes de 20 px, tipografía y acentos de los temas del Hub. La variante estrecha
recompone sus controles según el ancho disponible.

El editor presenta Markdown como una hoja de escritura con controles de
encabezado, negrita, cursiva y lista. La vista previa se actualiza desde el
borrador con el lector Markdown existente. Con espacio suficiente conviven
escritura y vista previa. En un panel estrecho se alternan. El original
guardado queda accesible en la vista del archivo. Las demás fuentes usan
tipografía monoespaciada cuando el formato expresa datos o código.
[Edición directa en Canvas](https://openai.com/index/introducing-canvas/).

Leer para editar valida el archivo completo en UTF-8. Guardar obtiene de nuevo
los bytes autorizados y publica una copia en la ubicación confirmada. Staging
y publicación exclusiva evitan archivos parciales y colisiones. La copia vuelve
al visor con una referencia local nueva. HTML sigue usando el iframe aislado.

El lector PDF abre una sola página completa en paneles estrechos o compactos.
La barra mantiene el ajuste al ancho y el zoom manual. Texto y Página alternan
en el mismo espacio de lectura y conservan el zoom al volver. La edición PDF utiliza anotaciones de texto y resaltado a partir de coordenadas
de página. El borrador queda en memoria del chat. PDF.js prepara una revisión
incremental en su worker local. Main valida formato, límites, prefijo idéntico
al original y referencia de la revisión antes de pedir un destino. Usa el mismo
guardado exclusivo. La edición conserva el contenido base de las páginas.
