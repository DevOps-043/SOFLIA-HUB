import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { canAnnotatePdf, MAX_PDF_MARKS, MAX_PDF_TEXT, savePdfMarks, textIsSupported, textMark, type PdfMark, type PdfPoint, type PdfRect } from './pdf-marks';
import type { ViewerFile } from '../../shared/artifact-viewer';

export interface PdfEditSession {
  active: boolean;
  marks: readonly PdfMark[];
  update(marks: readonly PdfMark[]): void;
  save(marks: readonly PdfMark[], exportPdf: () => Promise<Uint8Array>): Promise<ViewerFile | null>;
}

type Tool = 'text' | 'highlight';
type Selection =
  | { page: number; anchor: PdfPoint; text: string; mark?: Extract<PdfMark, { kind: 'text' }> }
  | { page: number; mark: Extract<PdfMark, { kind: 'highlight' }> };
const emptyDraft: readonly PdfMark[] = [];

export function usePdfEditing(document: PDFDocumentProxy | null, page: number, session?: PdfEditSession) {
  const active = Boolean(session?.active);
  const [permission, setPermission] = useState<{ document: PDFDocumentProxy; allowed: boolean }>();
  const [tool, setTool] = useState<Tool | null>(null);
  const [selected, setSelected] = useState<Selection | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);
  const allowed = permission?.document === document ? permission.allowed : undefined;
  const marks = session?.marks ?? emptyDraft;
  const selection = selected?.page === page ? selected : null;

  useEffect(() => {
    if (!active || !document) return;
    let current = true;
    void canAnnotatePdf(document)
      .then(supports => { if (current) setPermission({ document, allowed: supports }); })
      .catch(() => { if (current) setPermission({ document, allowed: false }); });
    return () => { current = false; };
  }, [active, document]);

  const resetSelection = () => { setTool(null); setSelected(null); setError(''); };
  const chooseTool = (next: Tool) => {
    setSelected(null);
    setError('');
    setTool(previous => previous === next ? null : next);
  };
  const addText = (anchor: PdfPoint) => {
    setTool(null);
    setSelected({ page, anchor, text: '' });
  };
  const highlight = (rect: PdfRect) => {
    if (!session || marks.length >= MAX_PDF_MARKS) return;
    session.update([...marks, { ...rect, page, kind: 'highlight', id: crypto.randomUUID() }]);
    setTool(null);
  };
  const selectMark = (mark: PdfMark) => {
    setError('');
    setTool(null);
    setSelected(mark.kind === 'text'
      ? { page, anchor: mark, text: mark.text, mark }
      : { page, mark });
  };
  const updateText = (text: string) => {
    if (selection && 'text' in selection) setSelected({ ...selection, text });
  };
  const commitText = (units: { width: number; height: number }) => {
    if (!session || !selection || !('text' in selection)) return;
    const text = selection.text.trim().normalize('NFC');
    if (!text || text.length > MAX_PDF_TEXT || !textIsSupported(text)) {
      setError('Escribe hasta 100 caracteres de texto compatibles con el PDF.');
      return;
    }
    const mark: PdfMark = {
      ...textMark(selection.anchor, text, units),
      id: selection.mark?.id ?? crypto.randomUUID(), page, kind: 'text', text,
    };
    const next = selection.mark ? marks.map(item => item.id === mark.id ? mark : item) : [...marks, mark];
    if (next.length > MAX_PDF_MARKS) return;
    session.update(next);
    resetSelection();
  };
  const remove = () => {
    if (!session || !selection?.mark) return;
    session.update(marks.filter(mark => mark.id !== selection.mark?.id));
    resetSelection();
  };
  const save = async () => {
    if (!session || !document || !allowed || selection || !marks.length || inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    setError('');
    try { await session.save(marks, () => savePdfMarks(document, marks)); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'No pude guardar las anotaciones.'); }
    finally { inFlight.current = false; setSaving(false); }
  };

  return {
    active, allowed, marks, selection, tool, saving, error, resetSelection, chooseTool, addText, highlight,
    selectMark, updateText, commitText, remove, save,
  };
}

export type PdfEditing = ReturnType<typeof usePdfEditing>;
