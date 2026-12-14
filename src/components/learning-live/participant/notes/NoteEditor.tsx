import { useId, useState } from 'react';
import SelectDropdown from '../../../ui/SelectDropdown';
import { LiveIcon } from '../../LiveIcon';
import type { LiveNotesStore } from '../useLiveNotes';
import { NoteAssistant, NoteEnrichment } from './NoteAssistant';
import { NoteIcon } from './NoteIcon';
import { NoteRichText } from './NoteRichText';
import { NoteTags } from './NoteTags';
import { formatNoteDate, noteSourceLabel } from './note-format';
import type { NoteSession } from './useNoteSession';

function SaveStatus({ session }: { session: NoteSession }) {
  const { saveStatus } = session;
  if (saveStatus === 'error') return <span className="live-note-save is-error" role="alert"><NoteIcon name="cloudOff" />{session.saveError || 'Error al guardar'}
    <button type="button" onClick={session.retrySave}>Reintentar</button></span>;
  const label = saveStatus === 'saving' ? 'Guardando…' : saveStatus === 'saved' ? 'Guardado' : saveStatus === 'pending' ? 'Cambios sin guardar' : saveStatus === 'needs_title' ? 'Escribe un título para guardar' : '';
  return <span className={`live-note-save${saveStatus === 'saved' ? ' is-saved' : ''}`} role="status" aria-live="polite">
    {saveStatus === 'saving' && <span className="live-notes-spinner" aria-hidden="true" />}
    {saveStatus === 'saved' && <LiveIcon name="check" />}
    {label}
  </span>;
}

/** Editor de una nota: título, lección, etiquetas, texto enriquecido y paneles de IA y SofLIA. */
export function NoteEditor({ store, session, windowed, onPopout }: { store: LiveNotesStore; session: NoteSession; windowed?: boolean; onPopout?: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const confirmText = useId();
  const [panel, setPanel] = useState<'enrichment' | 'soflia' | null>(null);
  const isNew = !session.noteId;
  const lesson = store.lessons.find(item => item.id === session.lessonId);
  const summary = session.detail;
  const source = summary ? noteSourceLabel(summary) : null;
  const lessons = store.lessons.map(item => ({ value: item.id, label: item.title }));

  const [deleteError, setDeleteError] = useState('');
  async function remove() {
    setDeleteError('');
    if (!await session.remove()) setDeleteError('No se pudo eliminar la nota. Reintenta.');
  }

  return <section className={`live-note-editor-view${windowed ? ' is-windowed' : ''}`} aria-label={isNew ? 'Nueva nota' : 'Editar nota'}>
    <header className="live-note-editor-bar">
      <button type="button" className="live-note-back" onClick={store.openHome}><LiveIcon name="back" />Mis notas</button>
      <SaveStatus session={session} />
      <div className="live-note-editor-actions">
        {onPopout && !windowed && <button type="button" className="live-note-icon-button" aria-label="Abrir notas en ventana" title="Abrir en ventana" onClick={onPopout}><LiveIcon name="expand" /></button>}
        <button type="button" className="live-note-icon-button is-danger" aria-label={isNew ? 'Descartar nota' : 'Eliminar nota'} title={isNew ? 'Descartar' : 'Eliminar'} aria-expanded={confirming} onClick={() => setConfirming(value => !value)}><NoteIcon name="trash" /></button>
      </div>
    </header>
    {confirming && <div className="live-note-confirm" role="alertdialog" aria-label="Confirmar eliminación" aria-describedby={confirmText}>
      <p id={confirmText}>{isNew ? '¿Descartar esta nota sin guardar?' : '¿Eliminar esta nota? También se borrará de tu cuaderno de Academy.'}</p>
      <div>
        <button type="button" className="live-note-button" onClick={() => setConfirming(false)} autoFocus>Cancelar</button>
        <button type="button" className="live-note-button is-danger" disabled={session.deleting} onClick={() => void remove()}>{session.deleting ? 'Eliminando…' : isNew ? 'Descartar' : 'Eliminar'}</button>
      </div>
      {deleteError && <p className="live-notes-inline-error" role="alert">{deleteError}</p>}
    </div>}
    {session.loadStatus === 'error' ? <div className="live-notes-state is-error" role="alert">
      <NoteIcon name="cloudOff" /><p>{session.loadError}</p>
      <button type="button" className="live-note-button" onClick={store.openHome}>Volver a mis notas</button>
    </div> : <div className="live-note-workspace">
      <div className="live-note-document">
        <input className="live-note-title" aria-label="Título de la nota" placeholder="Título de la nota" maxLength={256} value={session.title} onChange={event => session.setTitle(event.target.value)} autoFocus={isNew} />
        <div className="live-note-meta">
          {isNew && lessons.length > 0
            ? <SelectDropdown size="compact" aria-label="Lección de la nota" value={session.lessonId} onChange={value => session.setLessonId(String(value))} options={lessons} className="live-note-lesson-select" />
            : <span className="live-note-meta-item"><LiveIcon name="book" />{lesson?.title ?? 'Lección'}</span>}
          {source && <span className={`live-note-source${source === 'SofLIA' ? ' is-soflia' : ''}`}><LiveIcon name={source === 'SofLIA' ? 'sparkles' : 'video'} />{source}</span>}
          {summary?.updated_at && <span className="live-note-meta-item is-date">{formatNoteDate(summary.updated_at)}</span>}
        </div>
        <NoteTags tags={session.tags} onChange={session.setTags} suggestions={store.knownTags} label="Etiquetas de la nota" />
        {session.loadStatus === 'loading'
          ? <div className="live-notes-skeleton is-document" role="status" aria-label="Cargando la nota"><span /><span /></div>
          : <NoteRichText key={session.key} value={session.html} onChange={session.setHtml} />}
      </div>
      <aside className="live-note-side" aria-label="Asistencia de la nota">
        {windowed ? <><NoteEnrichment session={session} /><NoteAssistant session={session} /></> : <>
          <div className="live-note-side-tabs" role="group" aria-label="Paneles de la nota">
            <button type="button" aria-expanded={panel === 'enrichment'} onClick={() => setPanel(value => value === 'enrichment' ? null : 'enrichment')}><LiveIcon name="sparkles" />Enriquecimiento IA<LiveIcon name="chevron" className="live-note-chevron" /></button>
            <button type="button" aria-expanded={panel === 'soflia'} onClick={() => setPanel(value => value === 'soflia' ? null : 'soflia')}><LiveIcon name="chat" />SofLIA<LiveIcon name="chevron" className="live-note-chevron" /></button>
          </div>
          {panel === 'enrichment' && <NoteEnrichment session={session} />}
          {panel === 'soflia' && <NoteAssistant session={session} />}
        </>}
      </aside>
    </div>}
  </section>;
}
