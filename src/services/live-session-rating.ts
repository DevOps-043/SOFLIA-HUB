import type { LearningLiveSessionReference } from '../shared/learning-live-session';
import { studioRatingSchema, type StudioSnapshot } from '../shared/live-studio.contract';
import { studioOperation } from './live-studio-service';
import type { z } from 'zod';

/**
 * Calificación de la clase por el participante (contrato de Learning: operación `rate` →
 * `{ rating }`; el snapshot trae `my_rating` cuando Hub negocia `X-Soflia-Studio-Rating`).
 */
export const SESSION_RATING_COMMENT_LIMIT = 1000;
export type SessionRating = z.infer<typeof studioRatingSchema>;
export type SessionRatingResult = { success: true; rating: SessionRating } | { success: false; error: string };

/** Calificación propia del snapshot; `null` si aún no califica o si el valor no es válido. */
export function readMyRating(snapshot: Pick<StudioSnapshot, 'my_rating'> | null | undefined): SessionRating | null {
  const parsed = studioRatingSchema.safeParse(snapshot?.my_rating);
  return parsed.success ? parsed.data : null;
}

export async function rateSession(reference: LearningLiveSessionReference, rating: number, comment?: string): Promise<SessionRatingResult> {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { success: false, error: 'Elige de 1 a 5 estrellas.' };
  const text = comment?.trim().slice(0, SESSION_RATING_COMMENT_LIMIT);
  const result = await studioOperation(reference, { type: 'rate', rating, ...(text ? { comment: text } : {}) });
  if (!result.success) return { success: false, error: result.error };
  return result.rating?.rating === rating ? { success: true, rating: result.rating } : { success: false, error: 'Learning no confirmó tu calificación.' };
}
