import { useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { VIEWER_LIMITS, type ArtifactReference } from '../../shared/artifact-viewer';
import { cleanTeamText } from '../../shared/background-team-display';
import { artifactViewerService } from '../../services/artifact-viewer';
import { MarkdownRenderer } from '../chat/MarkdownRenderer';
import { referenceKey, type ArtifactViewerState } from './artifact-viewer-context';

const markdownFormats = [
  { label: 'Encabezado', symbol: 'H', prefix: '## ' },
  { label: 'Negrita', symbol: 'B', prefix: '**', suffix: '**' },
  { label: 'Cursiva', symbol: 'I', prefix: '_', suffix: '_' },
  { label: 'Lista', symbol: '≡', prefix: '- ' },
] as const;

export function ArtifactTextEditor({ reference, extension, viewer }: { reference: ArtifactReference; extension: string; viewer: ArtifactViewerState }) {
  const [original, setOriginal] = useState<string>();
  const [readError, setReadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const editor = useRef<HTMLTextAreaElement>(null);
  const selection = useRef<{ start: number; end: number }>(null);
  const draft = viewer.drafts.get(referenceKey(reference));
  const value = draft ?? original ?? '';
  const previewText = useDeferredValue(value);
  const renderedMarkdown = useMemo(() => showPreview ? cleanTeamText(previewText) : '', [showPreview, previewText]);
  const markdown = extension === 'md';

  useEffect(() => {
    let active = true;
    void artifactViewerService.editSource(reference)
      .then(text => { if (active) setOriginal(text.replace(/\r\n|\r/g, '\n')); })
      .catch(error => { if (active) setReadError(error instanceof Error ? error.message : 'No pude abrir el editor.'); });
    return () => { active = false; };
  }, [reference]);
  useEffect(() => { if (original !== undefined) editor.current?.focus(); }, [original]);
  useLayoutEffect(() => {
    if (!selection.current) return;
    editor.current?.focus();
    editor.current?.setSelectionRange(selection.current.start, selection.current.end);
    selection.current = null;
  }, [value]);
  if (readError) return <p role="alert" className="artifact-preview-note">{readError}</p>;
  if (original === undefined) return <p role="status" className="artifact-preview-note">Preparando editor…</p>;

  const change = (text: string) => viewer.setDraft(reference, text === original ? undefined : text);
  const format = (prefix: string, suffix?: string) => {
    const field = editor.current;
    if (!field) return;
    const { selectionStart, selectionEnd } = field;
    const wrapped = suffix && selectionStart >= prefix.length
      && value.slice(selectionStart - prefix.length, selectionStart) === prefix
      && value.slice(selectionEnd, selectionEnd + suffix.length) === suffix;
    const start = suffix ? selectionStart : value.slice(0, selectionStart).lastIndexOf('\n') + 1;
    const selected = value.slice(start, selectionEnd);
    const insertion = suffix ? prefix + selected + suffix : selected.split('\n').map(line => prefix + line).join('\n');
    const next = wrapped
      ? value.slice(0, start - prefix.length) + selected + value.slice(selectionEnd + suffix.length)
      : value.slice(0, start) + insertion + value.slice(selectionEnd);
    if (next.length > VIEWER_LIMITS.textChars) {
      setSaveError('El documento alcanzó el límite de edición.');
      return;
    }
    setSaveError('');
    const newStart = wrapped ? start - prefix.length : selectionStart + prefix.length;
    const newEnd = wrapped ? newStart + selected.length : start + insertion.length - (suffix?.length ?? 0);
    selection.current = { start: newStart, end: newEnd };
    change(next);
  };

  const save = async () => {
    if (draft === undefined || saving) return;
    setSaving(true);
    setSaveError('');
    try { await viewer.saveEdit(reference, draft); }
    catch (error) { setSaveError(error instanceof Error ? error.message : 'No pude guardar la edición.'); }
    finally { setSaving(false); }
  };

  return <form className="artifact-editor" onSubmit={event => { event.preventDefault(); void save(); }}
    onKeyDown={event => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 's') return;
      event.preventDefault();
      void save();
    }}>
    {markdown && <div className="artifact-editor-toolbar">
      <div role="group" aria-label="Formato Markdown" className={showPreview ? 'artifact-format-tools with-preview' : 'artifact-format-tools'}>
        {markdownFormats.map(command => <button key={command.label} type="button" disabled={saving}
          aria-label={command.label} title={command.label} data-format={command.label}
          onClick={() => format(command.prefix, 'suffix' in command ? command.suffix : undefined)}>{command.symbol}</button>)}
      </div>
      <button type="button" className="artifact-preview-toggle" aria-label="Vista previa del borrador"
        aria-pressed={showPreview} onClick={() => setShowPreview(current => !current)}>Vista del borrador</button>
    </div>}
    <div className={showPreview ? 'artifact-editor-workspace with-preview' : 'artifact-editor-workspace'}>
      <div className="artifact-editor-writing">
        <textarea ref={editor} aria-label="Contenido del archivo" spellCheck={markdown || extension === 'txt'} maxLength={VIEWER_LIMITS.textChars}
          className={markdown || extension === 'txt' ? 'artifact-prose-input' : undefined}
          value={value} readOnly={saving} onChange={event => change(event.target.value)} />
      </div>
      {showPreview && <section className="artifact-editor-preview" aria-label="Representación del borrador">
        {renderedMarkdown.trim() ? <MarkdownRenderer text={renderedMarkdown} /> : <p className="artifact-preview-note">Empieza a escribir para ver el borrador aquí.</p>}
      </section>}
    </div>
    {saveError && <p role="alert" className="artifact-preview-note">{saveError}</p>}
    <footer className="artifact-editor-footer">
      <p role="status"><span className={draft === undefined ? 'artifact-editor-state' : 'artifact-editor-state modified'} aria-hidden="true" />{draft === undefined ? 'Sin cambios' : 'Cambios sin guardar'}</p>
      <button type="submit" className="artifact-primary-action" disabled={saving || draft === undefined}>{saving ? 'Guardando…' : 'Guardar como copia'}</button>
    </footer>
  </form>;
}
