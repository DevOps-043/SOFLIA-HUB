import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BrowserWindow, type IpcMainInvokeEvent } from 'electron';
import { BrowserWindow as MockWindow } from '../../test/mocks/electron/windowing';
import { ipcMain } from '../../test/mocks/electron/app-ipc';
import { globalShortcut } from '../../test/mocks/electron/system-ui';
import { configureTeleprompter } from '../teleprompter';
import { TELEPROMPTER_SHORTCUTS } from '../teleprompter/service';
import { resetAuthStateForTests, setAuthState } from '../main/auth-state';
import { ALLOWED_IPC_CHANNELS } from '../preload/channels';
import type { TeleprompterScript } from '../../src/shared/teleprompter';

const script: TeleprompterScript = {
  session_id: '11111111-1111-4111-8111-111111111111', title: 'Sesión QA', revision: 'r1', source: 'preparation',
  sections: [{ id: 'block:1', kind: 'block', title: 'Apertura', text: 'Bienvenidos a la sesión.', minutes: 10 }],
};
type AnyWindow = BrowserWindow | MockWindow;
const eventFor = (window: AnyWindow, frame: unknown = window.webContents.mainFrame) =>
  ({ sender: window.webContents, senderFrame: frame }) as unknown as IpcMainInvokeEvent;
const invoke = (channel: string, event: IpcMainInvokeEvent, ...args: unknown[]) => ipcMain._getHandler(channel)!(event, ...args);

let owner: BrowserWindow;
beforeEach(() => {
  setAuthState({ authenticated: true, userId: 'instructor' });
  owner = new BrowserWindow();
  configureTeleprompter(owner);
});
afterEach(() => { owner.emit('closed'); resetAuthStateForTests(); });

async function openTeleprompter() {
  const result: unknown = await invoke('teleprompter:open', eventFor(owner), script);
  const viewer = MockWindow.instances[MockWindow.instances.length - 1];
  return { result, viewer };
}

describe('teleprompter flotante del instructor', () => {
  it('abre una ventana siempre encima, visible sobre pantalla completa y excluida de la captura', async () => {
    const { result, viewer } = await openTeleprompter();
    expect(result).toEqual({ success: true });
    expect(viewer.setAlwaysOnTop).toHaveBeenCalledWith(true, 'screen-saver');
    expect(viewer.setVisibleOnAllWorkspaces).toHaveBeenCalledWith(true, { visibleOnFullScreen: true });
    expect(viewer.setContentProtection).toHaveBeenCalledWith(true);
    expect(viewer.options.webPreferences).toMatchObject({ additionalArguments: ['--teleprompter'], sandbox: true, contextIsolation: true, nodeIntegration: false });
    expect(owner.webContents.send).toHaveBeenCalledWith('teleprompter:event', { open: true });
    for (const { accelerator } of TELEPROMPTER_SHORTCUTS) expect(globalShortcut.register).toHaveBeenCalledWith(accelerator, expect.any(Function));
  });

  it('entrega el guion solo a la ventana del teleprompter vigente', async () => {
    const { viewer } = await openTeleprompter();
    expect(await invoke('teleprompter:view-state', eventFor(viewer))).toMatchObject({ script, captureProtected: true });
    expect(await invoke('teleprompter:view-state', eventFor(owner))).toMatchObject({ script: null });
    const stranger = new BrowserWindow();
    expect(await invoke('teleprompter:view-state', eventFor(stranger))).toMatchObject({ script: null });
  });

  it('rechaza aperturas de otras ventanas, subframes, sin sesión o con un guion inválido', async () => {
    const stranger = new BrowserWindow();
    expect(await invoke('teleprompter:open', eventFor(stranger), script)).toMatchObject({ success: false });
    expect(await invoke('teleprompter:open', eventFor(owner, { url: 'about:blank', detached: false }), script)).toMatchObject({ success: false });
    expect(await invoke('teleprompter:open', eventFor(owner), { ...script, sections: [] })).toMatchObject({ success: false });
    expect(await invoke('teleprompter:open', eventFor(owner), script, 'extra')).toMatchObject({ success: false });
    setAuthState({ authenticated: false, userId: null });
    expect(await invoke('teleprompter:open', eventFor(owner), script)).toMatchObject({ success: false });
  });

  it('actualiza el guion abierto y reenvía las órdenes de los atajos globales', async () => {
    const { viewer } = await openTeleprompter();
    const next = { ...script, revision: 'r2' };
    expect(await invoke('teleprompter:update', eventFor(owner), next)).toEqual({ success: true });
    expect(viewer.webContents.send).toHaveBeenCalledWith('teleprompter:script', next);
    const registrations = globalShortcut.register.mock.calls as unknown as Array<[string, () => void]>;
    const toggle = [...registrations].reverse().find(([accelerator]) => accelerator === 'CommandOrControl+Alt+Space')![1];
    toggle();
    expect(viewer.webContents.send).toHaveBeenCalledWith('teleprompter:command', 'toggle');
  });

  it('valida el modo fantasma y la opacidad desde la propia ventana', async () => {
    const { viewer } = await openTeleprompter();
    expect(await invoke('teleprompter:set-click-through', eventFor(viewer), true)).toEqual({ success: true });
    expect(viewer.setIgnoreMouseEvents).toHaveBeenCalledWith(true, { forward: true });
    expect(await invoke('teleprompter:set-click-through', eventFor(owner), true)).toEqual({ success: false });
    expect(await invoke('teleprompter:set-opacity', eventFor(viewer), 0.6)).toEqual({ success: true });
    expect(viewer.setOpacity).toHaveBeenCalledWith(0.6);
    expect(await invoke('teleprompter:set-opacity', eventFor(viewer), 0.05)).toEqual({ success: false });
  });

  it('descarta el guion y libera los atajos al cerrar sesión', async () => {
    const { viewer } = await openTeleprompter();
    globalShortcut.unregister.mockClear();
    setAuthState({ authenticated: false, userId: null });
    expect(viewer.destroy).toHaveBeenCalled();
    expect(globalShortcut.unregister).toHaveBeenCalledTimes(TELEPROMPTER_SHORTCUTS.length);
    expect(owner.webContents.send).toHaveBeenCalledWith('teleprompter:event', { open: false });
    expect(await invoke('teleprompter:view-state', eventFor(viewer))).toMatchObject({ script: null });
  });

  it('declara todos sus canales en la lista permitida del preload', () => {
    for (const channel of ['teleprompter:open', 'teleprompter:update', 'teleprompter:close', 'teleprompter:event', 'teleprompter:view-state',
      'teleprompter:set-click-through', 'teleprompter:set-opacity', 'teleprompter:dismiss', 'teleprompter:script', 'teleprompter:command']) {
      expect(ALLOWED_IPC_CHANNELS).toContain(channel);
    }
  });
});
