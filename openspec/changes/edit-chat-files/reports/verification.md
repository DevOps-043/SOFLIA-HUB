# Verificación del espacio de archivos

## Pruebas

- Las siete suites de visor, PDF, controles de trabajos y contratos aprobaron 56 pruebas. Cubren selección local, búsqueda por chat, cambio de pestaña con borrador, cancelación, colisión, preservación del origen, extensión, tamaño, UTF-8 y cambio de contexto.
- TypeScript, lint incremental, arnés, documentación y OpenSpec aprobados. La primera ejecución de la compuerta encontró Python 3.15 en el host. La repetición usa Python 3.12.10 portable por proceso y aprobó los 33 contratos Python.
- `npm run verify:pr` ejecutó la suite integral con cobertura. Resultado de Vitest: 7953 pruebas aprobadas, 5 omitidas y 1 fallida entre 685 archivos. La prueba del informe visual aislado de `PresentationWorkspacePanel.test.tsx` no encontró el estado esperado durante esa corrida. La repetición focalizada del archivo aprobó 26 casos en el worktree y 26 en `main`. El gate integral terminó con código 1.
- La última verificación del cambio volvió a aprobar las 56 pruebas focalizadas, TypeScript, lint incremental, enlaces de documentación y `git diff --check`.

## Revisión visual

Electron 44.9.3 con los componentes reales, un PDF de dos páginas y un
Markdown sintéticos. El puente del fixture devuelve esos archivos. La
persistencia real se ejercita en las pruebas del servicio sobre disco local.
Se comprobaron la vista del panel vacío, edición en tema oscuro, página
siguiente, texto de página y acceso superpuesto a Archivos. A 390 px de ventana,
la cabecera del visor midió 364 px y la barra PDF de una fila midió 42 px.
El PDF ajustado pasó de
564 a 310 px y se mantuvo dentro del área de lectura de 334 px.

PDF.js informó que la muestra de Helvetica carecía de datos de fuente
estándar. En la muestra se dibujaron ambas páginas y se pudo leer el texto.
La comprobación visual se realizó en desarrollo con datos sintéticos.

## Rediseño de biblioteca y editor

- Las siete suites focalizadas aprobaron 58 casos. Las nuevas pruebas combinaron el filtro por tipo con nombres acentuados y comprobaron que el formato de la selección aparece en el borrador sin releer el archivo.
- TypeScript, lint incremental, enlaces de documentación y validación estricta de OpenSpec aprobados.
- En Electron 44.9.3 se inspeccionaron la biblioteca clara, el editor oscuro y el PDF con contenido sintético. El editor mostró escritura y borrador simultáneos a 850 px de panel. A 390 px de ventana, ambas superficies mantuvieron la cabecera dentro de los 364 px del panel; la barra PDF midió 43 px y el lienzo ajustado 310 px.
- El borrador Markdown se procesa en el renderer con el lector de la app. La vista previa solo se monta por solicitud y difiere el procesamiento durante la escritura. Los formatos HTML siguen la vista aislada.
- La comprobación interactiva filtró el ejemplo a la hoja CSV y recuperó la escritura en el editor estrecho con el borrador intacto.
- `npm run verify:pr` completó todas sus etapas con Python 3.12.10. Vitest registró 7956 pruebas aprobadas y 5 omitidas entre 685 archivos. La comprobación de cobertura aprobó.

## PDF compacto con espacio de lectura fijo

- Las siete suites focalizadas aprobaron 60 pruebas. Cubren hoja vertical ajustada por defecto en un panel estrecho o compacto, navegación, zoom y vuelta del texto al mismo lienzo.
- En Electron, el PDF vertical se ajustó sin desplazamiento inicial en una ventana de 390 × 560 px. El área de lectura midió 373 px tanto al mostrar la hoja como al mostrar el texto. Volver a Página conservó el lienzo. Al aumentar el zoom, el desplazamiento quedó dentro del lector.
- TypeScript, lint incremental, enlaces y OpenSpec aprobados. `npm run verify:pr` completó todas las etapas, con 7958 pruebas aprobadas, 5 omitidas y cobertura aprobada.

## Edición y copia de PDF

- Las siete suites focalizadas aprobaron 62 pruebas. Cubren colocación y corrección
  del texto, resaltado, conservación del borrador al cancelar y validación de la
  revisión y su archivo de origen.
- En Electron se ejercitaron el renderer, el preload, el handler y el servicio
  reales. El selector del fixture apuntó a una carpeta temporal. A 390 px se
  añadió «Revisión aprobada», se resaltó una zona y se reabrió la copia creada
  por el guardado exclusivo.
- El original mantuvo sus 1287 bytes y la copia incremental de 3031 bytes
  conservó las dos páginas. PDF.js recuperó las anotaciones FreeText y
  Highlight. Poppler confirmó ambas páginas y renderizó la copia. Mostró avisos
  de fuentes de reserva en este entorno. Una segunda pasada conservó la
  rotación de 90° y la caja de recorte, con texto y resaltado visibles.
- Al cancelar el primer selector y confirmar el segundo, la copia conservó ambas
  anotaciones. El borrador se reutilizó en el segundo guardado.
- `npm run verify:pr` completó todas sus etapas con 7960 pruebas aprobadas, 5 omitidas y cobertura aprobada.

## Revisión de riesgos

Se comprobaron superficie principal, UUIDs cerrados, entradas adicionales,
límite de texto, pérdida de autorización, revalidación tras el selector y
dos guardados concurrentes con el mismo nombre. Un solo guardado publicó la
copia y el origen conservó sus bytes. El editor requiere el archivo completo
y el destino debe admitir enlaces físicos. La caducidad de referencias
locales sigue ligada a la sesión y al contexto.

El borrador vive en memoria dentro del chat. PDF, Office e imágenes mantienen
sus vistas de lectura. Los cambios son locales al repositorio de desarrollo.
