import { z } from 'zod';

/** Rectángulo en píxeles CSS relativo al viewport de la ventana principal de Hub. */
export const stageCaptureRectSchema = z.object({
  x: z.number().finite().min(0).max(100000),
  y: z.number().finite().min(0).max(100000),
  width: z.number().finite().min(16).max(8000),
  height: z.number().finite().min(16).max(8000),
}).strict();
export type StageCaptureRect = z.infer<typeof stageCaptureRectSchema>;

export type StageCaptureResult =
  | { success: true; dataUrl: string; width: number; height: number }
  | { success: false; error: string };

/** Límite del data URL que cruza IPC. */
export const STAGE_CAPTURE_MAX_BYTES = 1.5 * 1024 * 1024;
export const STAGE_CAPTURE_MAX_WIDTH = 1024;
export const STAGE_CAPTURE_MIN_INTERVAL_MS = 1500;
