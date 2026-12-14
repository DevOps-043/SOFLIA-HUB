// Generado desde Learning (apps/web/src/features/live/live-notes.contract.ts). Mantener sincronizado.
import { z } from 'zod';

const uuid = z.string().uuid();
export const liveNotesReferenceSchema = z.object({ organization_slug: z.string().max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/), session_id: uuid }).strict();
export const liveNotesOperationSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('context') }).strict(),
  z.object({ type: z.literal('list'), lesson_id: uuid.optional() }).strict(),
  z.object({ type: z.literal('create'), lesson_id: uuid, title: z.string().trim().min(1).max(256), kind: z.enum(['tutor_answer', 'free_text']), question: z.string().trim().max(2000).optional(), text: z.string().trim().min(1).max(8000) }).strict(),
  z.object({ type: z.literal('delete'), note_id: uuid }).strict(),
]);
export type LiveNotesOperation = z.infer<typeof liveNotesOperationSchema>;
export const liveNotesRequestSchema = liveNotesReferenceSchema.extend({ operation: liveNotesOperationSchema }).strict();
export const liveNoteSchema = z.object({ id: uuid, lesson_id: uuid, title: z.string().max(256), excerpt: z.string().max(400), created_at: z.string().max(64), updated_at: z.string().max(64) }).strict();
export type LiveNote = z.infer<typeof liveNoteSchema>;
export const liveNotesResponseSchema = z.object({
  course: z.object({ id: uuid, title: z.string().max(300) }).strict().optional(),
  lessons: z.array(z.object({ id: uuid, title: z.string().max(300) }).strict()).max(500).optional(),
  notes: z.array(liveNoteSchema).max(100).optional(),
  note: liveNoteSchema.optional(),
  deleted: z.boolean().optional(),
}).strict();
export type LiveNotesResponse = z.infer<typeof liveNotesResponseSchema>;
