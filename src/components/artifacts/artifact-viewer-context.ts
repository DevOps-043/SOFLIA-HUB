import { createContext, useContext } from 'react';
import type { PdfMark } from './pdf-marks';
import type { ArtifactReference, ViewerFile } from '../../shared/artifact-viewer';
export interface ArtifactViewerState {
  files: ViewerFile[];
  localFiles: ViewerFile[];
  drafts: ReadonlyMap<string, string>;
  pdfDrafts: ReadonlyMap<string, readonly PdfMark[]>;
  selected: ArtifactReference | null;
  open(files: ViewerFile[], selected: ArtifactReference): void;
  select(reference: ArtifactReference): void;
  pick(onOpened?: () => void): Promise<void>;
  setDraft(reference: ArtifactReference, text?: string): void;
  saveEdit(reference: ArtifactReference, text: string): Promise<ViewerFile | null>;
  setPdfDraft(reference: ArtifactReference, marks: readonly PdfMark[]): void;
  savePdfEdit(reference: ArtifactReference, marks: readonly PdfMark[], exportPdf: () => Promise<Uint8Array>): Promise<ViewerFile | null>;
  close(): void;
  error: string;
}
export const ArtifactViewerContext = createContext<ArtifactViewerState | null>(null);
export const useArtifactViewer = () => useContext(ArtifactViewerContext);
export function referenceKey(reference: ArtifactReference): string {
  return reference.kind === 'team' ? reference.jobId + ':' + reference.artifactId : reference.id;
}
