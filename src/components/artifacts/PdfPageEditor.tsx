import { useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from 'react';
import { highlightOpacity, MAX_PDF_MARKS, MAX_PDF_TEXT, type PdfPoint, type PdfRect } from './pdf-marks';
import type { PdfEditing } from './usePdfEditing';
import './artifact-pdf-editor.css';

export function PdfEditToolbar({ editor }: { editor: PdfEditing }) {
  const canAdd = editor.allowed && !editor.saving && editor.marks.length < MAX_PDF_MARKS;
  return <div className="artifact-pdf-edit-bar" role="group" aria-label="Edición del PDF">
    <button type="button" disabled={!canAdd} aria-pressed={editor.tool === 'text'} onClick={() => editor.chooseTool('text')}>Añadir texto</button>
    <button type="button" disabled={!canAdd} aria-pressed={editor.tool === 'highlight'} onClick={() => editor.chooseTool('highlight')}>Resaltar</button>
    <button className="artifact-primary-action" type="button"
      disabled={!editor.allowed || !editor.marks.length || editor.saving || Boolean(editor.selection)}
      onClick={() => void editor.save()}>{editor.saving ? 'Guardando…' : 'Guardar como copia'}</button>
  </div>;
}

function pointOnPage(event: MouseEvent<HTMLButtonElement> | PointerEvent<HTMLButtonElement>): PdfPoint {
  const rect = event.currentTarget.getBoundingClientRect();
  const unit = (value: number) => Math.max(0, Math.min(1, value));
  return {
    x: unit((event.clientX - rect.left) / Math.max(1, rect.width)),
    y: unit((event.clientY - rect.top) / Math.max(1, rect.height)),
  };
}

function rectangle(start: PdfPoint, end: PdfPoint): PdfRect {
  return { x: Math.min(start.x, end.x), y: Math.min(start.y, end.y), width: Math.abs(start.x - end.x), height: Math.abs(start.y - end.y) };
}
function boxStyle(rect: PdfRect): CSSProperties {
  return { left: rect.x * 100 + '%', top: rect.y * 100 + '%', width: rect.width * 100 + '%', height: rect.height * 100 + '%' };
}

export function PdfPageMarks({ editor, page, scale }: { editor: PdfEditing; page: number; scale: number }) {
  const drag = useRef<PdfPoint>(null);
  const [candidate, setCandidate] = useState<PdfRect | null>(null);
  const clear = () => { drag.current = null; setCandidate(null); };
  const placing = editor.tool && !editor.selection && !editor.saving;
  const marks = editor.marks.filter(mark => mark.page === page);

  return <div className="artifact-pdf-mark-layer">
    {marks.map(mark => <button key={mark.id} type="button"
      className={'artifact-pdf-mark ' + (mark.kind === 'text' ? 'is-text' : 'is-highlight')}
      style={mark.kind === 'text' ? { ...boxStyle(mark), fontSize: mark.fontSize * scale + 'px' } : { ...boxStyle(mark), background: `rgba(255,218,65,${highlightOpacity})` }}
      aria-label={mark.kind === 'text' ? 'Editar anotación ' + mark.text : 'Seleccionar resaltado'}
      disabled={editor.saving} onClick={() => editor.selectMark(mark)}>{mark.kind === 'text' ? mark.text : ''}</button>)}
    {placing && <button type="button" className={'artifact-pdf-placement ' + editor.tool}
      aria-label={editor.tool === 'text' ? 'Colocar texto en la página' : 'Marcar un área de la página'}
      onClick={event => {
        if (editor.tool === 'text') editor.addText(event.detail ? pointOnPage(event) : { x: .2, y: .25 });
        else if (!event.detail) editor.highlight({ x: .2, y: .25, width: .34, height: .04 });
      }}
      onPointerDown={event => {
        if (editor.tool !== 'highlight' || event.button !== 0) return;
        drag.current = pointOnPage(event);
        event.currentTarget.setPointerCapture?.(event.pointerId);
      }}
      onPointerMove={event => {
        if (drag.current) setCandidate(rectangle(drag.current, pointOnPage(event)));
      }}
      onPointerUp={event => {
        if (!drag.current) return;
        const rect = rectangle(drag.current, pointOnPage(event));
        clear();
        if (rect.width > .005 && rect.height > .005) editor.highlight(rect);
      }}
      onPointerCancel={clear}
      onLostPointerCapture={clear} />}
    {candidate && <span className="artifact-pdf-highlight-candidate" style={boxStyle(candidate)} />}
  </div>;
}

export function PdfEditOverlay({ editor, units }: { editor: PdfEditing; units?: { width: number; height: number } }) {
  const { selection } = editor;
  if (selection && 'text' in selection && units) {
    return <form className="artifact-pdf-edit-card" aria-label="Texto de la anotación"
      onSubmit={event => { event.preventDefault(); editor.commitText(units); }}>
      <label>Texto de la anotación
        <input autoFocus maxLength={MAX_PDF_TEXT} value={selection.text} onChange={event => editor.updateText(event.target.value)} />
      </label>
      {editor.error && <p role="alert">{editor.error}</p>}
      <div className="artifact-pdf-edit-actions">
        {selection.mark && <button type="button" onClick={editor.remove}>Quitar texto</button>}
        <button type="button" onClick={editor.resetSelection}>Cancelar</button>
        <button type="submit" className="artifact-primary-action" disabled={!selection.text.trim()}>Aplicar</button>
      </div>
    </form>;
  }
  if (selection) return <div className="artifact-pdf-edit-card artifact-pdf-edit-actions">
    <button type="button" onClick={editor.resetSelection}>Cerrar selección</button>
    <button className="artifact-primary-action" type="button" onClick={editor.remove}>Quitar resaltado</button>
  </div>;
  if (editor.error) return <p className="artifact-pdf-edit-card" role="alert">{editor.error}</p>;
  if (editor.allowed === false) return <p className="artifact-pdf-edit-card" role="status">Este PDF tiene restringidas las anotaciones.</p>;
  if (editor.tool) return <p className="artifact-pdf-edit-hint" role="status">
    {editor.tool === 'text' ? 'Selecciona dónde añadir texto.' : 'Arrastra para resaltar un área.'}
  </p>;
  return null;
}
