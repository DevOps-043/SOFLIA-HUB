import { useEffect, useId, useRef, useState } from 'react';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import { PdfEditOverlay, PdfEditToolbar, PdfPageMarks } from './PdfPageEditor';
import { usePdfEditing, type PdfEditSession } from './usePdfEditing';
import { loadPdf } from './pdf-runtime';

type PdfFit = 'width' | 'page';
const pagePadding = 24;
const compactPageWidth = 520;

export function PdfPreview({ base64, compact = false, editing }: { base64: string; compact?: boolean; editing?: PdfEditSession }) {
  const [document, setDocument] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [fitPreference, setFitPreference] = useState<PdfFit | null>(null);
  const [zoom, setZoom] = useState<number | null>(null);
  const [drawnScale, setDrawnScale] = useState(1);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [textRequested, setTextRequested] = useState(false);
  const [drawnPage, setDrawnPage] = useState<{ page: number; width: number; height: number }>();
  const editor = usePdfEditing(document, page, editing);
  const showText = textRequested && !editor.active;
  const [pageText, setPageText] = useState<string | null>(null);
  const textId = useId();
  const fit = fitPreference ?? (compact || size.width <= compactPageWidth ? 'page' : 'width');
  const container = useRef<HTMLDivElement>(null);
  const canvasHost = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    let close = () => {};
    void loadPdf(base64).then(async handle => {
      close = handle.close;
      if (!active) { close(); return; }
      const pdf = await handle.task.promise;
      if (active) setDocument(pdf);
    }).catch(failure => { if (active) { setError(pdfError(failure)); setLoading(false); } });
    return () => { active = false; close(); };
  }, [base64]);
  useEffect(() => {
    const node = container.current;
    if (!node) return;
    const measure = () => setSize(previous => previous.width === node.clientWidth && previous.height === node.clientHeight
      ? previous : { width: node.clientWidth, height: node.clientHeight });
    measure();
    if (typeof ResizeObserver !== 'function') { window.addEventListener('resize', measure); return () => window.removeEventListener('resize', measure); }
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!document || !size.width || !size.height) return;
    let active = true;
    let renderTask: RenderTask | undefined;
    void (async () => {
      setLoading(true);
      setError('');
      const pdfPage = await document.getPage(page);
      if (!active) return;
      const natural = pdfPage.getViewport({ scale: 1 });
      const widthScale = Math.max(1, size.width - pagePadding) / natural.width;
      const heightScale = Math.max(1, size.height - pagePadding) / natural.height;
      const fitScale = fit === 'width' ? widthScale : Math.min(widthScale, heightScale);
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const scale = Math.min((zoom ?? fitScale) * ratio, Math.sqrt(16_000_000 / (natural.width * natural.height)), 4);
      const viewport = pdfPage.getViewport({ scale });
      const canvas = window.document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      canvas.style.width = viewport.width / ratio + 'px';
      canvas.style.height = viewport.height / ratio + 'px';
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', 'Página ' + page + ' del PDF');
      renderTask = pdfPage.render({ canvas, viewport });
      await renderTask.promise;
      if (!active) return;
      canvasHost.current?.replaceChildren(canvas);
      setDrawnScale(scale / ratio);
      setDrawnPage({ page, width: natural.width, height: natural.height });
      setLoading(false);
    })().catch(failure => { if (active) { setError(pdfError(failure)); setLoading(false); } });
    return () => { active = false; renderTask?.cancel(); };
  }, [document, page, size, zoom, fit]);

  useEffect(() => {
    if (!document || !showText) return;
    let active = true;
    void document.getPage(page).then(pdfPage => pdfPage.getTextContent()).then(text => {
      if (!active) return;
      const extracted = text.items.map(item => 'str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : '').join('').trim();
      setPageText(extracted.slice(0, 20_000) || 'Esta página no contiene texto seleccionable.');
    }).catch(() => { if (active) setPageText('No pude recuperar el texto de esta página.'); });
    return () => { active = false; };
  }, [document, page, showText]);

  const go = (direction: number) => {
    setLoading(true);
    setPage(value => value + direction);
    setPageText(null);
    editor.resetSelection();
    canvasHost.current?.replaceChildren();
    if (container.current) {
      container.current.scrollTop = 0;
      container.current.scrollLeft = 0;
    }
  };
  const adjust = (factor: number) => setZoom(value => Math.min(3, Math.max(.15, (value ?? drawnScale) * factor)));
  return <div className="artifact-pdf-view" onKeyDown={event => {
    if (!editor.active || !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 's') return;
    event.preventDefault();
    void editor.save();
  }}>
    <nav className="artifact-pdf-toolbar" aria-label="Controles del PDF">
      <div className="artifact-pdf-controls" role="group" aria-label="Páginas">
        <button type="button" aria-label="Página anterior" title="Página anterior" disabled={!document || page === 1} onClick={() => go(-1)}>‹</button>
        <span className="artifact-pdf-page">Página {page} de {document?.numPages ?? '…'}</span>
        <button type="button" aria-label="Página siguiente" title="Página siguiente" disabled={!document || page >= document.numPages} onClick={() => go(1)}>›</button>
      </div>
      <div className="artifact-pdf-controls" role="group" aria-label="Ajuste y zoom">
        <select aria-label="Ajuste del PDF" disabled={!document || showText} value={zoom === null ? fit : 'zoom'} onChange={event => {
          setFitPreference(event.target.value === 'page' ? 'page' : 'width');
          setZoom(null);
        }}>
          <option value="width">Al ancho</option><option value="page">Página entera</option>
          {zoom !== null && <option value="zoom" disabled>{Math.round(drawnScale * 100)} %</option>}
        </select>
        <button type="button" aria-label="Reducir zoom" disabled={!document || showText || drawnScale <= .15} onClick={() => adjust(1 / 1.2)}>−</button>
        <button type="button" aria-label="Aumentar zoom" disabled={!document || showText || (zoom ?? drawnScale) >= 3} onClick={() => adjust(1.2)}>+</button>
      </div>
      <button className="artifact-pdf-text-toggle" type="button" disabled={!document || editor.active} aria-controls={textId}
        title={showText ? 'Volver a la página del PDF' : 'Leer el texto de la página'}
        onClick={() => { setPageText(null); setTextRequested(value => !value); }}>{showText ? 'Página' : 'Texto'}</button>
    </nav>
    {editor.active && <PdfEditToolbar editor={editor} />}
    <div className="artifact-pdf-stage">
      <div className="artifact-pdf-workspace" ref={container} tabIndex={showText ? -1 : 0} aria-hidden={showText || undefined}
        role="region" aria-label="Página del PDF">
        {loading && <p role="status" className="artifact-pdf-status">Dibujando página…</p>}
        {error && <p role="alert" className="artifact-preview-note">{error}</p>}
        <div className="artifact-pdf-canvas">
          <div className="artifact-pdf-page-surface">
            <div ref={canvasHost} />
            {editor.active && editor.allowed && drawnPage?.page === page && <PdfPageMarks editor={editor} page={page} scale={drawnScale} />}
          </div>
        </div>
      </div>
      {editor.active && <PdfEditOverlay editor={editor} units={drawnPage?.page === page ? drawnPage : undefined} />}
      <section className="artifact-pdf-text" id={textId} hidden={!showText} tabIndex={0} aria-label="Texto de la página">
        <h3>Texto de la página {page}</h3>
        {pageText === null ? <p role="status">Recuperando texto…</p> : <p>{pageText}</p>}
      </section>
    </div>
  </div>;
}

function pdfError(error: unknown): string {
  return error instanceof Error && error.name === 'PasswordException' ? 'Este PDF está protegido con contraseña. Abre una copia desbloqueada.' : 'No pude dibujar este PDF. Comprueba que el archivo sea válido o guarda una copia para abrirlo fuera.';
}
