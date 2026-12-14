import { useCallback, useState } from 'react';
import type { LearningLiveSessionReference } from '../../../../shared/learning-live-session';
import type { StudioSnapshot } from '../../../../shared/live-studio.contract';
import { rateSession, readMyRating, type SessionRating } from '../../../../services/live-session-rating';

const PROMPT_KEY = 'soflia:live-rating-prompted';
const promptedInMemory = new Set<string>();

/** La invitación a calificar se muestra una sola vez por sesión, aunque el aula se vuelva a abrir. */
export function wasRatingPrompted(sessionId: string) {
  if (promptedInMemory.has(sessionId)) return true;
  try { return (JSON.parse(window.sessionStorage.getItem(PROMPT_KEY) ?? '[]') as unknown[]).includes(sessionId); } catch { return false; }
}
export function markRatingPrompted(sessionId: string) {
  promptedInMemory.add(sessionId);
  try {
    const stored = JSON.parse(window.sessionStorage.getItem(PROMPT_KEY) ?? '[]') as unknown[];
    const next = [...stored.filter((item): item is string => typeof item === 'string' && item !== sessionId), sessionId].slice(-50);
    window.sessionStorage.setItem(PROMPT_KEY, JSON.stringify(next));
  } catch { /* Sin almacenamiento basta la memoria de esta ventana. */ }
}

/** Calificación propia de la clase: la del snapshot (`my_rating`) o la recién enviada, la más reciente. */
export function useSessionRating(reference: LearningLiveSessionReference | undefined, snapshot: Pick<StudioSnapshot, 'my_rating'> | null | undefined) {
  const remote = readMyRating(snapshot);
  const [local, setLocal] = useState<SessionRating | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const rating = local && (!remote || remote.updated_at <= local.updated_at) ? local : remote ?? local;
  const submit = useCallback(async (value: number, comment: string) => {
    if (!reference) { setError('Abre la sesión para calificarla.'); return false; }
    setSaving(true); setError('');
    try {
      const result = await rateSession(reference, value, comment);
      if (!result.success) { setError(result.error); return false; }
      setLocal(result.rating);
      return true;
    } finally { setSaving(false); }
  }, [reference]);
  return { rating, saving, error, submit, clearError: useCallback(() => setError(''), []) };
}
export type SessionRatingState = ReturnType<typeof useSessionRating>;
