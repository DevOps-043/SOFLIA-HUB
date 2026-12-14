import { useCallback, useRef, useState } from 'react';
import type { LearningLiveSessionReference } from '../../../shared/learning-live-session';
import type { LiveNote, LiveNotesOperation } from '../../../shared/live-notes.contract';
import { learningLiveService } from '../../../services/learning-live-service';

export type LiveNoteDraft = { lesson_id: string; title: string; kind: 'tutor_answer' | 'free_text'; question?: string; text: string };
type Lesson = { id: string; title: string };

/** Notas de Academy para el curso de la sesión; Learning deriva el curso, Hub solo elige la lección.
 * El aula se monta por sesión, así que el estado no se comparte entre sesiones. */
export function useLiveNotes(reference?: LearningLiveSessionReference) {
  const [course, setCourse] = useState<{ id: string; title: string } | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [notes, setNotes] = useState<LiveNote[]>([]);
  const [lessonId, setLessonId] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const generation = useRef(0);

  const request = useCallback(async (operation: LiveNotesOperation) => {
    if (!reference) return { success: false as const, code: 'not_ready' as const, error: 'Abre una sesión para usar tus notas.' };
    return learningLiveService.notes(reference, operation);
  }, [reference]);

  const load = useCallback(async () => {
    const current = ++generation.current;
    setStatus('loading'); setError('');
    const context = await request({ type: 'context' });
    if (current !== generation.current) return;
    if (!context.success) { setStatus('error'); setError(context.error); return; }
    const available = context.lessons ?? [];
    setCourse(context.course ?? null); setLessons(available);
    setLessonId(previous => available.some(item => item.id === previous) ? previous : available[0]?.id ?? '');
    const list = await request({ type: 'list' });
    if (current !== generation.current) return;
    if (!list.success) { setStatus('error'); setError(list.error); return; }
    setNotes(list.notes ?? []); setStatus('ready');
  }, [request]);

  const ensureLoaded = useCallback(() => { if (status === 'idle') void load(); }, [status, load]);

  const create = useCallback(async (draft: LiveNoteDraft) => {
    if (saving) return false;
    setSaving(true); setError('');
    try {
      const result = await request({ type: 'create', lesson_id: draft.lesson_id, title: draft.title.trim().slice(0, 256), kind: draft.kind, text: draft.text.trim().slice(0, 8000), ...(draft.question ? { question: draft.question.trim().slice(0, 2000) } : {}) });
      if (!result.success || !result.note) { setError(result.success ? 'Learning no confirmó la nota.' : result.error); return false; }
      const note = result.note;
      setNotes(previous => [note, ...previous.filter(item => item.id !== note.id)].slice(0, 100));
      setLessonId(draft.lesson_id);
      return true;
    } finally { setSaving(false); }
  }, [request, saving]);

  const remove = useCallback(async (noteId: string) => {
    const result = await request({ type: 'delete', note_id: noteId });
    if (!result.success) { setError(result.error); return false; }
    setNotes(previous => previous.filter(item => item.id !== noteId));
    return true;
  }, [request]);

  return { course, lessons, notes, lessonId, setLessonId, status, error, saving, load, ensureLoaded, create, remove };
}
export type LiveNotesStore = ReturnType<typeof useLiveNotes>;
