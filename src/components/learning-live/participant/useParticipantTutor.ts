import { useEffect, useRef, useState } from 'react';
import { acceptTutorConsent, askParticipantTutor, asksAboutStage, enableOrganizationAi, TutorPolicyError, type TutorAccess, type TutorContext, type TutorMessage } from '../../../services/participant-tutor';

export type TutorPhase = 'verifying' | 'viewing' | 'thinking';
/** El turno fallido permanece visible con su motivo; nunca se descarta en silencio. */
export type TutorFailure = { question: string; error: string; policy?: TutorPolicyError };
type TutorOptions = { practiceId?: string; captureStage?: () => Promise<string | undefined> };

export function useParticipantTutor(context: TutorContext, access?: TutorAccess, options: TutorOptions = {}) {
  const [messages, setMessages] = useState<TutorMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [pending, setPending] = useState(false);
  const [phase, setPhase] = useState<TutorPhase>('thinking');
  const [failed, setFailed] = useState<TutorFailure | null>(null);
  const [resolving, setResolving] = useState(false);
  const [viewStage, setViewStage] = useState(false);
  const running = useRef<AbortController | null>(null);
  useEffect(() => () => { running.current?.abort(); running.current = null; }, []);
  function cancel() { running.current?.abort(); running.current = null; setPending(false); setAnswer(''); setQuestion(''); }
  async function send(value = draft) {
    const text = value.trim(); if (!text || running.current) return;
    const controller = new AbortController(); running.current = controller;
    setPending(true); setFailed(null); setAnswer(''); setQuestion(text); setDraft(''); setPhase('verifying');
    const timeout = window.setTimeout(() => controller.abort(), 70000);
    try {
      // La captura solo ocurre por petición del participante (botón activo o pregunta sobre la pantalla).
      const frame = options.captureStage && (viewStage || asksAboutStage(text)) ? await options.captureStage().catch(() => undefined) : undefined;
      const response = await askParticipantTutor(text, messages, context, controller.signal, partial => { if (running.current === controller) setAnswer(partial); }, access, {
        practiceId: options.practiceId, frame, onPhase: next => { if (running.current === controller) setPhase(next); },
      });
      if (running.current !== controller) return;
      setMessages(previous => [...previous.slice(-38), { role: 'user', text }, { role: 'model', text: response }]);
      setAnswer(''); setQuestion('');
    } catch (cause) {
      if (running.current !== controller) return;
      const error = controller.signal.aborted ? 'La respuesta tardó demasiado. Vuelve a intentar.'
        : cause instanceof TutorPolicyError ? cause.message
        : cause instanceof Error && cause.message ? cause.message : 'No pudimos consultar a Soflia. Revisa tu conexión y vuelve a intentar.';
      setFailed({ question: text, error, ...(cause instanceof TutorPolicyError ? { policy: cause } : {}) });
      setAnswer(''); setQuestion('');
    } finally { window.clearTimeout(timeout); if (running.current === controller) { running.current = null; setPending(false); } }
  }
  function retry() { const text = failed?.question; if (text) void send(text); }
  function editFailed() { if (failed) { setDraft(failed.question); setFailed(null); } }
  async function resolvePolicy(action: 'consent' | 'enable') {
    if (!access || !failed?.policy || resolving) return;
    setResolving(true);
    try {
      if (action === 'consent') await acceptTutorConsent(access, failed.policy.policy);
      else if (failed.policy.policy) await enableOrganizationAi(access, failed.policy.policy);
      const text = failed.question; setFailed(null); void send(text);
    } catch (cause) {
      setFailed(previous => previous && { ...previous, error: cause instanceof Error ? cause.message : 'Learning no confirmó el cambio. Reintenta.' });
    } finally { setResolving(false); }
  }
  return {
    messages, draft, setDraft, question, answer, pending, phase, failed, resolving, viewStage, setViewStage,
    send, cancel, retry, editFailed,
    acceptConsent: () => resolvePolicy('consent'), enableAi: () => resolvePolicy('enable'),
    clear: () => { if (!running.current) { setMessages([]); setFailed(null); } },
  };
}
