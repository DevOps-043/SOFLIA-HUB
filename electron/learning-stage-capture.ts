import type { Rectangle } from 'electron';
import {
  STAGE_CAPTURE_MAX_BYTES, STAGE_CAPTURE_MAX_WIDTH, STAGE_CAPTURE_MIN_INTERVAL_MS,
  stageCaptureRectSchema, type StageCaptureResult,
} from '../src/shared/learning-stage-capture';

/** Subconjunto de NativeImage que usa la captura; permite pruebas sin GPU. */
export interface StageCaptureImage {
  isEmpty(): boolean;
  getSize(): { width: number; height: number };
  resize(options: { width: number; quality: 'good' }): StageCaptureImage;
  toJPEG(quality: number): Buffer;
}

/** El webContents emisor: solo se captura la propia ventana que lo solicita. */
export interface StageCaptureSource {
  isDestroyed(): boolean;
  getZoomFactor(): number;
  capturePage(rect: Rectangle): Promise<StageCaptureImage>;
}

export interface StageCaptureDependencies {
  now?: () => number;
}

const throttled = 'Espera un momento antes de volver a capturar la transmisión.';
const failed = 'No se pudo capturar la transmisión.';

/**
 * Captura un rectángulo del escenario de clase (contiene un iframe de otro origen
 * que el renderer no puede leer). Una captura a la vez y separación mínima entre
 * capturas para que el canal no sirva como grabador continuo de la ventana.
 */
export function createLearningStageCapture(deps: StageCaptureDependencies = {}) {
  const now = deps.now ?? Date.now;
  let inFlight = false;
  let lastStartedAt = Number.NEGATIVE_INFINITY;
  return async (source: StageCaptureSource, viewport: { width: number; height: number } | null, input: unknown): Promise<StageCaptureResult> => {
    const parsed = stageCaptureRectSchema.safeParse(input);
    if (!parsed.success) return { success: false, error: 'El área de la transmisión no es válida.' };
    if (inFlight || now() - lastStartedAt < STAGE_CAPTURE_MIN_INTERVAL_MS) return { success: false, error: throttled };
    if (source.isDestroyed() || !viewport) return { success: false, error: 'La ventana de Hub no está disponible para capturar.' };
    const zoom = source.getZoomFactor();
    if (!Number.isFinite(zoom) || zoom <= 0) return { success: false, error: failed };
    // CSS × zoom = DIP de la página; se recorta a la zona de contenido de la ventana.
    const maxWidth = Math.max(0, Math.floor(viewport.width));
    const maxHeight = Math.max(0, Math.floor(viewport.height));
    const x = Math.min(Math.round(parsed.data.x * zoom), maxWidth);
    const y = Math.min(Math.round(parsed.data.y * zoom), maxHeight);
    const width = Math.min(Math.round(parsed.data.width * zoom), maxWidth - x);
    const height = Math.min(Math.round(parsed.data.height * zoom), maxHeight - y);
    if (width < 1 || height < 1) return { success: false, error: 'La transmisión no está visible en la ventana.' };
    inFlight = true;
    lastStartedAt = now();
    try {
      const image = await source.capturePage({ x, y, width, height });
      if (image.isEmpty()) return { success: false, error: failed };
      const scaled = image.getSize().width > STAGE_CAPTURE_MAX_WIDTH ? image.resize({ width: STAGE_CAPTURE_MAX_WIDTH, quality: 'good' }) : image;
      const size = scaled.getSize();
      const jpeg = scaled.toJPEG(72);
      if (!jpeg.byteLength || size.width < 1 || size.height < 1) return { success: false, error: failed };
      const dataUrl = `data:image/jpeg;base64,${jpeg.toString('base64')}`;
      if (dataUrl.length > STAGE_CAPTURE_MAX_BYTES) return { success: false, error: 'La captura de la transmisión excede el tamaño permitido.' };
      return { success: true, dataUrl, width: size.width, height: size.height };
    } catch {
      return { success: false, error: failed };
    } finally {
      inFlight = false;
    }
  };
}
