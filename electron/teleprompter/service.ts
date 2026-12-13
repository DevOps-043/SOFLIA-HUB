import { app, BrowserWindow, globalShortcut, screen, type Rectangle } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import {
  TELEPROMPTER_OPACITY, type TeleprompterCommand, type TeleprompterScript, type TeleprompterViewState,
} from '../../src/shared/teleprompter';

const DEFAULT_SIZE = { width: 620, height: 380 } as const;
const MIN_SIZE = { width: 360, height: 200 } as const;
const MARGIN = 24;
const STATE_VERSION = 1;
const BOUNDS_DEBOUNCE_MS = 200;

/**
 * Atajos activos solo mientras la ventana existe: permiten controlar la lectura sin quitar
 * el foco a la aplicación de videollamada o de presentación.
 */
export const TELEPROMPTER_SHORTCUTS: ReadonlyArray<{ command: TeleprompterCommand; accelerator: string }> = [
  { command: 'toggle', accelerator: 'CommandOrControl+Alt+Space' },
  { command: 'faster', accelerator: 'CommandOrControl+Alt+Up' },
  { command: 'slower', accelerator: 'CommandOrControl+Alt+Down' },
  { command: 'previous', accelerator: 'CommandOrControl+Alt+Left' },
  { command: 'next', accelerator: 'CommandOrControl+Alt+Right' },
  { command: 'restart', accelerator: 'CommandOrControl+Alt+R' },
  { command: 'toggle-ghost', accelerator: 'CommandOrControl+Alt+G' },
];

function statePath(): string {
  return path.join(app.getPath('userData'), 'teleprompter-window-state.json');
}

function isRectangle(value: unknown): value is Rectangle {
  if (!value || typeof value !== 'object') return false;
  const rect = value as Partial<Rectangle>;
  return [rect.x, rect.y, rect.width, rect.height].every(coordinate => Number.isFinite(coordinate));
}

/** Mantiene la ventana dentro de una pantalla existente (p. ej. tras desconectar un monitor). */
function clampToDisplay(bounds: Rectangle): Rectangle {
  const { workArea } = screen.getDisplayMatching(bounds);
  const width = Math.min(Math.max(bounds.width, MIN_SIZE.width), workArea.width);
  const height = Math.min(Math.max(bounds.height, MIN_SIZE.height), workArea.height);
  return {
    x: Math.round(Math.min(Math.max(bounds.x, workArea.x), workArea.x + workArea.width - width)),
    y: Math.round(Math.min(Math.max(bounds.y, workArea.y), workArea.y + workArea.height - height)),
    width: Math.round(width),
    height: Math.round(height),
  };
}

/** Por defecto, centrado arriba de la pantalla del estudio: cerca de la cámara. */
function defaultBounds(parent: BrowserWindow): Rectangle {
  const { workArea } = screen.getDisplayMatching(parent.getBounds());
  return {
    x: Math.round(workArea.x + (workArea.width - DEFAULT_SIZE.width) / 2),
    y: workArea.y + MARGIN,
    width: DEFAULT_SIZE.width,
    height: DEFAULT_SIZE.height,
  };
}

function readBounds(): Rectangle | null {
  try {
    if (!fs.existsSync(statePath())) return null;
    const stored = JSON.parse(fs.readFileSync(statePath(), 'utf8')) as { version?: number; bounds?: unknown };
    return stored.version === STATE_VERSION && isRectangle(stored.bounds) ? clampToDisplay(stored.bounds) : null;
  } catch (error) {
    console.warn('[Teleprompter] No se pudo restaurar la posición:', error instanceof Error ? error.message : 'desconocido');
    return null;
  }
}

function writeBounds(bounds: Rectangle): void {
  try {
    fs.writeFileSync(statePath(), JSON.stringify({ version: STATE_VERSION, bounds }), 'utf8');
  } catch (error) {
    console.warn('[Teleprompter] No se pudo guardar la posición:', error instanceof Error ? error.message : 'desconocido');
  }
}

/**
 * Ventana flotante del teleprompter. Solo guarda la posición; el guion se descarta al cerrar.
 */
export class TeleprompterWindowService {
  window: BrowserWindow | null = null;
  private script: TeleprompterScript | null = null;
  private shortcuts: Array<{ command: TeleprompterCommand; accelerator: string }> = [];
  private boundsTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly parent: BrowserWindow, private readonly changed: (open: boolean) => void) {}

  get isOpen(): boolean {
    return !!this.window && !this.window.isDestroyed();
  }

  viewState(): TeleprompterViewState {
    return { script: this.script, shortcuts: this.shortcuts, captureProtected: true };
  }

  open(script: TeleprompterScript): void {
    this.script = script;
    if (this.isOpen) {
      this.window!.webContents.send('teleprompter:script', script);
      this.window!.showInactive();
      return;
    }
    const runtimeDir = path.join(app.getAppPath(), 'dist-electron');
    const window = new BrowserWindow({
      ...(readBounds() ?? defaultBounds(this.parent)),
      minWidth: MIN_SIZE.width,
      minHeight: MIN_SIZE.height,
      title: 'Teleprompter',
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      hasShadow: true,
      resizable: true,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      show: false,
      webPreferences: {
        preload: path.join(runtimeDir, 'preload.js'),
        additionalArguments: ['--teleprompter'],
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        disableDialogs: true,
        // El desplazamiento debe seguir fluido aunque el foco esté en la videollamada.
        backgroundThrottling: false,
      },
    });
    this.window = window;
    // Nivel "screen-saver": por encima de presentaciones y apps a pantalla completa.
    window.setAlwaysOnTop(true, 'screen-saver');
    window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    // Windows 10 2004+: WDA_EXCLUDEFROMCAPTURE; macOS: NSWindowSharingNone. El guion no se
    // transmite al compartir pantalla ni queda en grabaciones locales.
    window.setContentProtection(true);
    window.setMenu(null);
    window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    const reject = (event: { preventDefault: () => void }) => { event.preventDefault(); this.close(); };
    window.webContents.on('will-navigate', reject);
    window.webContents.on('will-redirect', reject);
    window.webContents.once('render-process-gone', () => this.close());
    window.on('move', () => this.scheduleBoundsPersistence());
    window.on('resize', () => this.scheduleBoundsPersistence());
    window.once('ready-to-show', () => { if (this.window === window) window.show(); });
    window.once('closed', () => { if (this.window === window) this.close(); });
    this.registerShortcuts();

    const devUrl = process.env.VITE_DEV_SERVER_URL;
    void Promise.resolve(devUrl
      ? window.loadURL(`${devUrl.replace(/\/$/, '')}/?view=teleprompter`)
      : window.loadFile(path.join(runtimeDir, '../dist/index.html'), { query: { view: 'teleprompter' } }))
      .catch(() => this.close());
    this.changed(true);
  }

  update(script: TeleprompterScript): boolean {
    if (!this.isOpen) return false;
    this.script = script;
    this.window!.webContents.send('teleprompter:script', script);
    return true;
  }

  /** Modo fantasma: los clics atraviesan la ventana; el movimiento sigue llegando para reactivar la barra. */
  setClickThrough(enabled: boolean): void {
    if (!this.isOpen) return;
    this.window!.setIgnoreMouseEvents(enabled, { forward: true });
  }

  setOpacity(opacity: number): void {
    if (!this.isOpen) return;
    this.window!.setOpacity(Math.min(TELEPROMPTER_OPACITY.max, Math.max(TELEPROMPTER_OPACITY.min, opacity)));
  }

  close(): void {
    const window = this.window;
    const wasOpen = !!window;
    this.window = null;
    this.script = null;
    this.unregisterShortcuts();
    if (this.boundsTimer) {
      clearTimeout(this.boundsTimer);
      this.boundsTimer = null;
      if (window && !window.isDestroyed()) writeBounds(window.getBounds());
    }
    if (window && !window.isDestroyed()) window.destroy();
    if (wasOpen) this.changed(false);
  }

  private scheduleBoundsPersistence(): void {
    const window = this.window;
    if (!window) return;
    if (this.boundsTimer) clearTimeout(this.boundsTimer);
    this.boundsTimer = setTimeout(() => {
      this.boundsTimer = null;
      if (!window.isDestroyed()) writeBounds(window.getBounds());
    }, BOUNDS_DEBOUNCE_MS);
  }

  private registerShortcuts(): void {
    this.unregisterShortcuts();
    for (const shortcut of TELEPROMPTER_SHORTCUTS) {
      const registered = globalShortcut.register(shortcut.accelerator, () => {
        if (this.isOpen) this.window!.webContents.send('teleprompter:command', shortcut.command);
      });
      if (registered) this.shortcuts.push(shortcut);
      else console.warn(`[Teleprompter] Atajo ocupado por otra aplicación: ${shortcut.accelerator}`);
    }
  }

  private unregisterShortcuts(): void {
    for (const shortcut of this.shortcuts) globalShortcut.unregister(shortcut.accelerator);
    this.shortcuts = [];
  }
}
