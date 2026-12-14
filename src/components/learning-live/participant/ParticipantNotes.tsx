import { useEffect, useState, type FormEvent } from 'react';
import SelectDropdown from '../../ui/SelectDropdown';
import { LiveIcon } from '../LiveIcon';
import type { LiveNoteDraft, LiveNotesStore } from './useLiveNotes';

const dateFormat = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const formatDate = (value: string) => { const date = new Date(value); return Number.isNaN(date.getTime()) ? '' : dateFormat.format(date); };

/** Formulario común: nota libre o respuesta de SofLIA; la lección es obligatoria en Academy. */
export function NoteForm({ store, initial, onDone, onCancel }: {
  store: LiveNotesStore;
  initial?: Partial<LiveNoteDraft>;
  onDone?: () => void;
  onCancel?: () => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [text, setText] = useState(initial?.text ?? '');
  const [saved, setSaved] = useState(false);
  const kind = initial?.kind ?? 'free_text';
  useEffect(() => { store.ensureLoaded(); }, [store]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!store.lessonId || !title.trim() || !text.trim()) return;
    if (await store.create({ lesson_id: store.lessonId, title, kind, text, ...(initial?.question ? { question: initial.question } : {}) })) {
      setSaved(true); if (kind === 'free_text') { setTitle(''); setText(''); }
      onDone?.();
    }
  }
  const lessons = store.lessons.map(item => ({ value: item.id, label: item.title }));
  return <form className="participant-note-form" onSubmit={event => void submit(event)}>
    {store.status === 'loading' && <p className="participant-notes-muted" role="status">Cargando lecciones del curso…</p>}
    {store.status === 'error' && <p className="participant-notes-error" role="alert">{store.error} <button type="button" onClick={() => void store.load()}>Reintentar</button></p>}
    {store.status === 'ready' && !lessons.length && <p className="participant-notes-muted">El curso de esta sesión no tiene lecciones donde guardar notas.</p>}
    {lessons.length > 0 && <label><span>Lección</span><SelectDropdown aria-label="Lección de la nota" value={store.lessonId} onChange={value => store.setLessonId(String(value))} options={lessons} /></label>}
    <label><span>Título</span><input required maxLength={256} value={title} onChange={event => { setTitle(event.target.value); setSaved(false); }} placeholder="Ej. Idea clave de la lámina 3" /></label>
    {kind === 'free_text'
      ? <label><span>Nota</span><textarea required maxLength={8000} rows={4} value={text} onChange={event => { setText(event.target.value); setSaved(false); }} placeholder="Escribe lo que quieres recordar de la clase…" /></label>
      : <div className="participant-note-preview" aria-label="Contenido que se guardará"><small>Respuesta de SofLIA</small><p>{text}</p></div>}
    {store.status === 'ready' && store.error && <p className="participant-notes-error" role="alert">{store.error}</p>}
    {saved && <p className="participant-notes-saved" role="status"><LiveIcon name="check" />Guardada en tus notas de Academy.</p>}
    <div className="participant-note-actions">
      {onCancel && <button type="button" className="participant-secondary" onClick={onCancel}>Cancelar</button>}
      <button type="submit" className="participant-primary" disabled={store.saving || !store.lessonId || !title.trim() || !text.trim()}>{store.saving ? 'Guardando…' : 'Guardar nota'}</button>
    </div>
  </form>;
}

export function ParticipantNotes({ store }: { store: LiveNotesStore }) {
  const [writing, setWriting] = useState(false);
  const [confirm, setConfirm] = useState<string | null>(null);
  useEffect(() => { store.ensureLoaded(); }, [store]);
  const lessonTitle = (id: string) => store.lessons.find(item => item.id === id)?.title ?? 'Lección';
  return <div className="participant-notes">
    <header className="participant-notes-header">
      <div><strong>Mis notas</strong><small>{store.course ? store.course.title : 'Se guardan en tu cuaderno de Academy'}</small></div>
      <button type="button" className="participant-primary" aria-expanded={writing} onClick={() => setWriting(value => !value)}><LiveIcon name={writing ? 'close' : 'plus'} />{writing ? 'Cerrar' : 'Nueva nota'}</button>
    </header>
    <div className="participant-notes-scroll">
      {writing && <NoteForm store={store} onCancel={() => setWriting(false)} />}
      {store.status === 'loading' && !writing && <p className="participant-notes-muted" role="status">Cargando tus notas…</p>}
      {store.status === 'error' && !writing && <p className="participant-notes-error" role="alert">{store.error} <button type="button" onClick={() => void store.load()}>Reintentar</button></p>}
      {store.status === 'ready' && !store.notes.length && !writing && <div className="participant-notes-empty"><LiveIcon name="book" /><p>Guarda respuestas de SofLIA o escribe tus propias notas. Aparecerán también en tu cuaderno de Academy.</p></div>}
      <ul className="participant-notes-list">{store.notes.map(note => <li key={note.id}>
        <div><strong>{note.title}</strong><small>{lessonTitle(note.lesson_id)} · {formatDate(note.created_at)}</small><p>{note.excerpt}</p></div>
        {confirm === note.id
          ? <span className="participant-note-confirm"><button type="button" onClick={() => { void store.remove(note.id); setConfirm(null); }}>Eliminar</button><button type="button" onClick={() => setConfirm(null)}>No</button></span>
          : <button type="button" className="studio-icon-button" aria-label={`Eliminar nota ${note.title}`} onClick={() => setConfirm(note.id)}><LiveIcon name="close" /></button>}
      </li>)}</ul>
    </div>
  </div>;
}
