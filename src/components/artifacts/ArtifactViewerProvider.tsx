import { useCallback, useMemo, useRef, useState, useEffect, type ReactNode } from 'react';
import type { ArtifactReference, ViewerFile } from '../../shared/artifact-viewer';
import { VIEWER_LIMITS } from '../../shared/artifact-viewer';
import type { PdfMark } from './pdf-marks';
import { artifactViewerService } from '../../services/artifact-viewer';
import { ArtifactViewerContext, referenceKey } from './artifact-viewer-context';

function mergeFiles(next: ViewerFile[], previous: ViewerFile[], selected?: ArtifactReference) {
  const files = new Map<string, ViewerFile>();
  for (const file of [...next, ...previous]) {
    const key = referenceKey(file.reference);
    if (!files.has(key)) files.set(key, file);
  }
  const visible = [...files.values()].slice(0, VIEWER_LIMITS.tabs);
  if (selected) {
    const key = referenceKey(selected);
    const file = files.get(key);
    if (file && !visible.some(item => referenceKey(item.reference) === key)) visible[visible.length - 1] = file;
  }
  return visible;
}

function clearMatchingDraft<T>(drafts: ReadonlyMap<string, T>, key: string, expected: T): ReadonlyMap<string, T> {
  if (drafts.get(key) !== expected) return drafts;
  const next = new Map(drafts);
  next.delete(key);
  return next;
}

export function ArtifactViewerProvider({ children }: { children: ReactNode }) {
  const [files, setFiles] = useState<ViewerFile[]>([]);
  const [localFiles, setLocalFiles] = useState<ViewerFile[]>([]);
  const [selected, setSelected] = useState<ArtifactReference | null>(null);
  const [drafts, setDrafts] = useState<ReadonlyMap<string, string>>(() => new Map());
  const [pdfDrafts, setPdfDrafts] = useState<ReadonlyMap<string, readonly PdfMark[]>>(() => new Map());
  const [error, setError] = useState('');
  const revision = useRef(0);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const select = useCallback((reference: ArtifactReference) => {
    revision.current++;
    setSelected(reference);
  }, []);
  const open = useCallback((next: ViewerFile[], reference: ArtifactReference) => {
    setError('');
    setFiles(previous => mergeFiles(next, previous, reference));
    select(reference);
  }, [select]);
  const close = useCallback(() => { revision.current++; setSelected(null); setError(''); }, []);
  const remember = useCallback((file: ViewerFile) => setLocalFiles(previous => mergeFiles([file], previous)), []);
  const setDraft = useCallback((reference: ArtifactReference, text?: string) => {
    setDrafts(previous => {
      const next = new Map(previous);
      if (text === undefined) next.delete(referenceKey(reference));
      else next.set(referenceKey(reference), text);
      return next;
    });
  }, []);
  const pick = useCallback(async (onOpened?: () => void) => {
    const version = ++revision.current;
    setError('');
    try {
      const file = await artifactViewerService.pick();
      if (file && mounted.current && version === revision.current) { remember(file); open([file], file.reference); onOpened?.(); }
    } catch (failure) {
      if (mounted.current && version === revision.current) setError(failure instanceof Error ? failure.message : 'No pude seleccionar el archivo.');
    }
  }, [open, remember]);
  const publishCopy = useCallback(async (save: () => Promise<ViewerFile | null>, clearDraft: () => void) => {
    const version = revision.current;
    const copy = await save();
    if (copy && mounted.current) {
      clearDraft();
      remember(copy);
      if (version === revision.current) open([copy], copy.reference);
    }
    return copy;
  }, [open, remember]);
  const saveEdit = useCallback((reference: ArtifactReference, text: string) =>
    publishCopy(() => artifactViewerService.saveEditedCopy({ reference, text }),
      () => setDrafts(previous => clearMatchingDraft(previous, referenceKey(reference), text))), [publishCopy]);
  const setPdfDraft = useCallback((reference: ArtifactReference, marks: readonly PdfMark[]) => {
    setPdfDrafts(previous => {
      const next = new Map(previous);
      if (marks.length) next.set(referenceKey(reference), marks);
      else next.delete(referenceKey(reference));
      return next;
    });
  }, []);
  const savePdfEdit = useCallback((reference: ArtifactReference, marks: readonly PdfMark[], exportPdf: () => Promise<Uint8Array>) =>
    publishCopy(async () => {
      const bytes = await exportPdf();
      return mounted.current ? artifactViewerService.savePdfCopy(reference, bytes) : null;
    },
      () => setPdfDrafts(previous => clearMatchingDraft(previous, referenceKey(reference), marks))), [publishCopy]);
  const value = useMemo(() => ({ files, localFiles, selected, drafts, pdfDrafts, open, select, pick, close, error, setDraft, saveEdit, setPdfDraft, savePdfEdit }),
    [files, localFiles, selected, drafts, pdfDrafts, open, select, pick, close, error, setDraft, saveEdit, setPdfDraft, savePdfEdit]);
  return <ArtifactViewerContext.Provider value={value}>{children}</ArtifactViewerContext.Provider>;
}
