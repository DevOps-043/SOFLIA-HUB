import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { LiveIcon, type LiveIconName } from '../LiveIcon';
import avatarBadge from '../../../assets/soflia-avatar/badge-idle.png';
import { MarkdownRenderer } from '../../chat/MarkdownRenderer';
import { browsableUrl, useLearningShell } from '../LearningShellContext';
import type { useParticipantTutor } from './useParticipantTutor';
import { NoteQuickForm } from './notes/NoteQuickForm';
import type { LiveNotesStore } from './useLiveNotes';

type Tutor = ReturnType<typeof useParticipantTutor>;
const SUGGESTIONS: { label: string; prompt: string; icon: LiveIconName }[] = [
  { label: 'Dame una pista', prompt: 'Dame una pista para la actividad abierta.', icon: 'sparkles' },
  { label: 'Un ejemplo', prompt: 'Explícame el tema con un ejemplo sencillo.', icon: 'book' },
  { label: '¿Qué estamos viendo?', prompt: '¿Qué estamos viendo ahora en la transmisión y cómo se relaciona con la clase?', icon: 'screen' },
];
const PHASE_LABEL = { verifying: 'Verificando tu acceso…', viewing: 'Mirando la transmisión…', thinking: 'Soflia está escribiendo…' } as const;

function UserBubble({ text }: { text: string }) {
  return <article className="participant-tutor-message is-user" aria-label="Tu mensaje"><p>{text}</p></article>;
}

function AnswerActions({ question, answer, notes, onOpenNote }: { question: string; answer: string; notes: LiveNotesStore; onOpenNote?: (id: string) => void }) {
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(answer); setCopied(true); window.setTimeout(() => setCopied(false), 1800); } catch { setCopied(false); }
  }
  return <>
    <div className="participant-tutor-actions" role="group" aria-label="Acciones de la respuesta">
      <button type="button" onClick={() => void copy()}><LiveIcon name={copied ? 'check' : 'copy'} />{copied ? 'Copiado' : 'Copiar'}</button>
      <button type="button" aria-expanded={saving} onClick={() => setSaving(value => !value)}><LiveIcon name="bookmark" />Guardar en notas</button>
    </div>
    {saving && <div className="participant-tutor-save"><NoteQuickForm store={notes} question={question} answer={answer.slice(0, 8000)} onCancel={() => setSaving(false)} onOpenNote={onOpenNote ? (id) => { setSaving(false); onOpenNote(id); } : undefined} /></div>}
  </>;
}

function AnswerBubble({ text, question, notes, onOpenNote }: { text: string; question?: string; notes?: LiveNotesStore; onOpenNote?: (id: string) => void }) {
  return <article className="participant-tutor-message is-model" aria-label="Respuesta de Soflia">
    <img className="participant-tutor-avatar" src={avatarBadge} alt="" draggable={false} />
    <div className="participant-tutor-answer"><MarkdownRenderer text={text} />{notes && question !== undefined && <AnswerActions question={question} answer={text} notes={notes} onOpenNote={onOpenNote} />}</div>
  </article>;
}

export function ParticipantTutorPanel({ tutor, notes, onOpenNote, practiceOpen, hidden }: { tutor: Tutor; notes: LiveNotesStore; onOpenNote?: (id: string) => void; practiceOpen: boolean; hidden?: boolean }) {
  const shell = useLearningShell();
  const list = useRef<HTMLDivElement>(null);
  const [browserError, setBrowserError] = useState('');
  useEffect(() => { if (list.current) list.current.scrollTop = list.current.scrollHeight; }, [tutor.messages, tutor.answer, tutor.failed, tutor.pending]);
  // Los enlaces de SofLIA se abren en el navegador integrado; el aula queda minimizada y la llamada sigue.
  function openLinks(event: MouseEvent<HTMLDivElement>) {
    const anchor = (event.target as HTMLElement).closest('a[href]');
    const url = browsableUrl(anchor?.getAttribute('href'));
    if (!anchor || !url || !shell.openBrowser) return;
    event.preventDefault(); event.stopPropagation();
    setBrowserError('');
    shell.openBrowser(url).catch((error: unknown) => setBrowserError(error instanceof Error ? error.message : 'No se pudo abrir el navegador.'));
  }
  const empty = !tutor.messages.length && !tutor.pending && !tutor.failed;
  const failure = tutor.failed;
  return <div className="participant-tutor" id="participant-soflia-panel" role="tabpanel" aria-labelledby="participant-soflia-tab" hidden={hidden}>
    <header>
      <img className="participant-tutor-avatar" src={avatarBadge} alt="" draggable={false} />
      <div><strong>SofLIA</strong><small>Tu tutora en esta clase</small></div>
      <span className="participant-tutor-context" title="Soflia usa el tema, los materiales y la práctica abierta; nunca el guion del instructor"><LiveIcon name="file" />{practiceOpen ? 'Práctica abierta' : 'Esta clase'}</span>
      {shell.openBrowser && <button type="button" className="studio-icon-button" aria-label="Abrir navegador para la práctica" title="Abrir navegador para la práctica" onClick={() => shell.openBrowser?.().catch(() => setBrowserError('No se pudo abrir el navegador.'))}><LiveIcon name="globe" /></button>}
    </header>
    <div className="participant-tutor-messages" ref={list} role="log" aria-label="Conversación individual con Soflia" aria-live="polite" onClickCapture={openLinks}>
      {empty && <div className="participant-tutor-empty">
        <img className="participant-tutor-avatar is-large" src={avatarBadge} alt="" draggable={false} />
        <h3>¿En qué te ayudo con la clase?</h3>
        <p>Pregunta por el tema, los materiales o lo que se está proyectando. Tu conversación es privada: no se publica en el chat del grupo y el instructor solo ve temas anónimos y agregados para mejorar la clase.</p>
        <div className="participant-tutor-suggestions">{SUGGESTIONS.map(item => <button key={item.label} type="button" onClick={() => void tutor.send(item.prompt)}><LiveIcon name={item.icon} />{item.label}</button>)}</div>
      </div>}
      {tutor.messages.map((item, index) => item.role === 'user'
        ? <UserBubble key={index} text={item.text} />
        : <AnswerBubble key={index} text={item.text} question={tutor.messages[index - 1]?.text ?? ''} notes={notes} onOpenNote={onOpenNote} />)}
      {tutor.pending && <><UserBubble text={tutor.question} />{tutor.answer
        ? <AnswerBubble text={tutor.answer} />
        : <div className="participant-tutor-message is-model" role="status" aria-label={PHASE_LABEL[tutor.phase]}><img className="participant-tutor-avatar" src={avatarBadge} alt="" draggable={false} /><span className="participant-tutor-typing" aria-hidden="true"><i /><i /><i /></span><small className="participant-tutor-phase">{PHASE_LABEL[tutor.phase]}</small></div>}</>}
      {failure && !tutor.pending && <>
        <UserBubble text={failure.question} />
        <div className="participant-tutor-error" role="alert">
          <LiveIcon name="shield" />
          <div>
            <p>{failure.error}</p>
            <div className="participant-tutor-error-actions">
              {failure.policy?.reason === 'consent_required' && <button type="button" className="participant-primary" disabled={tutor.resolving} onClick={() => void tutor.acceptConsent()}>{tutor.resolving ? 'Guardando…' : 'Aceptar política de IA y continuar'}</button>}
              {failure.policy?.reason === 'org_disabled' && failure.policy.isAdmin && <button type="button" className="participant-primary" disabled={tutor.resolving} onClick={() => void tutor.enableAi()}>{tutor.resolving ? 'Activando…' : 'Habilitar IA en la organización'}</button>}
              {failure.policy?.reason !== 'org_disabled' && failure.policy?.reason !== 'consent_required' && <button type="button" className="participant-secondary" onClick={tutor.retry}>Reintentar</button>}
              <button type="button" className="participant-secondary" onClick={tutor.editFailed}>Editar pregunta</button>
            </div>
          </div>
        </div>
      </>}
    </div>
    {browserError && <p className="participant-tutor-browser-error" role="alert">{browserError}</p>}
    {tutor.messages.length > 0 && !tutor.pending && <div className="participant-tutor-suggestions is-inline">{SUGGESTIONS.map(item => <button key={item.label} type="button" onClick={() => void tutor.send(item.prompt)}><LiveIcon name={item.icon} />{item.label}</button>)}</div>}
    <form className="participant-tutor-composer" onSubmit={event => { event.preventDefault(); void tutor.send(); }}>
      <button type="button" className="participant-tutor-view" aria-pressed={tutor.viewStage} title={tutor.viewStage ? 'Soflia mirará la transmisión al responder' : 'Permitir que Soflia mire la transmisión al responder'} aria-label="Incluir lo que se ve en la transmisión" onClick={() => tutor.setViewStage(!tutor.viewStage)}><LiveIcon name="screen" /></button>
      <label className="studio-sr-only" htmlFor="participant-tutor-message">Tu pregunta a Soflia</label>
      <textarea id="participant-tutor-message" disabled={tutor.pending} rows={1} maxLength={2000} placeholder={tutor.viewStage ? 'Pregunta sobre lo que se proyecta…' : 'Pregúntale a SofLIA…'} value={tutor.draft} onChange={event => tutor.setDraft(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} />
      <button type={tutor.pending ? 'button' : 'submit'} className="participant-tutor-send" aria-label={tutor.pending ? 'Detener respuesta de Soflia' : 'Enviar pregunta a Soflia'} disabled={!tutor.pending && !tutor.draft.trim()} onClick={tutor.pending ? tutor.cancel : undefined}><LiveIcon name={tutor.pending ? 'pause' : 'send'} /></button>
    </form>
  </div>;
}
