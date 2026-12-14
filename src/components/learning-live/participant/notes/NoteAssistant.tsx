import { useId, useState, type FormEvent } from 'react';
import { MarkdownRenderer } from '../../../chat/MarkdownRenderer';
import { LiveIcon, type LiveIconName } from '../../LiveIcon';
import type { LiveNoteAssistAction } from '../useLiveNotes';
import type { NoteSession } from './useNoteSession';

const ACTIONS: { action: LiveNoteAssistAction; label: string; icon: LiveIconName }[] = [
  { action: 'summarize', label: 'Resumir', icon: 'note' },
  { action: 'explain', label: 'Explicar', icon: 'book' },
  { action: 'study_questions', label: 'Preguntas de estudio', icon: 'quiz' },
  { action: 'improve', label: 'Mejorar redacción', icon: 'sparkles' },
];
const ACTION_LABEL = Object.fromEntries(ACTIONS.map(item => [item.action, item.label])) as Record<LiveNoteAssistAction, string>;

/** Enriquecimiento IA de Academy: resumen, conceptos clave y etiquetas sugeridas (con un clic). */
export function NoteEnrichment({ session }: { session: NoteSession }) {
  const titleId = useId();
  const enrichment = session.detail?.enrichment ?? null;
  const suggested = enrichment?.suggested_tags.filter(tag => !session.tags.includes(tag)) ?? [];
  const refresh = <button type="button" className="live-note-icon-button" aria-label="Actualizar enriquecimiento" title="Actualizar" disabled={!session.noteId || session.refreshing} onClick={() => void session.refresh()}><LiveIcon name="refresh" /></button>;
  let body;
  if (!session.noteId) body = <p className="live-note-muted">Guarda la nota para que SofLIA la analice.</p>;
  else if (!enrichment || enrichment.status === 'pending') body = <p className="live-note-muted" role="status">SofLIA está analizando tu nota. Actualiza en unos segundos.</p>;
  else if (enrichment.status === 'unavailable') body = <p className="live-note-muted">El análisis no está disponible para esta nota.</p>;
  else if (enrichment.status === 'failed') body = <p className="live-note-muted">No se pudo analizar la nota. Edítala o actualiza para intentarlo de nuevo.</p>;
  else body = <>
    {enrichment.knowledge_type && <span className="live-note-knowledge">{enrichment.knowledge_type}</span>}
    {enrichment.summary && <div className="live-note-section"><small>Resumen</small><p>{enrichment.summary}</p></div>}
    {enrichment.key_concepts.length > 0 && <div className="live-note-section"><small>Conceptos clave</small>
      <div className="live-note-concepts">{enrichment.key_concepts.map(concept => <span key={concept}>{concept}</span>)}</div></div>}
    {suggested.length > 0 && <div className="live-note-section"><small>Etiquetas sugeridas</small>
      <div className="live-note-suggested">{suggested.map(tag => <button key={tag} type="button" aria-label={`Agregar etiqueta ${tag}`} disabled={session.tags.length >= 20} onClick={() => session.addTag(tag)}><LiveIcon name="plus" />{tag}</button>)}</div></div>}
    <p className="live-note-disclaimer">Generado por SofLIA. Revisa el contenido antes de usarlo.</p>
  </>;
  return <section className="live-note-card-panel" aria-labelledby={titleId}>
    <header><span className="live-note-panel-icon"><LiveIcon name="sparkles" /></span><h4 id={titleId}>Enriquecimiento IA</h4>{refresh}</header>
    {body}
  </section>;
}

/** Acciones de SofLIA sobre la nota; el resultado se puede insertar en la nota o copiar. */
export function NoteAssistant({ session }: { session: NoteSession }) {
  const [prompt, setPrompt] = useState('');
  const titleId = useId();
  const promptId = useId();
  const [copied, setCopied] = useState(false);
  const { assistant } = session;
  const busy = assistant.status === 'loading';
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!prompt.trim() || busy) return;
    void session.ask('explain', prompt);
  }
  async function copy() {
    if (!assistant.text) return;
    try { await navigator.clipboard.writeText(assistant.text); setCopied(true); window.setTimeout(() => setCopied(false), 1800); } catch { setCopied(false); }
  }
  return <section className="live-note-card-panel" aria-labelledby={titleId}>
    <header><span className="live-note-panel-icon is-soflia"><LiveIcon name="sparkles" /></span><h4 id={titleId}>SofLIA</h4></header>
    <p className="live-note-muted">Pide ayuda sobre esta nota. SofLIA trabaja con la versión guardada.</p>
    <div className="live-note-actions-grid" role="group" aria-label="Acciones de SofLIA">
      {ACTIONS.map(item => <button key={item.action} type="button" disabled={busy || !session.title.trim()} aria-pressed={assistant.action === item.action && !assistant.prompt && assistant.status !== 'idle'} onClick={() => void session.ask(item.action)}><LiveIcon name={item.icon} />{item.label}</button>)}
    </div>
    <form className="live-note-prompt" onSubmit={submit}>
      <label className="studio-sr-only" htmlFor={promptId}>Pregunta a SofLIA sobre esta nota</label>
      <input id={promptId} value={prompt} maxLength={1000} placeholder="Pregúntale algo sobre esta nota…" onChange={event => setPrompt(event.target.value)} disabled={busy} />
      <button type="submit" className="live-note-icon-button is-primary" aria-label="Enviar a SofLIA" disabled={busy || !prompt.trim() || !session.title.trim()}><LiveIcon name="send" /></button>
    </form>
    {busy && <p className="live-note-muted" role="status"><span className="live-notes-spinner" aria-hidden="true" />SofLIA está trabajando en «{assistant.prompt ? 'tu pregunta' : ACTION_LABEL[assistant.action!]}»…</p>}
    {assistant.status === 'error' && <p className="live-notes-inline-error" role="alert">{assistant.error}</p>}
    {assistant.status === 'ready' && assistant.text && <article className="live-note-result" aria-label="Respuesta de SofLIA para la nota">
      <small>{assistant.prompt ? 'Respuesta' : ACTION_LABEL[assistant.action!]}</small>
      <div className="live-note-result-body"><MarkdownRenderer text={assistant.text} /></div>
      <div className="live-note-result-actions">
        <button type="button" className="live-note-button is-primary" onClick={session.insertAssistant}><LiveIcon name="plus" />Insertar en la nota</button>
        <button type="button" className="live-note-button" onClick={() => void copy()}><LiveIcon name={copied ? 'check' : 'copy'} />{copied ? 'Copiado' : 'Copiar'}</button>
        <button type="button" className="live-note-icon-button" aria-label="Descartar respuesta" onClick={session.clearAssistant}><LiveIcon name="close" /></button>
      </div>
    </article>}
  </section>;
}
