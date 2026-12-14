import { useEffect, useState, type FormEvent } from 'react';
import SelectDropdown from '../../../ui/SelectDropdown';
import { LiveIcon } from '../../LiveIcon';
import type { LiveNotesStore } from '../useLiveNotes';
import { NoteTags } from './NoteTags';
import './notes.css';

/** «Guardar en notas» desde una respuesta de SofLIA: lección, título y etiquetas; luego ofrece abrirla. */
export function NoteQuickForm({ store, question, answer, onCancel, onOpenNote }: {
  store: LiveNotesStore; question: string; answer: string; onCancel: () => void; onOpenNote?: (id: string) => void;
}) {
  const [title, setTitle] = useState(question.slice(0, 80));
  const [tags, setTags] = useState<string[]>([]);
  const [lessonId, setLessonId] = useState('');
  const [error, setError] = useState('');
  const [savedId, setSavedId] = useState<string | null>(null);
  useEffect(() => { store.ensureLoaded(); }, [store]);
  const lesson = lessonId || store.lessonId;
  const lessons = store.lessons.map(item => ({ value: item.id, label: item.title }));
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!lesson || !title.trim() || store.saving) return;
    setError('');
    const result = await store.create({ lesson_id: lesson, title, kind: 'tutor_answer', question, text: answer, tags });
    if (result.success && result.note) setSavedId(result.note.id);
    else setError(result.success ? 'Learning no confirmó la nota.' : result.error);
  }
  if (savedId) return <div className="live-note-quick is-saved" role="status">
    <p><LiveIcon name="check" />Guardada en tus notas de Academy.</p>
    <div className="live-note-quick-actions">
      {onOpenNote && <button type="button" className="live-note-button is-primary" onClick={() => onOpenNote(savedId)}><LiveIcon name="note" />Abrir nota</button>}
      <button type="button" className="live-note-button" onClick={onCancel}>Listo</button>
    </div>
  </div>;
  return <form className="live-note-quick" onSubmit={event => void submit(event)} aria-label="Guardar respuesta en notas">
    {store.status === 'loading' && <p className="live-note-muted" role="status">Cargando lecciones del curso…</p>}
    {store.status === 'error' && <p className="live-notes-inline-error" role="alert">{store.error} <button type="button" onClick={() => void store.load()}>Reintentar</button></p>}
    {store.status === 'ready' && !lessons.length && <p className="live-note-muted">El curso de esta sesión no tiene lecciones donde guardar notas.</p>}
    {lessons.length > 0 && <label><span>Lección</span><SelectDropdown size="compact" aria-label="Lección de la nota" value={lesson} onChange={value => setLessonId(String(value))} options={lessons} /></label>}
    <label><span>Título</span><input required maxLength={256} value={title} onChange={event => setTitle(event.target.value)} placeholder="Ej. Idea clave de la lámina 3" /></label>
    <div className="live-note-quick-field"><span>Etiquetas</span><NoteTags tags={tags} onChange={setTags} suggestions={store.knownTags} label="Etiquetas de la nota" /></div>
    {error && <p className="live-notes-inline-error" role="alert">{error}</p>}
    <div className="live-note-quick-actions">
      <button type="button" className="live-note-button" onClick={onCancel}>Cancelar</button>
      <button type="submit" className="live-note-button is-primary" disabled={store.saving || !lesson || !title.trim()}>{store.saving ? 'Guardando…' : 'Guardar nota'}</button>
    </div>
  </form>;
}
