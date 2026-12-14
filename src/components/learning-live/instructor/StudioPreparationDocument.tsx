import type { EngineSessionDocument } from '../../../shared/engine-session-documents.contract';
import { LiveIcon } from '../LiveIcon';

/** Fila compacta: el estado se lee en el chip y el contenido se revisa al desplegarla. */
export function StudioPreparationDocument({ document, published, busy, onPublish }: {
  document: EngineSessionDocument;
  published: boolean;
  busy: boolean;
  onPublish: () => void;
}) {
  const shareable = document.applicable && document.participant_sections.length > 0;
  const status = !document.applicable ? { label: 'No aplica', title: 'No aplica a esta sesión', tone: 'muted' }
    : published ? { label: 'Compartido', title: 'Compartido con el grupo', tone: 'accent' }
      : shareable ? { label: 'Sin compartir', title: 'Disponible para compartir con el grupo', tone: 'neutral' }
        : { label: 'Solo instructor', title: 'Contenido reservado al instructor', tone: 'muted' };
  return <details className={`studio-document${published ? ' is-shared' : ''}`}>
    <summary title={document.title}>
      <LiveIcon name="file" className="studio-document-icon" />
      <span className="studio-document-title">{document.title}</span>
      <span className={`studio-chip is-${status.tone}`} title={status.title}>{status.label}</span>
      <LiveIcon name="chevron" className="studio-preparation-chevron" />
    </summary>
    <div className="studio-document-body">
      {!document.applicable ? <p>{document.reason}</p> : <>
        {shareable && <div className="studio-document-actions">
          <small>{published ? 'Tu grupo ya puede consultarlo.' : 'Revisa el contenido antes de compartirlo.'}</small>
          <button type="button" className="studio-document-share" disabled={busy}
            aria-label={`${published ? 'Retirar del grupo' : 'Compartir con el grupo'} · ${document.title}`}
            onClick={onPublish}>
            <LiveIcon name={published ? 'close' : 'users'} />{published ? 'Retirar' : 'Compartir'}
          </button>
        </div>}
        {shareable && <section aria-label="Contenido para compartir" className="studio-preparation-audience">
          <h5><LiveIcon name="users" />Visible al compartir</h5>
          {document.participant_sections.map((section, index) =>
            <article key={index}><h6>{section.heading}</h6><p>{section.body}</p></article>)}
        </section>}
        {document.facilitator_sections.length > 0 && <section aria-label="Contenido reservado" className="studio-preparation-audience is-private">
          <h5><LiveIcon name="lock" />Reservado al instructor</h5>
          {document.facilitator_sections.map((section, index) =>
            <article key={index}><h6>{section.heading}</h6><p>{section.body}</p></article>)}
        </section>}
      </>}
    </div>
  </details>;
}
