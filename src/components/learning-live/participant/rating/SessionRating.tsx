import { useEffect, useId, useState, type FormEvent } from 'react';
import { StudioDialog } from '../../instructor/StudioDialog';
import { SESSION_RATING_COMMENT_LIMIT } from '../../../../services/live-session-rating';
import type { LearningLiveSessionReference } from '../../../../shared/learning-live-session';
import type { StudioSnapshot } from '../../../../shared/live-studio.contract';
import { markRatingPrompted, useSessionRating, wasRatingPrompted, type SessionRatingState } from './useSessionRating';
import './session-rating.css';

const LABELS = ['Muy mala', 'Mala', 'Regular', 'Buena', 'Excelente'];

export function StarIcon({ className }: { className?: string }) {
  return <svg className={className} width="20" height="20" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" aria-hidden="true">
    <path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8L12 3Z" />
  </svg>;
}

/** Estrellas (grupo de radios nativo: flechas para cambiar) y comentario opcional. */
function RatingFields({ value, onValue, comment, onComment }: { value: number; onValue: (value: number) => void; comment: string; onComment: (value: string) => void }) {
  const name = useId();
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return <>
    <fieldset className="session-rating-stars" onMouseLeave={() => setHover(0)}>
      <legend className="studio-sr-only">Calificación de la clase</legend>
      <div className="session-rating-star-row">
        {[1, 2, 3, 4, 5].map(star => <label key={star} className={star <= shown ? 'is-filled' : ''} onMouseEnter={() => setHover(star)}>
          <input type="radio" className="studio-sr-only" name={name} value={star} checked={value === star} onChange={() => onValue(star)} />
          <StarIcon />
          <span className="studio-sr-only">{star} {star === 1 ? 'estrella' : 'estrellas'}</span>
        </label>)}
      </div>
      <span className="session-rating-caption" aria-live="polite">{shown ? LABELS[shown - 1] : 'Elige de 1 a 5 estrellas'}</span>
    </fieldset>
    <label className="session-rating-comment">
      <span>Comentario <small>(opcional)</small></span>
      <textarea rows={3} maxLength={SESSION_RATING_COMMENT_LIMIT} value={comment} onChange={event => onComment(event.target.value)} placeholder="¿Qué te funcionó o qué mejorarías?" />
      <small className="session-rating-count">{comment.length}/{SESSION_RATING_COMMENT_LIMIT}</small>
    </label>
  </>;
}

function useRatingDraft(state: SessionRatingState) {
  const [value, setValue] = useState(state.rating?.rating ?? 0);
  const [comment, setComment] = useState(state.rating?.comment ?? '');
  return { value, setValue: (next: number) => { setValue(next); state.clearError(); }, comment, setComment };
}

/**
 * Diálogo «Calificar clase». En modo `leave` aparece al pulsar Salir: se puede omitir con un clic
 * («Salir sin calificar») y cerrarlo devuelve a la clase.
 */
export function SessionRatingDialog({ state, mode, onClose, onLeave }: { state: SessionRatingState; mode: 'manual' | 'leave'; onClose: () => void; onLeave?: () => void }) {
  const draft = useRatingDraft(state);
  const description = useId();
  const [done, setDone] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!draft.value || state.saving) return;
    if (!await state.submit(draft.value, draft.comment)) return;
    if (mode === 'leave') onLeave?.(); else setDone(true);
  }
  const leaving = mode === 'leave';
  return <StudioDialog title={leaving ? '¿Cómo estuvo la clase?' : 'Calificar clase'} icon="smile" closeLabel={leaving ? 'Cerrar y seguir en la clase' : 'Cerrar calificación'} descriptionId={description} className="session-rating-dialog" onClose={onClose}>
    {done ? <div className="session-rating-done" role="status">
      <p id={description}>¡Gracias! Tu calificación ayuda a mejorar las próximas clases.</p>
      <div className="studio-dialog-actions"><button type="button" onClick={onClose} autoFocus>Cerrar</button></div>
    </div> : <form onSubmit={event => void submit(event)}>
      <p id={description} className="studio-muted">{state.rating ? 'Puedes actualizar tu calificación cuando quieras.' : 'Es opcional y ayuda al instructor a mejorar la clase.'}</p>
      <RatingFields value={draft.value} onValue={draft.setValue} comment={draft.comment} onComment={draft.setComment} />
      {state.error && <p className="session-rating-error" role="alert">{state.error}</p>}
      <div className="studio-dialog-actions">
        {leaving ? <button type="button" onClick={onLeave}>Salir sin calificar</button> : <button type="button" onClick={onClose}>Cancelar</button>}
        <button type="submit" className="session-rating-submit" disabled={!draft.value || state.saving}>{state.saving ? 'Enviando…' : leaving ? 'Enviar y salir' : state.rating ? 'Actualizar calificación' : 'Enviar calificación'}</button>
      </div>
    </form>}
  </StudioDialog>;
}

/** Invitación no bloqueante al terminar la sesión: se puede ignorar sin afectar la salida. */
export function SessionRatingPrompt({ state, onDismiss }: { state: SessionRatingState; onDismiss: () => void }) {
  const draft = useRatingDraft(state);
  const [done, setDone] = useState(false);
  const title = useId();
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (draft.value && await state.submit(draft.value, draft.comment)) setDone(true);
  }
  return <section className="session-rating-prompt" aria-labelledby={title}>
    {done ? <p className="session-rating-thanks" role="status"><StarIcon />¡Gracias por calificar la clase!</p> : <form onSubmit={event => void submit(event)}>
      <h3 id={title}>¿Cómo estuvo la clase?</h3>
      <p className="studio-muted">Tu calificación es opcional y ayuda al instructor a mejorar.</p>
      <RatingFields value={draft.value} onValue={draft.setValue} comment={draft.comment} onComment={draft.setComment} />
      {state.error && <p className="session-rating-error" role="alert">{state.error}</p>}
      <div className="session-rating-prompt-actions">
        <button type="button" onClick={onDismiss}>Ahora no</button>
        <button type="submit" className="session-rating-submit" disabled={!draft.value || state.saving}>{state.saving ? 'Enviando…' : 'Enviar calificación'}</button>
      </div>
    </form>}
  </section>;
}

/**
 * Invitación al cerrar la sesión en Academy: aparece una sola vez y solo si el participante
 * aún no calificó.
 */
export function EndedSessionRating({ reference, snapshot }: { reference: LearningLiveSessionReference; snapshot: Pick<StudioSnapshot, 'my_rating'> }) {
  const state = useSessionRating(reference, snapshot);
  const sessionId = reference.session_id;
  const [visible, setVisible] = useState(() => !state.rating && !wasRatingPrompted(sessionId));
  useEffect(() => { if (visible) markRatingPrompted(sessionId); }, [visible, sessionId]);
  return visible ? <SessionRatingPrompt state={state} onDismiss={() => setVisible(false)} /> : null;
}
