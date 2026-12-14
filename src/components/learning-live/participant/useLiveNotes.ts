import { useCallback, useEffect, useRef, useState } from 'react';
import type { LearningLiveSessionReference } from '../../../shared/learning-live-session';
import { LIVE_NOTE_ASSIST_ACTIONS, type LiveNote, type LiveNoteDetail, type LiveNotesOperation } from '../../../shared/live-notes.contract';
import type { LiveNotesResult } from '../../../shared/live-notes';
import { learningLiveService } from '../../../services/learning-live-service';

export type LiveNoteDraft = {
  lesson_id: string; title: string; kind: 'tutor_answer' | 'free_text';
  question?: string; text?: string; content_html?: string; tags?: string[];
};
export type LiveNotePatch = { title?: string; content_html?: string; tags?: string[] };
export type LiveNoteAssistAction = typeof LIVE_NOTE_ASSIST_ACTIONS[number];
/** Vista abierta del cuaderno; `key` se conserva al crear la nota para no remontar el editor. */
export type LiveNotesView = { kind: 'home' } | { kind: 'editor'; key: string; id: string | null };
export type LiveNotesFilters = { query: string; lessonId: string; tag: string };
type Lesson = { id: string; title: string };
type Failure = Extract<LiveNotesResult, { success: false }>;

const QUERY_DEBOUNCE_MS = 300;
const EMPTY_FILTERS: LiveNotesFilters = { query: '', lessonId: '', tag: '' };
const notReady: Failure = { success: false, code: 'not_ready', error: 'Abre una sesión para usar tus notas.' };

/** Resumen de tarjeta a partir del detalle que devuelve Learning al crear, leer o editar. */
export function noteSummary(note: LiveNoteDetail): LiveNote {
  return { id: note.id, lesson_id: note.lesson_id, title: note.title, excerpt: note.excerpt, tags: note.tags, source: note.source, created_at: note.created_at, updated_at: note.updated_at };
}

function mergeTags(previous: string[], next: string[]) {
  const merged = [...previous];
  for (const tag of next) if (tag && !merged.includes(tag)) merged.push(tag);
  return merged.slice(0, 200);
}

/** Notas de Academy para el curso de la sesión; Learning deriva el curso, Hub solo elige la lección.
 * El aula se monta por sesión, así que el estado no se comparte entre sesiones. La vista (inicio o
 * editor) vive aquí para que el panel lateral y la ventana amplia muestren lo mismo. */
export function useLiveNotes(reference?: LearningLiveSessionReference) {
  const [course, setCourse] = useState<{ id: string; title: string } | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [notes, setNotes] = useState<LiveNote[]>([]);
  const [total, setTotal] = useState(0);
  const [knownTags, setKnownTags] = useState<string[]>([]);
  const [notebookUrl, setNotebookUrl] = useState('');
  const [lessonId, setLessonId] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [listing, setListing] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [filters, setFilters] = useState<LiveNotesFilters>(EMPTY_FILTERS);
  const [appliedQuery, setAppliedQuery] = useState('');
  const [view, setView] = useState<LiveNotesView>({ kind: 'home' });
  const [windowed, setWindowed] = useState(false);
  const generation = useRef(0);
  const draftCounter = useRef(0);
  const contextReady = useRef(false);

  const request = useCallback(async (operation: LiveNotesOperation): Promise<LiveNotesResult> => {
    if (!reference) return notReady;
    const result = await learningLiveService.notes(reference, operation);
    if (result.success && result.notebook_url) setNotebookUrl(result.notebook_url);
    return result;
  }, [reference]);

  const remember = useCallback((list: LiveNote[]) => setKnownTags(previous => mergeTags(previous, list.flatMap(note => note.tags))), []);

  /** Lista con los filtros vigentes; una respuesta tardía de filtros anteriores se descarta. */
  const list = useCallback(async (applied: { query: string; lessonId: string; tag: string }) => {
    const current = ++generation.current;
    setListing(true);
    const result = await request({ type: 'list', ...(applied.lessonId ? { lesson_id: applied.lessonId } : {}), ...(applied.query ? { query: applied.query } : {}), ...(applied.tag ? { tag: applied.tag } : {}) });
    if (current !== generation.current) return;
    setListing(false);
    if (!result.success) { setStatus('error'); setError(result.error); return; }
    const items = result.notes ?? [];
    setNotes(items); remember(items);
    if (!applied.lessonId && !applied.query && !applied.tag) setTotal(items.length);
    setStatus('ready'); setError('');
  }, [request, remember]);

  const load = useCallback(async () => {
    const current = ++generation.current;
    setStatus('loading'); setError('');
    const context = await request({ type: 'context' });
    if (current !== generation.current) return;
    if (!context.success) { setStatus('error'); setError(context.error); return; }
    const available = context.lessons ?? [];
    contextReady.current = true;
    setCourse(context.course ?? null); setLessons(available);
    setLessonId(previous => available.some(item => item.id === previous) ? previous : available[0]?.id ?? '');
    await list({ query: appliedQuery, lessonId: filters.lessonId, tag: filters.tag });
  }, [request, list, appliedQuery, filters.lessonId, filters.tag]);

  const ensureLoaded = useCallback(() => { if (status === 'idle') void load(); }, [status, load]);

  // La búsqueda espera a que el participante deje de escribir.
  useEffect(() => {
    const query = filters.query.trim();
    if (query === appliedQuery) return;
    const timer = window.setTimeout(() => setAppliedQuery(query), QUERY_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [filters.query, appliedQuery]);

  const listKey = `${appliedQuery}\u0001${filters.lessonId}\u0001${filters.tag}`;
  const lastListKey = useRef(listKey);
  useEffect(() => {
    if (lastListKey.current === listKey) return;
    lastListKey.current = listKey;
    if (contextReady.current) void list({ query: appliedQuery, lessonId: filters.lessonId, tag: filters.tag });
  }, [listKey, list, appliedQuery, filters.lessonId, filters.tag]);

  const upsert = useCallback((note: LiveNoteDetail, created = false) => {
    const summary = noteSummary(note);
    setNotes(previous => created
      ? [summary, ...previous.filter(item => item.id !== summary.id)].slice(0, 100)
      : previous.map(item => item.id === summary.id ? summary : item));
    remember([summary]);
    if (created) setTotal(value => value + 1);
  }, [remember]);

  const create = useCallback(async (draft: LiveNoteDraft): Promise<LiveNotesResult> => {
    setSaving(true);
    try {
      const text = draft.text?.trim().slice(0, 8000);
      const result = await request({
        type: 'create', lesson_id: draft.lesson_id, title: draft.title.trim().slice(0, 256), kind: draft.kind,
        ...(text ? { text } : {}), ...(draft.content_html !== undefined ? { content_html: draft.content_html } : {}),
        ...(draft.question?.trim() ? { question: draft.question.trim().slice(0, 2000) } : {}),
        ...(draft.tags?.length ? { tags: draft.tags.slice(0, 20) } : {}),
      });
      if (!result.success) return result;
      if (!result.note) return { success: false, code: 'unavailable', error: 'Learning no confirmó la nota.' };
      upsert(result.note, true);
      setLessonId(draft.lesson_id);
      return result;
    } finally { setSaving(false); }
  }, [request, upsert]);

  const get = useCallback((noteId: string) => request({ type: 'get', note_id: noteId }), [request]);

  const update = useCallback(async (noteId: string, patch: LiveNotePatch): Promise<LiveNotesResult> => {
    const result = await request({ type: 'update', note_id: noteId, ...patch });
    if (result.success && result.note) upsert(result.note);
    return result;
  }, [request, upsert]);

  const remove = useCallback(async (noteId: string) => {
    const result = await request({ type: 'delete', note_id: noteId });
    if (!result.success) { setError(result.error); return false; }
    setNotes(previous => previous.filter(item => item.id !== noteId));
    setTotal(value => Math.max(0, value - 1));
    return true;
  }, [request]);

  const assist = useCallback((noteId: string, action: LiveNoteAssistAction, prompt?: string) =>
    request({ type: 'assist', note_id: noteId, action, ...(prompt?.trim() ? { prompt: prompt.trim().slice(0, 1000) } : {}) }), [request]);

  const openNote = useCallback((id: string) => setView({ kind: 'editor', key: id, id }), []);
  const startNote = useCallback(() => setView({ kind: 'editor', key: `nueva-${++draftCounter.current}`, id: null }), []);
  const openHome = useCallback(() => setView({ kind: 'home' }), []);
  /** Al crear la nota se conserva la clave del borrador: el editor sigue montado con su cursor. */
  const confirmCreated = useCallback((key: string, id: string) => setView(current => current.kind === 'editor' && current.key === key ? { kind: 'editor', key, id } : current), []);

  const setQuery = useCallback((query: string) => setFilters(previous => ({ ...previous, query: query.slice(0, 200) })), []);
  const setLessonFilter = useCallback((value: string) => setFilters(previous => ({ ...previous, lessonId: value })), []);
  const setTagFilter = useCallback((tag: string) => setFilters(previous => ({ ...previous, tag: previous.tag === tag ? '' : tag })), []);
  const clearFilters = useCallback(() => { setFilters(EMPTY_FILTERS); setAppliedQuery(''); }, []);
  const filtered = !!(filters.query.trim() || filters.lessonId || filters.tag);

  return {
    course, lessons, notes, total, knownTags, notebookUrl, lessonId, setLessonId, status, listing, error, saving,
    filters, filtered, setQuery, setLessonFilter, setTagFilter, clearFilters,
    view, openNote, startNote, openHome, confirmCreated, windowed, setWindowed,
    load, ensureLoaded, create, get, update, remove, assist,
  };
}
export type LiveNotesStore = ReturnType<typeof useLiveNotes>;
