import { useEffect, useState, type CSSProperties } from 'react';
import { ArrowUpRight, ChevronDown, ChevronUp, FileText, FolderOpen, Search, X } from './activity-icons';
import type { AgentActivity } from '../../shared/agent-activity';
import { teamStatusLabels } from '../../shared/background-team-display';
import { useAgentActivityPanel } from './agent-activity-context';
import { referenceKey, useArtifactViewer } from '../artifacts/artifact-viewer-context';
import { artifactFormat, artifactSize } from '../artifacts/artifact-format';
import { ArtifactFileIcon } from '../artifacts/ArtifactFileIcon';
import { useResizablePanel } from '../artifacts/useResizablePanel';
import { PanelResizeGrip } from '../PanelResizeGrip';
import { BackgroundJobControls } from './BackgroundJobControls';
import '../artifacts/file-workspace.css';
import './agent-activity.css';

const surfaces = { chat: 'Chat', orb: 'Orbe', whatsapp: 'WhatsApp', browser: 'Navegador', computer: 'Computer Use', meetings: 'Reuniones' };
const kinds = { analysis: 'Análisis', document: 'Documento', presentation: 'Presentación', browser: 'Revisión de página', computer: 'Trabajo en pantalla', meeting: 'Minuta' };
const states = { running: 'En progreso', completed: 'Listo', partial: 'Resultado parcial', unavailable: 'Pendiente', cancelled: 'Cancelado' };

const formatGroups = {
  all: { label: 'Tipos de archivo', families: [] },
  documents: { label: 'Documentos', families: ['word', 'markdown', 'text'] },
  pdf: { label: 'PDF', families: ['pdf'] },
  data: { label: 'Hojas y datos', families: ['sheet'] },
  slides: { label: 'Presentaciones', families: ['slides'] },
  images: { label: 'Imágenes', families: ['image'] },
  code: { label: 'Código y HTML', families: ['code'] },
};

const searchable = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('es');

/** El monitor presenta entregables; los registros de ejecución pertenecen al runtime. */
export function AgentActivityPanel({ className = '', style, onWidthChange, reserve = 0 }: { className?: string; style?: CSSProperties; onWidthChange?: (width: number) => void; reserve?: number }) {
  const panel = useAgentActivityPanel();
  const viewer = useArtifactViewer();
  const [query, setQuery] = useState('');
  const [formatGroup, setFormatGroup] = useState<keyof typeof formatGroups>('all');
  const [picking, setPicking] = useState(false);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [scopeFilter, setScopeFilter] = useState<'all' | 'current'>('all');
  const { bindPanel, width, resizing, minimum, maximum, handlers } = useResizablePanel({ storageKey: 'soflia:files-panel-width', initialWidth: 380, maxWidth: 640, reserve, enabled: Boolean(panel?.open) });
  const open = panel?.open;
  const setOpen = panel?.setOpen;
  useEffect(() => { if (open) onWidthChange?.(width); }, [onWidthChange, open, width]);
  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen?.(false); };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, [open, setOpen]);
  if (!panel?.open) return null;
  const { items, error, runningCount } = panel;
  const filter = searchable(query.trim());
  const filtering = Boolean(filter || formatGroup !== 'all');
  const matches = (value: string) => searchable(value).includes(filter);
  const matchesFormat = (extension: string) => formatGroup === 'all' || formatGroups[formatGroup].families.includes(artifactFormat(extension).family);
  const visibleItems = items.flatMap(item => {
    const origin = item.execution?.conversationId ?? item.origin?.conversationId;
    if (scopeFilter === 'current' && (!panel.activeConversationId || origin !== panel.activeConversationId)) return [];
    if (!filtering) return [item];
    const groupMatches = matches(item.execution?.title ?? kinds[item.kind]) || Boolean(origin && matches(panel.conversationTitles?.[origin] ?? ''));
    if (!item.execution) return formatGroup === 'all' && groupMatches ? [item] : [];
    const artifacts = item.execution.artifacts.filter(file => matchesFormat(file.format) && (groupMatches || matches(file.name)));
    if (formatGroup === 'all' && groupMatches) return [item];
    return artifacts.length ? [{ ...item, execution: { ...item.execution, artifacts } }] : [];
  });
  const localFiles = viewer?.localFiles.filter(file => matchesFormat(file.extension) && matches(file.name)) ?? [];
  const selectedKey = viewer?.selected ? referenceKey(viewer.selected) : null;
  const pick = async () => {
    if (!viewer || picking) return;
    setPicking(true);
    try { await viewer.pick(() => panel.setOpen(false)); }
    finally { setPicking(false); }
  };
  return <aside ref={bindPanel} aria-label="Archivos de SofLIA" className={`file-workspace agent-activity-panel ${resizing ? 'resizing' : ''} ${viewer?.selected ? 'over-viewer' : ''} ${className}`} style={{ ...style, width: width }}>
    <div role="separator" tabIndex={0} aria-label="Cambiar ancho de archivos" title="Arrastra para ajustar el ancho" aria-orientation="vertical" aria-valuemin={minimum} aria-valuemax={maximum} aria-valuenow={width} className="artifact-resize-handle group" {...handlers}><PanelResizeGrip resizing={resizing} /></div>
    <header className="agent-activity-header">
      <span className="agent-activity-heading-icon"><FileText size={19} /></span>
      <div><h2>Archivos</h2>{runningCount > 0 && <p role="status">Preparando resultados…</p>}</div>
      {viewer && <button type="button" className="agent-activity-open artifact-primary-action" disabled={picking} onClick={() => void pick()}><FolderOpen /><span>Abrir archivo</span></button>}
      <button type="button" aria-label="Ocultar panel de archivos" title="Cerrar panel" onClick={() => panel.setOpen(false)}><X size={16} /></button>
    </header>
    <div className="agent-activity-tools">
      <label className="agent-activity-search">
        <Search /><input type="search" aria-label="Buscar archivos" placeholder="Buscar por nombre" value={query} onChange={event => setQuery(event.target.value)} />
      </label>
      <div className="agent-activity-filters">
        <nav aria-label="Filtrar trabajos por conversación">
          <button type="button" aria-pressed={scopeFilter === 'current'} onClick={() => setScopeFilter('current')}>Este chat</button>
          <button type="button" aria-pressed={scopeFilter === 'all'} onClick={() => setScopeFilter('all')}>Todos</button>
        </nav>
        <label className="agent-activity-format">
          <select aria-label="Tipo de archivo" value={formatGroup} onChange={event => setFormatGroup(event.target.value as keyof typeof formatGroups)}>
            {Object.entries(formatGroups).map(([key, group]) => <option key={key} value={key}>{group.label}</option>)}
          </select>
          <ChevronDown size={13} />
        </label>
      </div>
    </div>
    <section aria-label="Trabajos y archivos" className="agent-activity-scroll">
      {error && <p role="alert" className="team-operation-error">{error}</p>}
      {viewer?.error && <p role="alert" className="team-operation-error">{viewer.error}</p>}
      {viewer && localFiles.length > 0 && <section className="agent-local-files" aria-label="Archivos locales abiertos">
        <h3>Abiertos en este chat</h3>
        <ul>{localFiles.map(file => {
          const key = referenceKey(file.reference);
          return <li key={key}><button type="button" aria-label={file.name} title={file.name} aria-current={key === selectedKey || undefined}
            onClick={() => { viewer.open([file], file.reference); panel.setOpen(false); }}>
            <ArtifactFileIcon extension={file.extension} />
            <span className="agent-local-name"><strong>{file.name}</strong><small>{artifactFormat(file.extension).label} · {artifactSize(file.bytes)}</small></span>
            <ArrowUpRight size={15} />
          </button></li>;
        })}</ul>
      </section>}
      {!visibleItems.length && !localFiles.length && <div className="agent-activity-empty">
        <div role="status">
          <span className="agent-empty-icon">{filtering ? <Search size={24} /> : <FolderOpen size={25} />}</span>
          <h3>{filtering ? 'Sin coincidencias' : 'Aún no hay archivos'}</h3>
          <p>{filtering ? 'Prueba otro nombre o tipo de archivo.' : scopeFilter === 'current' ? 'Los entregables de este chat aparecerán aquí.' : 'Abre un archivo local o encuentra aquí los resultados de SofLIA.'}</p>
        </div>
        {filtering && <button type="button" onClick={() => { setQuery(''); setFormatGroup('all'); }}>Limpiar filtros</button>}
      </div>}
      {visibleItems.map(item => <FileGroup key={item.id} item={item} collapsed={!filtering && Boolean(collapsed[item.id])}
        searching={filtering} onToggle={() => setCollapsed(previous => ({ ...previous, [item.id]: !previous[item.id] }))} />)}
    </section>
  </aside>;
}
function FileGroup({ item, collapsed, searching, onToggle }: { item: AgentActivity; collapsed: boolean; searching: boolean; onToggle: () => void }) {
  const panel = useAgentActivityPanel();
  const origin = item.execution?.conversationId ?? item.origin?.conversationId;
  const title = origin ? panel?.conversationTitles?.[origin] : undefined;
  return <article className="agent-activity-team">
    <div className="agent-file-group-heading">
      <div className="agent-file-group-copy">
        <strong>{item.execution?.title ?? kinds[item.kind]}</strong>
        <div className="agent-file-group-meta">
          <span>{surfaces[item.surface]}</span>
          <span className="agent-file-group-status">
            {item.status === 'running' && <span className="team-spinner" />}
            {item.execution ? teamStatusLabels[item.execution.status] : item.status === 'completed' ? 'Aportes preparados' : states[item.status]}
          </span>
        </div>
      </div>
      {!searching && <button type="button" aria-label={collapsed ? 'Mostrar trabajo' : 'Plegar trabajo'} aria-expanded={!collapsed} onClick={onToggle}>{collapsed ? <ChevronDown size={15} /> : <ChevronUp size={15} />}</button>}
    </div>
    {origin && title && panel?.openConversation
      ? <button type="button" className="text-xs text-accent underline underline-offset-2" onClick={() => panel.openConversation?.(origin)}>Abrir chat: {title}</button>
      : null}
    {!collapsed && (item.execution ? <BackgroundJobControls execution={item.execution} /> : <p className="agent-file-group-note">{item.status === 'running' ? 'Preparando aportes para el turno de origen…' : 'Estos aportes pertenecen al turno de origen; su preparación no confirma que el entregable esté terminado.'}</p>)}
  </article>;
}
