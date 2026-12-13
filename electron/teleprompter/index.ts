import { ipcMain, type BrowserWindow, type IpcMainInvokeEvent } from 'electron';
import { z } from 'zod';
import { getAuthState, onAuthStateChange } from '../main/auth-state';
import { TELEPROMPTER_OPACITY, teleprompterScriptSchema } from '../../src/shared/teleprompter';
import { TeleprompterWindowService } from './service';

let owner: BrowserWindow | null = null;
let teleprompter: TeleprompterWindowService | null = null;
let dispose: (() => void) | null = null;
let registered = false;

/** Solo el documento principal de la ventana del estudio, con sesión iniciada. */
function fromOwner(event: IpcMainInvokeEvent): boolean {
  return !!owner && !owner.isDestroyed() && event.sender === owner.webContents
    && event.senderFrame === owner.webContents.mainFrame && getAuthState().authenticated;
}

/** Solo el documento principal de la ventana del teleprompter vigente. */
function fromViewer(event: IpcMainInvokeEvent): TeleprompterWindowService | null {
  const window = teleprompter?.window;
  return window && !window.isDestroyed() && event.sender === window.webContents
    && event.senderFrame === window.webContents.mainFrame && getAuthState().authenticated ? teleprompter : null;
}

const opacitySchema = z.number().min(TELEPROMPTER_OPACITY.min).max(TELEPROMPTER_OPACITY.max);

export function configureTeleprompter(window: BrowserWindow): void {
  if (owner === window) return;
  dispose?.();
  teleprompter?.close();
  owner = window;
  teleprompter = new TeleprompterWindowService(window, (open) => {
    if (!window.isDestroyed()) window.webContents.send('teleprompter:event', { open });
  });
  // Cerrar sesión, recargar el estudio o cerrarlo descarta el guion de inmediato.
  const close = () => teleprompter?.close();
  const navigation = (_event: unknown, _url: string, _inPlace: boolean, mainFrame: boolean) => { if (mainFrame) close(); };
  const auth = onAuthStateChange(close);
  window.on('closed', close);
  window.webContents.on('did-start-navigation', navigation);
  dispose = () => {
    auth();
    window.removeListener('closed', close);
    window.webContents.removeListener('did-start-navigation', navigation);
  };
  if (registered) return;
  registered = true;

  ipcMain.handle('teleprompter:open', (event, payload: unknown, ...extra: unknown[]) => {
    const script = teleprompterScriptSchema.safeParse(payload);
    if (!fromOwner(event) || extra.length) return { success: false, error: 'No tienes acceso al teleprompter.' };
    if (!script.success) return { success: false, error: 'El guion no tiene un formato válido.' };
    try {
      teleprompter!.open(script.data);
      return { success: true };
    } catch {
      return { success: false, error: 'No pudimos abrir el teleprompter. Vuelve a intentarlo.' };
    }
  });
  ipcMain.handle('teleprompter:update', (event, payload: unknown, ...extra: unknown[]) => {
    const script = teleprompterScriptSchema.safeParse(payload);
    return { success: fromOwner(event) && !extra.length && script.success && teleprompter!.update(script.data) };
  });
  ipcMain.handle('teleprompter:close', (event, ...extra: unknown[]) => {
    if (!fromOwner(event) || extra.length) return { success: false };
    teleprompter!.close();
    return { success: true };
  });
  ipcMain.handle('teleprompter:view-state', (event, ...extra: unknown[]) => {
    const current = fromViewer(event);
    return current && !extra.length ? current.viewState() : { script: null, shortcuts: [], captureProtected: true };
  });
  ipcMain.handle('teleprompter:set-click-through', (event, enabled: unknown, ...extra: unknown[]) => {
    const current = fromViewer(event);
    if (!current || extra.length || typeof enabled !== 'boolean') return { success: false };
    current.setClickThrough(enabled);
    return { success: true };
  });
  ipcMain.handle('teleprompter:set-opacity', (event, opacity: unknown, ...extra: unknown[]) => {
    const current = fromViewer(event), parsed = opacitySchema.safeParse(opacity);
    if (!current || extra.length || !parsed.success) return { success: false };
    current.setOpacity(parsed.data);
    return { success: true };
  });
  ipcMain.handle('teleprompter:dismiss', (event, ...extra: unknown[]) => {
    const current = fromViewer(event);
    if (!current || extra.length) return { success: false };
    current.close();
    return { success: true };
  });
}
