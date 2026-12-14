import { BrowserWindow, ipcMain } from 'electron';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ notes: vi.fn(), fromWebContents: vi.fn() }));
vi.mock('../iris/clients', () => ({ getSofiaClient: () => null }));
vi.mock('../main/sofia-session', () => ({ getSofiaSessionUserId: () => 'alumno' }));
vi.mock('../learning-sso', () => ({ readLearningBaseUrl: () => 'https://learning.test' }));
vi.mock('../learning-live-access', () => ({ openLearningLiveSession: vi.fn() }));
vi.mock('../learning-workspace-access', () => ({ requestLearningWorkspace: vi.fn() }));
vi.mock('../learning-live-notes', () => ({ requestLearningLiveNotes: mocks.notes }));
import { registerLearningLiveHandlers } from '../learning-live-handlers';

type Handler = (event: unknown, input?: unknown) => Promise<unknown>;
const ipc = ipcMain as unknown as { _getHandler: (name: string) => Handler; _clearHandlers: () => void };
Object.assign(BrowserWindow, { fromWebContents: mocks.fromWebContents });
const ref = { organization_slug: 'acme', session_id: '00000000-0000-4000-8000-000000000031' };
const rect = { x: 0, y: 0, width: 320, height: 180 };
let allowed = true;
const authorize = vi.fn(() => allowed);

function sender() {
  const image = { isEmpty: () => false, getSize: () => ({ width: 320, height: 180 }), resize: vi.fn(), toJPEG: vi.fn(() => Buffer.from('jpeg')) };
  return { isDestroyed: () => false, getZoomFactor: () => 1, capturePage: vi.fn(async () => image) };
}

beforeEach(() => {
  vi.clearAllMocks(); ipc._clearHandlers(); allowed = true;
  mocks.fromWebContents.mockReturnValue({ isDestroyed: () => false, getContentBounds: () => ({ x: 40, y: 40, width: 1280, height: 800 }) });
  registerLearningLiveHandlers(vi.fn(), vi.fn(), authorize);
});

describe('handler de notas Learning', () => {
  it('exige el documento principal de Hub y un payload estricto antes del servicio', async () => {
    const handler = ipc._getHandler('learning-live:notes');
    allowed = false;
    expect(await handler({}, { ...ref, operation: { type: 'context' } })).toMatchObject({ success: false, code: 'access_denied' });
    allowed = true;
    expect(await handler({}, { ...ref, operation: { type: 'context' }, user_id: 'otro' })).toMatchObject({ success: false, code: 'access_denied' });
    expect(await handler({}, { ...ref, operation: { type: 'borrar-todo' } })).toMatchObject({ success: false, code: 'access_denied' });
    expect(mocks.notes).not.toHaveBeenCalled();
    mocks.notes.mockResolvedValueOnce({ success: true, notes: [] });
    expect(await handler({}, { ...ref, operation: { type: 'list' } })).toEqual({ success: true, notes: [] });
    expect(mocks.notes).toHaveBeenCalledWith({ ...ref, operation: { type: 'list' } }, expect.objectContaining({ baseUrl: 'https://learning.test' }));
  });

  it('comparte el límite de operaciones simultáneas del aula', async () => {
    const handler = ipc._getHandler('learning-live:notes');
    let finish!: () => void;
    mocks.notes.mockImplementation(() => new Promise<void>((resolve) => { finish = resolve; }));
    const pending = Array.from({ length: 4 }, () => handler({}, { ...ref, operation: { type: 'context' } }));
    expect(await handler({}, { ...ref, operation: { type: 'context' } })).toMatchObject({ success: false, code: 'unavailable' });
    finish(); await pending[3];
    mocks.notes.mockResolvedValueOnce({ success: true });
    expect(await handler({}, { ...ref, operation: { type: 'context' } })).toEqual({ success: true });
  });

  it('atiende una sola petición a SofLIA a la vez sin bloquear el autoguardado', async () => {
    const handler = ipc._getHandler('learning-live:notes');
    const assist = { ...ref, operation: { type: 'assist', note_id: '00000000-0000-4000-8000-000000000051', action: 'summarize' } };
    let finish!: (value: unknown) => void;
    mocks.notes.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    const first = handler({}, assist);
    expect(await handler({}, assist)).toMatchObject({ success: false, code: 'rate_limited' });
    mocks.notes.mockResolvedValueOnce({ success: true, note: null });
    expect(await handler({}, { ...ref, operation: { type: 'update', note_id: '00000000-0000-4000-8000-000000000051', title: 'Idea' } })).toMatchObject({ success: true });
    finish({ success: true, assistant: { text: 'ok' } });
    expect(await first).toEqual({ success: true, assistant: { text: 'ok' } });
    mocks.notes.mockResolvedValueOnce({ success: true, assistant: { text: 'otra' } });
    expect(await handler({}, assist)).toEqual({ success: true, assistant: { text: 'otra' } });
  });
});

describe('handler de captura del escenario', () => {
  it('rechaza otras ventanas o subframes sin capturar', async () => {
    const contents = sender();
    allowed = false;
    expect(await ipc._getHandler('learning-live:capture-stage')({ sender: contents }, rect)).toEqual({ success: false, error: 'Solicitud no autorizada.' });
    expect(contents.capturePage).not.toHaveBeenCalled();
    expect(mocks.fromWebContents).not.toHaveBeenCalled();
  });

  it('captura solo la ventana emisora dentro de su área de contenido', async () => {
    const contents = sender();
    const event = { sender: contents };
    const result = await ipc._getHandler('learning-live:capture-stage')(event, rect);
    expect(authorize).toHaveBeenCalledWith(event);
    expect(mocks.fromWebContents).toHaveBeenCalledWith(contents);
    expect(contents.capturePage).toHaveBeenCalledWith({ x: 0, y: 0, width: 320, height: 180 });
    expect(result).toEqual({ success: true, dataUrl: `data:image/jpeg;base64,${Buffer.from('jpeg').toString('base64')}`, width: 320, height: 180 });
    expect(await ipc._getHandler('learning-live:capture-stage')(event, rect)).toMatchObject({ success: false, error: 'Espera un momento antes de volver a capturar la transmisión.' });
  });

  it('falla cerrado sin autorizador registrado', async () => {
    ipc._clearHandlers();
    registerLearningLiveHandlers(vi.fn(), vi.fn());
    const contents = sender();
    expect(await ipc._getHandler('learning-live:capture-stage')({ sender: contents }, rect)).toMatchObject({ success: false });
    expect(await ipc._getHandler('learning-live:notes')({ sender: contents }, { ...ref, operation: { type: 'context' } })).toMatchObject({ success: false });
    expect(contents.capturePage).not.toHaveBeenCalled();
    expect(mocks.notes).not.toHaveBeenCalled();
  });
});
