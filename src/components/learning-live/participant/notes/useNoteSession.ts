import { useCallback, useEffect, useRef, useState } from 'react';
import type { LiveNoteDetail } from '../../../../shared/live-notes.contract';
import type { LiveNotesResult } from '../../../../shared/live-notes';
import type { LiveNoteAssistAction, LiveNotesStore } from '../useLiveNotes';
import { markdownToNoteHtml, NOTE_HTML_LIMIT, sanitizeNoteHtml } from './note-format';

export const AUTOSAVE_DELAY_MS = 1200;
type Field = 'title' | 'content_html' | 'tags';
export type NoteSaveStatus = 'idle' | 'pending' | 'saving' | 'saved' | 'error' | 'needs_title';
export type NoteAssistantState = { status: 'idle' | 'loading' | 'ready' | 'error'; action?: LiveNoteAssistAction; prompt?: string; text?: string; error?: string };

/** Borrador mutable de una nota abierta; las tareas de guardado leen su estado al ejecutarse. */
type Draft = {
  key: string; noteId: string | null; lessonId: string; title: string; html: string; tags: string[];
  dirty: Set<Field>; deleted: boolean;
};

const freshDraft = (key: string, noteId: string | null, lessonId: string): Draft => ({ key, noteId, lessonId, title: '', html: '', tags: [], dirty: new Set(), deleted: false });

/**
 * Estado de la nota abierta, independiente de dónde se muestre (panel o ventana): carga con `get`,
 * autoguardado serializado con `update` (o `create` la primera vez) y protección contra respuestas
 * tardías de otra nota. Al cambiar de nota o cerrar el aula se guardan los cambios pendientes.
 */
export function useNoteSession(store: LiveNotesStore) {
  const view = store.view.kind === 'editor' ? store.view : null;
  const key = view?.key ?? '';
  const [noteId, setNoteId] = useState<string | null>(null);
  const [lessonId, setLessonIdState] = useState('');
  const [title, setTitleState] = useState('');
  const [html, setHtmlState] = useState('');
  const [tags, setTagsState] = useState<string[]>([]);
  const [detail, setDetail] = useState<LiveNoteDetail | null>(null);
  const [loadStatus, setLoadStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [loadError, setLoadError] = useState('');
  const [saveStatus, setSaveStatus] = useState<NoteSaveStatus>('idle');
  const [saveError, setSaveError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [assistant, setAssistant] = useState<NoteAssistantState>({ status: 'idle' });
  const draft = useRef<Draft>(freshDraft('', null, ''));
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const timer = useRef<number | undefined>(undefined);
  const loadToken = useRef(0);
  const assistToken = useRef(0);
  const storeRef = useRef(store);
  useEffect(() => { storeRef.current = store; });

  const enqueue = useCallback(<T,>(task: () => Promise<T>) => {
    const next = queue.current.then(task, task);
    queue.current = next.catch(() => undefined);
    return next;
  }, []);

  /** Guarda los campos pendientes del borrador indicado; si ya no está abierto, no toca la interfaz. */
  const saveDraft = useCallback((target: Draft) => enqueue(async () => {
    const active = () => draft.current === target;
    if (target.deleted || !target.dirty.size) return;
    if (!target.title.trim() || !target.lessonId) { if (active()) setSaveStatus('needs_title'); return; }
    if (target.html.length > NOTE_HTML_LIMIT) {
      if (active()) { setSaveStatus('error'); setSaveError('La nota supera el tamaño permitido. Divide el contenido en otra nota.'); }
      return;
    }
    const fields = [...target.dirty];
    target.dirty.clear();
    if (active()) { setSaveStatus('saving'); setSaveError(''); }
    const notes = storeRef.current;
    let result: LiveNotesResult;
    if (target.noteId) {
      result = await notes.update(target.noteId, {
        ...(fields.includes('title') ? { title: target.title.trim().slice(0, 256) } : {}),
        ...(fields.includes('content_html') ? { content_html: target.html } : {}),
        ...(fields.includes('tags') ? { tags: target.tags } : {}),
      });
    } else {
      result = await notes.create({ lesson_id: target.lessonId, title: target.title, kind: 'free_text', content_html: target.html, tags: target.tags });
      if (result.success && result.note) { target.noteId = result.note.id; notes.confirmCreated(target.key, result.note.id); }
    }
    if (!result.success) {
      fields.forEach(field => target.dirty.add(field));
      if (active()) { setSaveStatus('error'); setSaveError(result.error); }
      return;
    }
    if (!active()) return;
    if (result.note) { setDetail(result.note); setNoteId(result.note.id); }
    if (target.dirty.size) setSaveStatus('pending'); else setSaveStatus('saved');
  }), [enqueue]);

  // Cada edición reinicia la espera; lo escrito durante un guardado en curso queda en el siguiente.
  const schedule = useCallback(() => {
    window.clearTimeout(timer.current);
    const target = draft.current;
    timer.current = window.setTimeout(() => { void saveDraft(target); }, AUTOSAVE_DELAY_MS);
  }, [saveDraft]);

  const touch = useCallback((field: Field) => {
    draft.current.dirty.add(field);
    setSaveStatus(draft.current.title.trim() ? 'pending' : 'needs_title');
    schedule();
  }, [schedule]);

  // Abrir otra nota (o cerrar el aula) guarda lo pendiente del borrador anterior sin esperar.
  useEffect(() => {
    if (!key) return;
    const id = view?.id ?? null;
    // La tarjeta ya trae título y etiquetas: se muestran mientras llega el detalle.
    const summary = id ? storeRef.current.notes.find(item => item.id === id) : undefined;
    const target = draft.current.key === key ? draft.current
      : { ...freshDraft(key, id, summary?.lesson_id ?? storeRef.current.lessonId), title: summary?.title ?? '', tags: summary?.tags ?? [] };
    draft.current = target;
    setNoteId(target.noteId); setLessonIdState(target.lessonId); setTitleState(target.title); setHtmlState(target.html); setTagsState(target.tags);
    setSaveStatus(!target.noteId && !target.title.trim() ? 'needs_title' : 'idle'); setSaveError(''); setAssistant({ status: 'idle' }); setDetail(null); setDeleting(false);
    if (target.noteId) {
      const token = ++loadToken.current;
      setLoadStatus('loading'); setLoadError('');
      void storeRef.current.get(target.noteId).then(result => {
        if (token !== loadToken.current || draft.current !== target) return;
        if (!result.success || !result.note) { setLoadStatus('error'); setLoadError(result.success ? 'Learning no encontró esta nota.' : result.error); return; }
        const note = result.note;
        // Lo escrito mientras cargaba prevalece sobre la copia del servidor.
        if (!target.dirty.has('title')) { target.title = note.title; setTitleState(note.title); }
        if (!target.dirty.has('tags')) { target.tags = note.tags; setTagsState(note.tags); }
        if (!target.dirty.has('content_html')) { target.html = sanitizeNoteHtml(note.content_html); setHtmlState(target.html); }
        target.lessonId = note.lesson_id; setLessonIdState(note.lesson_id);
        setDetail(note); setLoadStatus('ready');
      });
    } else { setLoadStatus('ready'); setLoadError(''); }
    return () => {
      window.clearTimeout(timer.current);
      if (target.dirty.size) void saveDraft(target);
    };
    // La clave identifica la nota; el id cambia al crearla sin que deba recargarse.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, saveDraft]);

  const setTitle = useCallback((value: string) => { draft.current.title = value.slice(0, 256); setTitleState(draft.current.title); touch('title'); }, [touch]);
  const setHtml = useCallback((value: string) => { draft.current.html = value; setHtmlState(value); touch('content_html'); }, [touch]);
  const setTags = useCallback((value: string[]) => { draft.current.tags = value.slice(0, 20); setTagsState(draft.current.tags); touch('tags'); }, [touch]);
  const setLessonId = useCallback((value: string) => {
    if (draft.current.noteId) return;
    draft.current.lessonId = value; setLessonIdState(value);
    if (draft.current.title.trim()) touch('title');
  }, [touch]);

  /** Reintento inmediato tras un error de guardado. */
  const retrySave = useCallback(() => { window.clearTimeout(timer.current); void saveDraft(draft.current); }, [saveDraft]);

  /** Vuelve a leer la nota solo para actualizar el enriquecimiento; no pisa lo escrito. */
  const refresh = useCallback(async () => {
    const target = draft.current;
    if (!target.noteId) return;
    setRefreshing(true);
    const result = await storeRef.current.get(target.noteId);
    setRefreshing(false);
    if (draft.current === target && result.success && result.note) setDetail(result.note);
  }, []);

  const remove = useCallback(async () => {
    const target = draft.current;
    window.clearTimeout(timer.current);
    if (!target.noteId) { target.deleted = true; target.dirty.clear(); storeRef.current.openHome(); return true; }
    setDeleting(true);
    await queue.current;
    const removed = await storeRef.current.remove(target.noteId);
    if (draft.current !== target) return removed;
    setDeleting(false);
    if (removed) { target.deleted = true; target.dirty.clear(); storeRef.current.openHome(); }
    return removed;
  }, []);

  /** SofLIA trabaja sobre la versión guardada: primero se guarda lo pendiente. */
  const ask = useCallback(async (action: LiveNoteAssistAction, prompt?: string) => {
    const target = draft.current;
    const token = ++assistToken.current;
    setAssistant({ status: 'loading', action, prompt });
    window.clearTimeout(timer.current);
    await saveDraft(target);
    if (token !== assistToken.current || draft.current !== target) return;
    if (!target.noteId) { setAssistant({ status: 'error', action, prompt, error: 'Escribe un título para guardar la nota antes de pedir ayuda a SofLIA.' }); return; }
    if (target.dirty.size) { setAssistant({ status: 'error', action, prompt, error: 'Guarda la nota antes de pedir ayuda a SofLIA.' }); return; }
    const result = await storeRef.current.assist(target.noteId, action, prompt);
    if (token !== assistToken.current || draft.current !== target) return;
    if (!result.success || !result.assistant?.text.trim()) setAssistant({ status: 'error', action, prompt, error: result.success ? 'SofLIA no devolvió una respuesta.' : result.error });
    else setAssistant({ status: 'ready', action, prompt, text: result.assistant.text });
  }, [saveDraft]);

  const insertAssistant = useCallback(() => {
    if (!assistant.text) return;
    const separator = draft.current.html.trim() ? '<hr>' : '';
    setHtml(`${draft.current.html}${separator}${markdownToNoteHtml(assistant.text)}`);
  }, [assistant.text, setHtml]);

  const addTag = useCallback((tag: string) => { if (!draft.current.tags.includes(tag) && draft.current.tags.length < 20) setTags([...draft.current.tags, tag]); }, [setTags]);

  return {
    key, noteId, lessonId, setLessonId, title, setTitle, html, setHtml, tags, setTags, addTag, detail,
    loadStatus, loadError, saveStatus, saveError, retrySave, refresh, refreshing, remove, deleting,
    assistant, ask, insertAssistant, clearAssistant: () => setAssistant({ status: 'idle' }),
  };
}
export type NoteSession = ReturnType<typeof useNoteSession>;
