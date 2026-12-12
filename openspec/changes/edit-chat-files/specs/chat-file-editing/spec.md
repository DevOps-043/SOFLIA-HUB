## ADDED Requirements

### Requirement: Explorar archivos desde el chat

El Hub SHALL ofrecer selección nativa, búsqueda de entregables por nombre y
acceso a los archivos locales abiertos durante el chat.

#### Scenario: Sin resultados generados
- **WHEN** una persona abre Archivos en un chat vacío
- **THEN** puede elegir un archivo local desde el panel

#### Scenario: Buscar un entregable
- **WHEN** una persona filtra el panel por nombre de archivo
- **THEN** ve los resultados coincidentes y puede abrirlos conservando el origen

#### Scenario: Combinar filtros
- **WHEN** la persona selecciona un tipo de archivo y busca un nombre con o sin tilde
- **THEN** los resultados respetan ambos filtros y el ámbito de conversación

### Requirement: Editar y guardar una copia

El visor SHALL editar archivos UTF-8 completos de los formatos MD, TXT, JSON,
CSV, HTML y HTM dentro del límite del editor. El guardado SHALL exigir un
destino elegido en el selector nativo y devolver la copia al visor.

#### Scenario: Guardar un borrador
- **WHEN** la persona cambia de pestaña y vuelve a un archivo con cambios
- **THEN** sus cambios siguen disponibles y puede guardarlos como una copia de la misma extensión

#### Scenario: Cancelación o destino ocupado
- **WHEN** cancela el selector o el nombre ya existe
- **THEN** el borrador permanece y se preservan los archivos existentes

#### Scenario: Referencia obsoleta o entrada no apta
- **WHEN** la referencia perdió autorización, el contenido original cambió, excede el límite o su formato no permite edición
- **THEN** Electron rechaza la escritura antes de publicar una copia

#### Scenario: Revisar Markdown antes de guardar
- **WHEN** se aplica formato o se edita un borrador Markdown
- **THEN** la persona puede revisar la representación actualizada junto al editor con espacio suficiente o alternar las vistas en un panel estrecho

### Requirement: Anotar y guardar un PDF

El visor SHALL permitir agregar texto y resaltar áreas sobre la página,
revisar o quitar las anotaciones del borrador y guardar los cambios como
una copia PDF con el selector nativo.

#### Scenario: Guardar anotaciones desde el panel compacto
- **WHEN** la persona anota una o más páginas y confirma el destino
- **THEN** la copia PDF conserva las páginas y añade las anotaciones en sus ubicaciones, mientras el origen conserva sus bytes

#### Scenario: Cancelar o rechazar la escritura
- **WHEN** se cancela el selector, el destino existe o el archivo pierde autorización
- **THEN** el borrador sigue disponible en el chat y los archivos existentes se preservan

### Requirement: Lectura enfocada de PDF

El lector SHALL ofrecer navegación por página, ajuste al ancho y a la página
completa, zoom y consulta opcional del texto de la página.

#### Scenario: Consultar una página en un espacio estrecho
- **WHEN** se abre el PDF en un panel compacto o se cambia su ancho
- **THEN** se ajusta una página completa al espacio visible por defecto y el usuario puede desplazarla al aplicar zoom manual

#### Scenario: Consultar texto sin alargar el visor
- **WHEN** se activa Texto en una página
- **THEN** el texto ocupa el mismo espacio de lectura y la acción Página recupera el lienzo y su zoom
