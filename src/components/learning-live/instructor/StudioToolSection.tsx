import { useId, useState, type ReactNode } from 'react';
import { LiveIcon, type LiveIconName } from '../LiveIcon';

const SECTIONS_PREFERENCE = 'soflia.live.toolbox-sections';

/** Preferencia visual de este equipo; sin almacenamiento disponible se usan los valores predeterminados. */
function readSections(): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(SECTIONS_PREFERENCE) ?? '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {};
  } catch { return {}; }
}
function writeSection(id: string, open: boolean) {
  try { window.localStorage.setItem(SECTIONS_PREFERENCE, JSON.stringify({ ...readSections(), [id]: open })); } catch { /* preferencia efímera */ }
}

/**
 * Sección plegable de la caja de herramientas. El contenido permanece montado al plegarse:
 * relojes, formularios y alarmas conservan su estado aunque no estén visibles.
 */
export function StudioToolSection({ id, title, icon, meta, tone = 'muted', label, defaultOpen = false, children }: {
  id: string; title: string; icon: LiveIconName; meta?: ReactNode; tone?: 'muted' | 'accent' | 'alert';
  label?: string; defaultOpen?: boolean; children: ReactNode;
}) {
  const [open, setOpen] = useState(() => { const stored = readSections()[id]; return typeof stored === 'boolean' ? stored : defaultOpen; });
  const bodyId = useId();
  function toggle() { const next = !open; setOpen(next); writeSection(id, next); }
  return <section className={`studio-tool-section${open ? ' is-open' : ''}`} aria-label={label ?? title} data-section={id}>
    <h3 className="studio-tool-section-heading">
      <button type="button" aria-expanded={open} aria-controls={bodyId} onClick={toggle}>
        <LiveIcon name={icon} className="studio-tool-section-icon" />
        <span className="studio-tool-section-title">{title}</span>
        {meta !== undefined && meta !== null && meta !== '' && <span className={`studio-tool-section-meta is-${tone}`}>{meta}</span>}
        <LiveIcon name="chevron" className="studio-tool-section-chevron" />
      </button>
    </h3>
    <div id={bodyId} className="studio-tool-section-body" hidden={!open}>{children}</div>
  </section>;
}
