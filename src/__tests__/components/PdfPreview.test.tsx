import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { PdfPreview } from '../../components/artifacts/PdfPreview';
import { canAnnotatePdf, savePdfMarks, type PdfMark } from '../../components/artifacts/pdf-marks';
import { loadPdf } from '../../components/artifacts/pdf-runtime';

vi.mock('../../components/artifacts/pdf-runtime', () => ({ loadPdf: vi.fn() }));
vi.mock('../../components/artifacts/pdf-marks', async importOriginal => ({
  ...await importOriginal<typeof import('../../components/artifacts/pdf-marks')>(),
  canAnnotatePdf: vi.fn(),
  savePdfMarks: vi.fn(),
}));
afterEach(() => vi.restoreAllMocks());

it('ajusta la página al visor, navega y recupera el texto solo cuando se solicita', async () => {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(640);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(240);
  const getViewport = vi.fn(({ scale }: { scale: number }) => ({ width: 800 * scale, height: 600 * scale }));
  const getTextContent = vi.fn(async () => ({ items: [{ str: 'Texto de prueba', hasEOL: true }, { str: 'Segunda línea' }] }));
  const cancel = vi.fn();
  const renderPdf = vi.fn(() => ({ promise: Promise.resolve(), cancel }));
  const getPage = vi.fn(async () => ({ getViewport, getTextContent, render: renderPdf }));
  const close = vi.fn();
  vi.mocked(loadPdf).mockResolvedValue({ close, task: { promise: Promise.resolve({ getPage, numPages: 2 }) } } as unknown as Awaited<ReturnType<typeof loadPdf>>);
  const view = render(<PdfPreview base64="prueba" />);
  expect(await screen.findByRole('img', { name: 'Página 1 del PDF' })).toHaveStyle({ width: '616px' });
  expect(getTextContent).not.toHaveBeenCalled();

  fireEvent.change(screen.getByRole('combobox', { name: 'Ajuste del PDF' }), { target: { value: 'page' } });
  fireEvent.click(screen.getByRole('button', { name: 'Página siguiente' }));
  expect(await screen.findByRole('img', { name: 'Página 2 del PDF' })).toHaveStyle({ height: '216px' });
  expect(screen.getByRole('button', { name: 'Página siguiente' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Aumentar zoom' }));
  await waitFor(() => expect(parseFloat(screen.getByRole('img', { name: 'Página 2 del PDF' }).style.height)).toBeGreaterThan(216));

  const pageCanvas = screen.getByRole('img', { name: 'Página 2 del PDF' });
  const pageStage = screen.getByRole('region', { name: 'Página del PDF' }).parentElement;
  fireEvent.click(screen.getByRole('button', { name: 'Texto' }));
  expect(await screen.findByText('Texto de prueba Segunda línea')).toBeVisible();
  expect(screen.getByRole('region', { name: 'Texto de la página' }).parentElement).toBe(pageStage);
  expect(screen.queryByRole('img', { name: 'Página 2 del PDF' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Aumentar zoom' })).toBeDisabled();
  expect(getTextContent).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole('button', { name: 'Página' }));
  expect(screen.queryByRole('region', { name: 'Texto de la página' })).not.toBeInTheDocument();
  expect(screen.getByRole('img', { name: 'Página 2 del PDF' })).toBe(pageCanvas);
  view.unmount();
  expect(close).toHaveBeenCalledOnce();
  expect(cancel).toHaveBeenCalled();
});

it.each([
  { label: 'ancho estrecho', width: 360, compact: false },
  { label: 'superficie compacta', width: 600, compact: true },
])('ajusta una hoja vertical a la altura por defecto con $label', async ({ width, compact }) => {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(width);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(240);
  const getViewport = ({ scale }: { scale: number }) => ({ width: 600 * scale, height: 800 * scale });
  const getPage = async () => ({ getViewport, render: () => ({ promise: Promise.resolve(), cancel: vi.fn() }) });
  vi.mocked(loadPdf).mockResolvedValue({ close: vi.fn(), task: { promise: Promise.resolve({ getPage, numPages: 1 }) } } as unknown as Awaited<ReturnType<typeof loadPdf>>);
  render(<PdfPreview base64="vertical" compact={compact} />);
  const page = await screen.findByRole('img', { name: 'Página 1 del PDF' });
  expect(page).toHaveStyle({ height: '216px' });
  expect(screen.getByRole('combobox', { name: 'Ajuste del PDF' })).toHaveValue('page');
});

it('agrega texto y resaltado, permite corregir el borrador y conserva la vista compacta al cancelar la copia', async () => {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(360);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(240);
  const getViewport = ({ scale }: { scale: number }) => ({ width: 600 * scale, height: 800 * scale });
  const getPage = async () => ({ getViewport, render: () => ({ promise: Promise.resolve(), cancel: vi.fn() }) });
  const pdf = { getPage, numPages: 1 };
  vi.mocked(loadPdf).mockResolvedValue({ close: vi.fn(), task: { promise: Promise.resolve(pdf) } } as unknown as Awaited<ReturnType<typeof loadPdf>>);
  vi.mocked(canAnnotatePdf).mockResolvedValue(true);
  const bytes = new Uint8Array([37, 80, 68, 70]);
  vi.mocked(savePdfMarks).mockResolvedValue(bytes);
  const save = vi.fn(async (_marks: readonly PdfMark[], exportPdf: () => Promise<Uint8Array>) => {
    expect(await exportPdf()).toEqual(bytes);
    return null;
  });
  function Edition() {
    const [marks, update] = useState<readonly PdfMark[]>([]);
    return <PdfPreview base64="pdf" compact editing={{ active: true, marks, update, save }} />;
  }
  render(<Edition />);
  await screen.findByRole('img', { name: 'Página 1 del PDF' });
  await waitFor(() => expect(screen.getByRole('button', { name: 'Añadir texto' })).toBeEnabled());
  expect(screen.getByRole('combobox', { name: 'Ajuste del PDF' })).toHaveValue('page');
  fireEvent.click(screen.getByRole('button', { name: 'Añadir texto' }));
  fireEvent.click(screen.getByRole('button', { name: 'Colocar texto en la página' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Texto de la anotación' }), { target: { value: 'Revisión aprobada' } });
  fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }));
  fireEvent.click(screen.getByRole('button', { name: 'Editar anotación Revisión aprobada' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Texto de la anotación' }), { target: { value: 'Corrección revisada' } });
  fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }));
  fireEvent.click(screen.getByRole('button', { name: 'Resaltar' }));
  fireEvent.click(screen.getByRole('button', { name: 'Marcar un área de la página' }));
  fireEvent.click(screen.getByRole('button', { name: 'Guardar como copia' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Guardar como copia' })).toBeEnabled());
  expect(savePdfMarks).toHaveBeenCalledWith(pdf, [
    expect.objectContaining({ kind: 'text', text: 'Corrección revisada', page: 1 }),
    expect.objectContaining({ kind: 'highlight', page: 1 }),
  ]);
  expect(screen.getByRole('button', { name: 'Editar anotación Corrección revisada' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Seleccionar resaltado' }));
  fireEvent.click(screen.getByRole('button', { name: 'Quitar resaltado' }));
  expect(screen.queryByRole('button', { name: 'Seleccionar resaltado' })).not.toBeInTheDocument();
});

it('explica un PDF protegido sin dejar la carga indefinidamente', async () => {
  const error = new Error('Contraseña'); error.name = 'PasswordException';
  vi.mocked(loadPdf).mockResolvedValue({ task: { promise: Promise.reject(error) }, close: vi.fn() } as never);
  render(<PdfPreview base64="PDF" />);
  expect(await screen.findByRole('alert')).toHaveTextContent('protegido con contraseña');
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});

it('destruye una inicialización tardía después de cerrar el visor', async () => {
  let finish!: (handle: Awaited<ReturnType<typeof loadPdf>>) => void;
  const close = vi.fn(); vi.mocked(loadPdf).mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  const view = render(<PdfPreview base64="PDF" />); view.unmount();
  await act(async () => finish({ task: { promise: Promise.resolve({}) }, close } as never)); expect(close).toHaveBeenCalledOnce();
});
