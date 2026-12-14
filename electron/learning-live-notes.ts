import { liveNotesRequestSchema, liveNotesResponseSchema } from '../src/shared/live-notes.contract';
import type { LiveNotesResult } from '../src/shared/live-notes';
import { learningLiveEndpoint, readLearningResponse } from './learning-live-http';

export interface LearningLiveNotesDependencies {
  baseUrl: string;
  getIdentity: () => Promise<{ userId: string; accessToken: string } | null>;
  fetcher?: typeof fetch;
}

const MAX_REQUEST_BYTES = 128 * 1024;
const MAX_RESPONSE_BYTES = 1024 * 1024;
// SofLIA redacta sobre la nota completa: su operación tiene más plazo que leer o guardar.
const ASSIST_TIMEOUT_MS = 45_000;
const REQUEST_TIMEOUT_MS = 15_000;
const integrationUnavailable = 'La integración de notas aún no está habilitada en Learning.';

/** Traduce el estado HTTP de Learning a un error estable; nunca expone el detalle remoto. */
async function rejection(response: Response): Promise<Extract<LiveNotesResult, { success: false }>> {
  const status = response.status;
  if (status === 401) {
    const detail = await readLearningResponse(response, 4096).catch(() => null) as { error?: unknown } | null;
    // El filtro de cookies web rechaza con UNAUTHENTICATED una ruta aún no habilitada para bearer.
    if (detail?.error === 'UNAUTHENTICATED') return { success: false, code: 'unavailable', error: integrationUnavailable };
    return { success: false, code: 'not_ready', error: 'Learning no pudo validar tu sesión. Vuelve a iniciar sesión en Hub.' };
  }
  if (status === 404 || status === 405) return { success: false, code: 'unavailable', error: integrationUnavailable };
  if (status === 429) return { success: false, code: 'rate_limited', error: 'Espera un momento antes de guardar otra nota.' };
  if (status >= 500) return { success: false, code: 'unavailable', error: 'Learning no pudo procesar tus notas. Reintenta.' };
  if (status === 400 || status === 422) return { success: false, code: 'access_denied', error: 'Revisa la lección y el contenido de la nota.' };
  return { success: false, code: 'access_denied', error: 'Learning no autorizó guardar notas en esta sesión.' };
}

/** Notas Academy de la sesión: Learning deriva el curso y el actor del bearer; Hub solo elige la lección. */
export async function requestLearningLiveNotes(input: unknown, deps: LearningLiveNotesDependencies): Promise<LiveNotesResult> {
  const parsed = liveNotesRequestSchema.safeParse(input);
  const endpoint = learningLiveEndpoint(deps.baseUrl, 'notes');
  if (!parsed.success || !endpoint) return { success: false, code: 'access_denied', error: 'La solicitud de notas o el origen Learning no son válidos.' };
  const body = JSON.stringify(parsed.data);
  if (Buffer.byteLength(body) > MAX_REQUEST_BYTES) return { success: false, code: 'access_denied', error: 'La nota supera el límite permitido.' };
  try {
    const identity = await deps.getIdentity();
    if (!identity) return { success: false, code: 'not_ready', error: 'Inicia sesión para usar tus notas.' };
    const response = await (deps.fetcher || fetch)(endpoint, {
      method: 'POST', redirect: 'error', cache: 'no-store',
      signal: AbortSignal.timeout(parsed.data.operation.type === 'assist' ? ASSIST_TIMEOUT_MS : REQUEST_TIMEOUT_MS),
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${identity.accessToken}` }, body,
    });
    if (!response.ok) return await rejection(response);
    const result = liveNotesResponseSchema.parse(await readLearningResponse(response, MAX_RESPONSE_BYTES));
    const operation = parsed.data.operation;
    // Learning debe confirmar la misma nota (o la lección elegida al crearla); si no, se descarta la respuesta completa.
    if (operation.type === 'create' && result.note && result.note.lesson_id !== operation.lesson_id) throw new Error('Nota de otra lección');
    if ((operation.type === 'get' || operation.type === 'update') && result.note && result.note.id !== operation.note_id) throw new Error('Nota distinta');
    if (result.assistant && operation.type !== 'assist') throw new Error('Respuesta de SofLIA inesperada');
    if ((await deps.getIdentity())?.userId !== identity.userId) return { success: false, code: 'not_ready', error: 'La cuenta cambió durante la solicitud.' };
    return { success: true, ...result };
  } catch { return { success: false, code: 'unavailable', error: 'No se pudieron sincronizar tus notas con Learning.' }; }
}
