import { useState } from 'react';
import SelectDropdown from '../../../ui/SelectDropdown';
import { LiveIcon } from '../../LiveIcon';
import { useLearningShell } from '../../LearningShellContext';
import type { LiveNotesStore } from '../useLiveNotes';
import { NoteCard } from './NoteCard';
import { NoteIcon } from './NoteIcon';

/** Inicio del cuaderno en la clase: búsqueda, filtros por lección y etiqueta, y tarjetas de notas. */
export function NotesHome({ store, windowed, onPopout }: { store: LiveNotesStore; windowed?: boolean; onPopout?: () => void }) {
  const shell = useLearningShell();
  const [browserError, setBrowserError] = useState('');
  const lessonTitle = (id: string) => store.lessons.find(item => item.id === id)?.title ?? 'Lección';
  const lessonOptions = [{ value: '', label: 'Todas las lecciones' }, ...store.lessons.map(item => ({ value: item.id, label: item.title }))];
  const loading = store.status === 'idle' || store.status === 'loading';
  const empty = store.status === 'ready' && !store.notes.length;
  function openNotebook() {
    if (!store.notebookUrl || !shell.openBrowser) return;
    setBrowserError('');
    shell.openBrowser(store.notebookUrl).catch(() => setBrowserError('No se pudo abrir el cuaderno en el navegador.'));
  }
  return <section className="live-notes-home" aria-label="Mis notas">
    <header className="live-notes-header">
      <div className="live-notes-heading">
        <h3>Mis notas</h3>
        <p title={store.course?.title}>{store.course ? store.course.title : 'Se guardan en tu cuaderno de Academy'}</p>
      </div>
      <div className="live-notes-header-actions">
        {onPopout && !windowed && <button type="button" className="live-note-icon-button" aria-label="Abrir notas en ventana" title="Abrir en ventana" onClick={onPopout}><LiveIcon name="expand" /></button>}
        <button type="button" className="live-note-button is-primary" onClick={store.startNote} disabled={store.status !== 'ready' || !store.lessons.length}><LiveIcon name="plus" />Nueva nota</button>
      </div>
    </header>
    <div className="live-notes-filters">
      <label className="live-notes-search">
        <NoteIcon name="search" />
        <span className="studio-sr-only">Buscar en tus notas</span>
        <input type="search" value={store.filters.query} maxLength={200} placeholder="Buscar en tus notas" onChange={event => store.setQuery(event.target.value)} />
        {store.listing && <span className="live-notes-spinner" role="status" aria-label="Buscando" />}
      </label>
      {store.lessons.length > 1 && <SelectDropdown size="compact" aria-label="Filtrar por lección" value={store.filters.lessonId} onChange={value => store.setLessonFilter(String(value))} options={lessonOptions} className="live-notes-lesson-filter" />}
      {store.knownTags.length > 0 && <div className="live-notes-chips" role="group" aria-label="Filtrar por etiqueta">
        {store.knownTags.slice(0, 24).map(tag => <button key={tag} type="button" aria-pressed={store.filters.tag === tag} onClick={() => store.setTagFilter(tag)}>{tag}</button>)}
      </div>}
    </div>
    <div className="live-notes-scroll">
      {loading && <div className="live-notes-skeleton" role="status" aria-label="Cargando tus notas"><span /><span /><span /></div>}
      {store.status === 'error' && <div className="live-notes-state is-error" role="alert">
        <NoteIcon name="cloudOff" />
        <p>{store.error || 'No se pudieron cargar tus notas.'}</p>
        <button type="button" className="live-note-button" onClick={() => void store.load()}><LiveIcon name="refresh" />Reintentar</button>
      </div>}
      {empty && !store.filtered && <div className="live-notes-state">
        <span className="live-notes-state-icon"><LiveIcon name="note" /></span>
        <h4>Tu cuaderno de la clase está vacío</h4>
        <p>Escribe una nota o guarda respuestas de SofLIA. Todo aparece también en tu cuaderno de Academy.</p>
        {store.lessons.length > 0 && <button type="button" className="live-note-button is-primary" onClick={store.startNote}><LiveIcon name="plus" />Nueva nota</button>}
      </div>}
      {empty && store.filtered && <div className="live-notes-state">
        <span className="live-notes-state-icon"><NoteIcon name="search" /></span>
        <h4>Sin resultados</h4>
        <p>Ninguna nota coincide con la búsqueda o los filtros.</p>
        <button type="button" className="live-note-button" onClick={store.clearFilters}>Limpiar filtros</button>
      </div>}
      {store.status === 'ready' && store.notes.length > 0 && <ul className="live-notes-grid" aria-label="Notas del curso" aria-busy={store.listing}>
        {store.notes.map(note => <NoteCard key={note.id} note={note} lessonTitle={lessonTitle(note.lesson_id)} onOpen={store.openNote} />)}
      </ul>}
      {store.notebookUrl && shell.openBrowser && <button type="button" className="live-notes-academy" onClick={openNotebook}><NoteIcon name="external" />Abrir cuaderno en Academy</button>}
      {browserError && <p className="live-notes-inline-error" role="alert">{browserError}</p>}
    </div>
  </section>;
}
