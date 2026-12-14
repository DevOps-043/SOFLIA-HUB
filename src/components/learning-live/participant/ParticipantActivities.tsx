import { useEffect, useState } from 'react';
import { usePracticeDrafts, type PracticeDraftStore } from '../usePracticeDrafts';
import { LiveIcon } from '../LiveIcon';
import { useStudioRuntime } from '../instructor/StudioRuntimeContext';
import { browsableUrl, useLearningShell } from '../LearningShellContext';
import { formatBytes } from '../format';
import './participant-activities.css';

export type ActivitiesView = { tab: 'activities' | 'materials'; open: { kind: 'practice' | 'quiz'; id: string } | null };
const LINK = /https?:\/\/[^\s)<>"']+/g;

export function ParticipantActivities({ onPractice, onExpandedChange, draftStore, windowed = false, onPopout, initialView, onViewChange }: {
  draftStore?: PracticeDraftStore;
  onPractice: (id?: string) => void;
  onExpandedChange?: (expanded: boolean) => void;
  /** Se muestra dentro de la ventana emergente: más espacio y sin botón para abrir otra. */
  windowed?: boolean;
  onPopout?: () => void;
  initialView?: ActivitiesView;
  onViewChange?: (view: ActivitiesView) => void;
}) {
  const runtime = useStudioRuntime()!;
  const shell = useLearningShell();
  const { state, user_id, asset_urls } = runtime.snapshot;
  const [tab, setTab] = useState<ActivitiesView['tab']>(initialView?.tab ?? 'activities');
  const [open, setOpen] = useState<ActivitiesView['open']>(initialView?.open ?? null);
  const localDrafts = usePracticeDrafts();
  const { drafts, setDraft } = draftStore ?? localDrafts;
  const [notice, setNotice] = useState('');
  useEffect(() => { onViewChange?.({ tab, open }); }, [tab, open, onViewChange]);
  const quiz = state.quizzes.find(item => item.id === state.active_quiz_id);
  const practice = open?.kind === 'practice' ? state.practices.find(item => item.id === open.id) : undefined;
  const openQuiz = open?.kind === 'quiz' && quiz?.id === open.id ? quiz : undefined;
  const saved = practice ? state.submissions.find(item => item.practice_id === practice.id && item.user_id === user_id) : undefined;
  const draft = practice ? (drafts[practice.id] ?? saved?.content ?? '') : '';
  const count = state.practices.length + (quiz ? 1 : 0);
  const documents = runtime.snapshot.published_documents || [];
  const myAnswer = (quizId: string) => state.answers.find(item => item.quiz_id === quizId && item.user_id === user_id)?.answer;
  function show(next: NonNullable<ActivitiesView['open']>) { onExpandedChange?.(true); setOpen(next); if (next.kind === 'practice') onPractice(next.id); setNotice(''); }
  function close() { onExpandedChange?.(false); setOpen(null); onPractice(undefined); }
  async function submitPractice() {
    if (!practice) return;
    const success = await runtime.send({ type: 'submit_practice', practice_id: practice.id, content: draft.trim() });
    setNotice(success ? 'Entrega guardada.' : 'No se guardó la entrega. Conservamos tu borrador para reintentar.');
  }
  function browse(url?: string) {
    if (!shell.openBrowser) return;
    shell.openBrowser(url).catch(() => setNotice('No se pudo abrir el navegador integrado.'));
  }
  const links = practice ? [...new Set(practice.instructions.match(LINK) ?? [])].map(browsableUrl).filter((item): item is string => !!item).slice(0, 4) : [];
  return <section className={`participant-learning-dock studio-panel${open ? ' is-expanded' : ''}${windowed ? ' is-windowed' : ''}`} aria-label="Actividades y materiales">
    <div className="participant-dock-header">
      <div className="participant-tabs" role="tablist" aria-label="Contenido del curso">
        <button role="tab" id="participant-activities-tab" aria-controls="participant-activities-panel" aria-selected={tab === 'activities'} onClick={() => { setTab('activities'); close(); }}><LiveIcon name="grid" />Actividades <b>{count}</b></button>
        <button role="tab" id="participant-materials-tab" aria-controls="participant-materials-panel" aria-selected={tab === 'materials'} onClick={() => { setTab('materials'); close(); }}><LiveIcon name="book" />Materiales <b>{state.materials.length + documents.length}</b></button>
      </div>
      {onPopout && <button type="button" className="participant-popout" onClick={onPopout} title="Ver actividades y materiales en una ventana más amplia"><LiveIcon name="expand" /><span>Abrir en ventana</span></button>}
    </div>
    <div className="participant-activity-list" id="participant-activities-panel" role="tabpanel" aria-labelledby="participant-activities-tab" hidden={tab !== 'activities' || !!open}>
      {!count && <div className="participant-content-empty"><LiveIcon name="grid" /><p>Las actividades aparecerán cuando el instructor las comparta.</p></div>}
      <div className="participant-card-grid">
        {quiz && <article className="participant-activity-card is-live">
          <span className="participant-activity-symbol"><LiveIcon name="quiz" /></span>
          <div><span className="participant-chip is-live">Quiz en curso</span><strong>{quiz.question}</strong><small>{myAnswer(quiz.id) !== undefined ? 'Respuesta guardada' : `${quiz.options.length} opciones · responde cuando estés listo`}</small></div>
          <button className="participant-primary" onClick={() => show({ kind: 'quiz', id: quiz.id })}>Abrir quiz</button>
        </article>}
        {state.practices.map(item => { const delivered = state.submissions.some(entry => entry.practice_id === item.id && entry.user_id === user_id); return <article className="participant-activity-card" key={item.id}>
          <span className="participant-activity-symbol"><LiveIcon name="file" /></span>
          <div><span className={`participant-chip${delivered ? ' is-done' : ''}`}>{delivered ? 'Entregada' : 'Pendiente'}</span><strong>{item.title}</strong><small>{item.instructions}</small></div>
          <button className="participant-primary" onClick={() => show({ kind: 'practice', id: item.id })}>Abrir actividad</button>
        </article>; })}
      </div>
    </div>
    <div className="participant-activity-list" id="participant-materials-panel" role="tabpanel" aria-labelledby="participant-materials-tab" hidden={tab !== 'materials' || !!open}>
      {!state.materials.length && !documents.length && <div className="participant-content-empty"><LiveIcon name="book" /><p>Aquí encontrarás las lecturas y archivos de la clase.</p></div>}
      {documents.map(document => <details key={document.id} className="participant-document">
        <summary><LiveIcon name="note" />{document.title}<LiveIcon name="chevron" /></summary>
        {document.sections.map((section, index) => <article key={index}><h4>{section.heading}</h4><p>{section.body}</p></article>)}
      </details>)}
      <div className="participant-card-grid">{state.materials.map(item => { const url = asset_urls[item.asset_path]; return <article className="participant-activity-card is-material" key={item.id}>
        <span className="participant-activity-symbol"><LiveIcon name={item.kind === 'reading' ? 'book' : 'file'} /></span>
        <div><span className="participant-chip">{item.kind === 'reading' ? 'Lectura' : 'Archivo'}</span><strong title={item.name}>{item.name}</strong><small>{formatBytes(item.bytes)}</small></div>
        {url ? shell.openBrowser
          ? <button className="participant-secondary" onClick={() => browse(url)}><LiveIcon name="globe" />Abrir material</button>
          : <a href={url} target="_blank" rel="noopener noreferrer" className="participant-secondary">Abrir material</a>
          : <span className="participant-muted">No disponible</span>}
      </article>; })}</div>
    </div>
    {open && <section className="participant-open-activity" aria-label="Actividad abierta">
      <header>
        <button className="participant-back" onClick={close}><LiveIcon name="back" />Volver</button>
        <span className={`participant-chip${openQuiz ? ' is-live' : ''}`}>{openQuiz ? 'Quiz' : 'Práctica'}</span>
        <button className="studio-icon-button" aria-label="Cerrar actividad" onClick={close}><LiveIcon name="close" /></button>
      </header>
      <div className="participant-workspace-scroll">
        <h3>{practice?.title || openQuiz?.question || 'Actividad finalizada'}</h3>
        {practice ? <form className="participant-practice-form" onSubmit={event => { event.preventDefault(); void submitPractice(); }}>
          <div className="participant-instructions"><small>Instrucciones</small><p>{practice.instructions}</p>
            {(links.length > 0 || shell.openBrowser) && <div className="participant-instruction-links">
              {links.map(url => <button key={url} type="button" className="participant-secondary" onClick={() => browse(url)} title={url}><LiveIcon name="globe" />{new URL(url).hostname}</button>)}
              {shell.openBrowser && !links.length && <button type="button" className="participant-secondary" onClick={() => browse()}><LiveIcon name="globe" />Abrir navegador para la práctica</button>}
            </div>}
          </div>
          <label>Tu entrega<textarea required maxLength={2000} rows={windowed ? 10 : 6} value={draft} onChange={event => { setDraft(practice.id, event.target.value); setNotice(''); }} placeholder="Escribe tu respuesta o pega el enlace de tu trabajo…" /></label>
          <div className="participant-form-footer"><small>{saved ? 'Ya entregaste esta práctica; puedes actualizarla.' : 'Tu borrador se conserva mientras permanezcas en esta sesión.'} · {draft.length}/2000</small><button type="submit" className="participant-primary" disabled={runtime.busy || !draft.trim()}>Guardar entrega</button></div>
        </form> : openQuiz ? <div className="participant-quiz">
          {myAnswer(openQuiz.id) !== undefined ? <p className="participant-quiz-status"><LiveIcon name="check" />Respuesta guardada. Espera a que el instructor comente los resultados.</p> : <p className="participant-quiz-status">Selecciona una respuesta.</p>}
          <div className="participant-quiz-options">{openQuiz.options.map((option, index) => { const chosen = myAnswer(openQuiz.id) === index; return <button key={index} aria-pressed={chosen} disabled={runtime.busy || myAnswer(openQuiz.id) !== undefined} onClick={async () => { const ok = await runtime.send({ type: 'answer_quiz', quiz_id: openQuiz.id, answer: index }); setNotice(ok ? 'Respuesta guardada.' : 'No se guardó tu respuesta. Reintenta.'); }}><span>{String.fromCharCode(65 + index)}</span>{option}{chosen && <LiveIcon name="check" />}</button>; })}</div>
        </div> : <p>El instructor retiró o cerró esta actividad.</p>}
        {notice && <p className="participant-activity-notice" role="status">{notice}</p>}
      </div>
    </section>}
  </section>;
}
