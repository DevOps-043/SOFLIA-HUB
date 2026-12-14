import { parseLearningLiveSession, type HubStudioResult, type LearningLiveSessionReference, type LearningLiveOpenResult } from '../shared/learning-live-session';
import { workspaceResponseSchema, type WorkspaceOperation } from '../shared/learning-workspace.contract';
import type { LearningWorkspaceResult } from '../shared/learning-workspace';
import { liveCatalogResponseSchema, type LiveCatalogRequest, type LiveCatalogResult } from '../shared/learning-live-catalog';
import type { studioOperationSchema } from '../shared/live-studio.contract';
import { liveNotesResponseSchema, type LiveNotesOperation } from '../shared/live-notes.contract';
import type { LiveNotesResult } from '../shared/live-notes';
import { stageCaptureRectSchema, STAGE_CAPTURE_MAX_BYTES, type StageCaptureRect, type StageCaptureResult } from '../shared/learning-stage-capture';
import type { z } from 'zod';

interface LearningLiveApi {
  sdkFrameUrl?: 'soflia-zoom://meeting/index.html';
  studio?: (reference: LearningLiveSessionReference, operation: z.infer<typeof studioOperationSchema>) => Promise<HubStudioResult>;
  watchStudio?: (reference: LearningLiveSessionReference) => Promise<{ success: boolean; error?: string }>;
  unwatchStudio?: () => Promise<unknown>;
  onStudioEvent?: (callback: (notice: unknown) => void) => () => void;
  catalog?: (request: LiveCatalogRequest) => Promise<LiveCatalogResult>;
  workspace: (reference: LearningLiveSessionReference, operation: WorkspaceOperation) => Promise<LearningWorkspaceResult>;
  notes?: (reference: LearningLiveSessionReference, operation: LiveNotesOperation) => Promise<LiveNotesResult>;
  captureStage?: (rect: StageCaptureRect) => Promise<StageCaptureResult>;
  open: (reference: LearningLiveSessionReference) => Promise<LearningLiveOpenResult>;
  getPending: () => Promise<LearningLiveSessionReference | null>;
  dismissPending?: (reference: LearningLiveSessionReference) => Promise<{ success: boolean; error?: string }>;
  onRequested: (callback: (reference: LearningLiveSessionReference) => void) => () => void;
}

declare global { interface Window { learningLive?: LearningLiveApi } }

const NOTES_FAILURE_CODES = ['not_ready', 'access_denied', 'unavailable', 'rate_limited'] as const;

export const learningLiveService = {
  async dismissPending(reference: LearningLiveSessionReference): Promise<void> {
    const parsed = parseLearningLiveSession(reference);
    if (!parsed || !window.learningLive?.dismissPending) throw new Error('Actualiza Soflia Hub para descartar la solicitud pendiente.');
    const result = await window.learningLive.dismissPending(parsed);
    if (!result.success) throw new Error('No se pudo descartar la solicitud pendiente.');
  },
  async catalog(request: LiveCatalogRequest): Promise<LiveCatalogResult> {
    if (!window.learningLive?.catalog) return { success: false, code: 'unavailable', error: 'Actualiza Soflia Hub para consultar tus sesiones.' };
    const result = await window.learningLive.catalog(request);
    if (!result.success) return result;
    const parsed = liveCatalogResponseSchema.safeParse(result.catalog);
    return parsed.success ? { success: true, catalog: parsed.data } : { success: false, code: 'unavailable', error: 'Learning devolvió una agenda incompatible.' };
  },
  async workspace(reference: LearningLiveSessionReference, operation: WorkspaceOperation): Promise<LearningWorkspaceResult> {
    if (!window.learningLive?.workspace) return { success: false, code: 'unavailable', error: 'Actualiza Soflia Hub para abrir el aula colaborativa.' };
    const result = await window.learningLive.workspace(reference, operation);
    if (!result.success) return result;
    const response = { ...(result.snapshot ? { snapshot: result.snapshot } : {}), ...(result.private_answer ? { private_answer: result.private_answer } : {}), ...(result.pulse_suggestion ? { pulse_suggestion: result.pulse_suggestion } : {}) };
    const parsed = workspaceResponseSchema.safeParse(response);
    return parsed.success ? { success: true, ...parsed.data } : { success: false, code: 'unavailable', error: 'El aula devolvió datos incompatibles.' };
  },
  /** Notas Academy de la sesión (contrato v2: lista filtrable, detalle, edición y SofLIA);
   * la respuesta de main se vuelve a validar con el contrato de Learning. */
  async notes(reference: LearningLiveSessionReference, operation: LiveNotesOperation): Promise<LiveNotesResult> {
    if (!window.learningLive?.notes) return { success: false, code: 'unavailable', error: 'Actualiza Hub para usar notas.' };
    const failed = 'No se pudieron sincronizar tus notas con Learning.';
    let result: Record<string, unknown> | null;
    try {
      result = await window.learningLive.notes({ organization_slug: reference.organization_slug, session_id: reference.session_id }, operation) as unknown as Record<string, unknown> | null;
    } catch { return { success: false, code: 'unavailable', error: failed }; }
    if (!result || typeof result !== 'object') return { success: false, code: 'unavailable', error: failed };
    if (result.success !== true) {
      const code = NOTES_FAILURE_CODES.find((item) => item === result?.code) ?? 'unavailable';
      return { success: false, code, error: typeof result.error === 'string' && result.error ? result.error : failed };
    }
    const response: Record<string, unknown> = { ...result };
    delete response.success;
    const parsed = liveNotesResponseSchema.safeParse(response);
    const note = parsed.success ? parsed.data.note : undefined;
    // La nota devuelta debe ser la solicitada (o de la lección elegida al crearla).
    const mismatch = !!note && ((operation.type === 'create' && note.lesson_id !== operation.lesson_id)
      || ((operation.type === 'get' || operation.type === 'update') && note.id !== operation.note_id));
    return parsed.success && !mismatch ? { success: true, ...parsed.data } : { success: false, code: 'unavailable', error: 'Learning devolvió notas incompatibles.' };
  },
  subscribe(callback: (reference: LearningLiveSessionReference) => void): () => void {
    return window.learningLive?.onRequested((input) => {
      const reference = parseLearningLiveSession(input);
      if (reference) callback(reference);
    }) || (() => {});
  },
  async getPending(): Promise<LearningLiveSessionReference | null> {
    return parseLearningLiveSession(await window.learningLive?.getPending());
  },
  async open(reference: LearningLiveSessionReference): Promise<LearningLiveOpenResult> {
    if (!window.learningLive) return { success: false, error: 'Abre esta sesión en Soflia Hub de escritorio.' };
    return window.learningLive.open(reference);
  },
};

const STAGE_DATA_URL = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;

/** Captura del escenario de clase hecha por main sobre la propia ventana (el iframe de otro origen no es legible aquí). */
export async function captureLearningStage(rect: StageCaptureRect): Promise<StageCaptureResult> {
  if (!window.learningLive?.captureStage) return { success: false, error: 'Actualiza Hub para consultar la transmisión.' };
  const input = stageCaptureRectSchema.safeParse(rect);
  if (!input.success) return { success: false, error: 'El área de la transmisión no es válida.' };
  let result: Record<string, unknown> | null;
  try { result = await window.learningLive.captureStage(input.data) as unknown as Record<string, unknown> | null; }
  catch { return { success: false, error: 'No se pudo capturar la transmisión.' }; }
  if (!result || typeof result !== 'object' || result.success !== true)
    return { success: false, error: typeof result?.error === 'string' && result.error ? result.error : 'No se pudo capturar la transmisión.' };
  const { dataUrl, width, height } = result;
  const valid = typeof dataUrl === 'string' && dataUrl.length <= STAGE_CAPTURE_MAX_BYTES && STAGE_DATA_URL.test(dataUrl)
    && typeof width === 'number' && typeof height === 'number' && Number.isInteger(width) && Number.isInteger(height) && width > 0 && height > 0;
  return valid ? { success: true, dataUrl, width, height } : { success: false, error: 'La captura de la transmisión no es válida.' };
}
