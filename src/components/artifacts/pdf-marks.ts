import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';

export type PdfPoint = { x: number; y: number };
export type PdfRect = PdfPoint & { width: number; height: number };
export type PdfMark = PdfRect & { id: string; page: number } & (
  | { kind: 'text'; text: string; fontSize: number }
  | { kind: 'highlight' }
);

export const MAX_PDF_MARKS = 100;
export const MAX_PDF_TEXT = 100;
export const highlightOpacity = .38;
const annotationPrefix = 'pdfjs_internal_editor_soflia_';

type Viewport = ReturnType<PDFPageProxy['getViewport']>;
type PageUnits = Pick<Viewport, 'width' | 'height'>;

export function textMark(start: PdfPoint, text: string, pageUnits: PageUnits): PdfRect & { fontSize: number } {
  const normalFont = 12;
  const width = Math.min(pageUnits.width * .92, text.length * normalFont + 4);
  const fontSize = Math.max(.1, Math.min(normalFont, (width - 4) / text.length));
  const height = Math.min(pageUnits.height, fontSize * 1.35 + 2);
  return {
    x: Math.min(start.x, 1 - width / pageUnits.width),
    y: Math.min(start.y, 1 - height / pageUnits.height),
    width: width / pageUnits.width, height: height / pageUnits.height, fontSize,
  };
}

export function textIsSupported(text: string): boolean {
  // Las apariencias de texto del exportador usan Helvetica con codificación WinAnsi.
  return /^[\x20-\x7E\xA0-\xFFŒœŠšŸŽžƒˆ˜–—‘’‚“”„†‡•…‰‹›€™]+$/u.test(text);
}

export async function canAnnotatePdf(document: PDFDocumentProxy): Promise<boolean> {
  const { PermissionFlag } = await import('pdfjs-dist');
  const permissions = await document.getPermissions();
  return permissions === null || permissions.has(PermissionFlag.MODIFY_ANNOTATIONS);
}

export async function savePdfMarks(document: PDFDocumentProxy, marks: readonly PdfMark[]): Promise<Uint8Array> {
  const { AnnotationEditorType } = await import('pdfjs-dist');
  const preparedPages = new Map<number, Viewport>();
  const storage = document.annotationStorage;
  const keys: string[] = [];
  try {
    for (const mark of marks) {
      let viewport = preparedPages.get(mark.page);
      if (!viewport) {
        viewport = (await document.getPage(mark.page)).getViewport({ scale: 1 });
        preparedPages.set(mark.page, viewport);
      }
      const x = mark.x * viewport.width;
      const y = mark.y * viewport.height;
      const right = (mark.x + mark.width) * viewport.width;
      const bottom = (mark.y + mark.height) * viewport.height;
      const tl = viewport.convertToPdfPoint(x, y);
      const tr = viewport.convertToPdfPoint(right, y);
      const bl = viewport.convertToPdfPoint(x, bottom);
      const br = viewport.convertToPdfPoint(right, bottom);
      const rect = [Math.min(tl[0], br[0]), Math.min(tl[1], br[1]), Math.max(tl[0], br[0]), Math.max(tl[1], br[1])];
      const key = annotationPrefix + mark.id;
      const pageIndex = mark.page - 1;
      if (mark.kind === 'text') {
        storage.setValue(key, {
          annotationType: AnnotationEditorType.FREETEXT, rect, pageIndex,
          color: [10, 37, 64], fontSize: mark.fontSize / viewport.userUnit,
          value: mark.text, rotation: viewport.rotation,
        });
      } else {
        storage.setValue(key, {
          annotationType: AnnotationEditorType.HIGHLIGHT, rect, pageIndex,
          color: [255, 218, 65], opacity: highlightOpacity, rotation: 0,
          quadPoints: [...tl, ...tr, ...bl, ...br],
          outlines: [[...tl, ...tr, ...br, ...bl]],
        });
      }
      keys.push(key);
    }
    return await document.saveDocument();
  } finally {
    // La copia se reintenta desde el mismo borrador si se cancela el selector.
    keys.forEach(key => storage.remove(key));
  }
}
