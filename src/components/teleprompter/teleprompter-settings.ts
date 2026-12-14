import { TELEPROMPTER_OPACITY } from '../../shared/teleprompter';

/** Preferencias de lectura del instructor (no contienen el guion). */
export interface TeleprompterSettings {
  /** Nivel 1–10; se traduce a píxeles por segundo según el tamaño de letra. */
  speed: number;
  fontSize: number;
  mirror: boolean;
  focusLine: boolean;
  countdown: boolean;
  /** Modo fantasma: los clics atraviesan el teleprompter salvo sobre la barra. */
  ghost: boolean;
  opacity: number;
}

export const SPEED_RANGE = { min: 1, max: 10 } as const;
export const FONT_RANGE = { min: 22, max: 96, step: 4 } as const;
const STORAGE_KEY = 'soflia:teleprompter:settings:v1';
/** Velocidad base a 48 px de letra; escala con el tamaño para mantener palabras por minuto. */
const PIXELS_PER_SECOND_PER_LEVEL = 9;
const REFERENCE_FONT_SIZE = 48;

export const DEFAULT_TELEPROMPTER_SETTINGS: TeleprompterSettings = {
  speed: 4, fontSize: 32, mirror: false, focusLine: true, countdown: true, ghost: false, opacity: 0.94,
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function normalizeSettings(value: Partial<TeleprompterSettings>): TeleprompterSettings {
  const merged = { ...DEFAULT_TELEPROMPTER_SETTINGS, ...value };
  return {
    speed: clamp(Math.round(Number(merged.speed) || DEFAULT_TELEPROMPTER_SETTINGS.speed), SPEED_RANGE.min, SPEED_RANGE.max),
    fontSize: clamp(Number(merged.fontSize) || DEFAULT_TELEPROMPTER_SETTINGS.fontSize, FONT_RANGE.min, FONT_RANGE.max),
    mirror: Boolean(merged.mirror),
    focusLine: Boolean(merged.focusLine),
    countdown: Boolean(merged.countdown),
    ghost: Boolean(merged.ghost),
    opacity: clamp(Number(merged.opacity) || DEFAULT_TELEPROMPTER_SETTINGS.opacity, TELEPROMPTER_OPACITY.min, TELEPROMPTER_OPACITY.max),
  };
}

export function loadSettings(): TeleprompterSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return normalizeSettings(raw ? JSON.parse(raw) as Partial<TeleprompterSettings> : {});
  } catch {
    return DEFAULT_TELEPROMPTER_SETTINGS;
  }
}

export function saveSettings(settings: TeleprompterSettings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Sin almacenamiento disponible las preferencias duran lo que dure la ventana.
  }
}

export function pixelsPerSecond(settings: Pick<TeleprompterSettings, 'speed' | 'fontSize'>): number {
  return settings.speed * PIXELS_PER_SECOND_PER_LEVEL * (settings.fontSize / REFERENCE_FONT_SIZE);
}
