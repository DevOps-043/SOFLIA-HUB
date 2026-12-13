import type { TeleprompterApi, TeleprompterViewApi } from '../../src/shared/teleprompter';
import type { PreloadBridge, SafeIpc } from './types';

/** Estudio (ventana principal): abre, actualiza y cierra el teleprompter con el guion vigente. */
export function exposeTeleprompterApi(bridge: PreloadBridge, ipc: SafeIpc): void {
  const api: TeleprompterApi = {
    open: (script) => ipc.safeInvoke('teleprompter:open', script),
    update: (script) => ipc.safeInvoke('teleprompter:update', script),
    close: () => ipc.safeInvoke('teleprompter:close'),
    onState: (callback) => ipc.safeOn('teleprompter:event', callback),
  };
  bridge.exposeInMainWorld('teleprompter', api);
}

/** Ventana del teleprompter: lee el guion y ajusta su propia ventana; nada más. */
export function exposeTeleprompterViewApi(bridge: PreloadBridge, ipc: SafeIpc): void {
  const api: TeleprompterViewApi = {
    state: () => ipc.safeInvoke('teleprompter:view-state'),
    setClickThrough: (enabled) => ipc.safeInvoke('teleprompter:set-click-through', enabled),
    setOpacity: (opacity) => ipc.safeInvoke('teleprompter:set-opacity', opacity),
    dismiss: () => ipc.safeInvoke('teleprompter:dismiss'),
    onScript: (callback) => ipc.safeOn('teleprompter:script', callback),
    onCommand: (callback) => ipc.safeOn('teleprompter:command', callback),
  };
  bridge.exposeInMainWorld('teleprompterView', api);
}
