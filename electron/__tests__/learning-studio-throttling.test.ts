import { ipcMain } from 'electron';
import { EventEmitter } from 'node:events';
import { beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => {
  const channel = { on: () => channel, subscribe: () => channel };
  return { studio: vi.fn(), client: {
    channel: () => channel,
    removeChannel: vi.fn(),
    // La identidad se lee del cliente SOFIA; se simula una sesión vigente.
    auth: { getSession: async () => ({ data: { session: { user: { id: 'instructor' }, access_token: 'token' } }, error: null }) },
  } };
});
vi.mock('../iris/clients', () => ({ getSofiaClient: () => mocks.client }));
vi.mock('../main/sofia-session', () => ({ getSofiaSessionUserId: () => 'instructor' }));
vi.mock('../learning-sso', () => ({ readLearningBaseUrl: () => 'https://learning.test' }));
vi.mock('../learning-studio-access', () => ({ requestLearningStudio: mocks.studio }));
import { registerLearningLiveHandlers } from '../learning-live-handlers';
type Handler = (event: unknown, input?: unknown) => Promise<unknown> | unknown;
const ipc = ipcMain as unknown as { _getHandler: (name: string) => Handler; _clearHandlers: () => void };
const reference = { organization_slug: 'acme', session_id: '00000000-0000-4000-8000-000000000031' };

function sender(previous: boolean) {
  const events = new EventEmitter();
  let throttling = previous;
  return Object.assign(events, {
    id: 41,
    isDestroyed: () => false,
    send: vi.fn(),
    getBackgroundThrottling: () => throttling,
    setBackgroundThrottling: vi.fn((value: boolean) => { throttling = value; }),
    current: () => throttling,
  });
}
beforeEach(() => {
  ipc._clearHandlers(); vi.clearAllMocks();
  mocks.studio.mockResolvedValue({ success: true, snapshot: { session_id: reference.session_id } });
  registerLearningLiveHandlers(vi.fn(), vi.fn());
});

it('mantiene activa la llamada con SofLIA en segundo plano y restaura el valor al cerrar el aula', async () => {
  const contents = sender(true);
  expect(await ipc._getHandler('learning-live:watch-studio')({ sender: contents }, reference)).toEqual({ success: true });
  expect(contents.current()).toBe(false);
  expect(await ipc._getHandler('learning-live:watch-studio')({ sender: contents }, reference)).toEqual({ success: true });
  expect(contents.setBackgroundThrottling).toHaveBeenCalledOnce();
  await ipc._getHandler('learning-live:unwatch-studio')({ sender: contents });
  expect(contents.current()).toBe(true);
});
it('no cambia el throttling cuando Learning no autoriza el aula', async () => {
  mocks.studio.mockResolvedValue({ success: false, code: 'access_denied', error: 'Sin acceso' });
  const contents = sender(true);
  expect(await ipc._getHandler('learning-live:watch-studio')({ sender: contents }, reference)).toMatchObject({ success: false });
  expect(contents.setBackgroundThrottling).not.toHaveBeenCalled();
});
