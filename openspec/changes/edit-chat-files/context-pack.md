# Contexto del cambio

- Objetivo. Pasar de un visor aislado a un flujo de selección, lectura, edición y guardado junto al chat.
- Actor. Persona autenticada en el Hub que abre un archivo local o un entregable accesible.
- Fuente. Las capturas describen la experiencia observada. El contenido del PDF es un ejemplo.
- Alcance. Panel Archivos del chat, visor estándar, modo compacto y lector PDF.
- Contratos. Referencias opacas, frame principal, selector nativo, aislamiento por cuenta y contexto, SHA-256.
- Riesgo y HITL. El guardado se confirma en el selector nativo. La publicación exclusiva mantiene íntegros tanto el origen como cualquier archivo con el mismo nombre.
- Criterios. Ver los escenarios de la capacidad `chat-file-editing`.
- Límites. Edición UTF-8 acotada. Las superficies de Archivos de Proyectos, adjuntos enviados al modelo, Drive y WhatsApp tienen sus propios contratos.
