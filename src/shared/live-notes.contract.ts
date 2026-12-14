// Generado desde Learning (apps/web/src/features/live/live-notes.contract.ts). Mantener sincronizado.
import { z } from 'zod';

const uuid = z.string().uuid();
const noteTags = z.array(z.string().trim().min(1).max(64)).max(20);
const noteHtml = z.string().max(80000);
export const LIVE_NOTE_ASSIST_ACTIONS = ['summarize', 'explain', 'study_questions', 'improve'] as const;
export const liveNotesReferenceSchema = z.object({ organization_slug: z.string().max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/), session_id: uuid }).strict();
export const liveNotesOperationSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('context') }).strict(),
  z.object({ type: z.literal('list'), lesson_id: uuid.optional(), query: z.string().trim().max(200).optional(), tag: z.string().trim().max(64).optional() }).strict(),
  z.object({ type: z.literal('get'), note_id: uuid }).strict(),
  z.object({ type: z.literal('create'), lesson_id: uuid, title: z.string().trim().min(1).max(256), kind: z.enum(['tutor_answer', 'free_text']), question: z.string().trim().max(2000).optional(), text: z.string().trim().min(1).max(8000).optional(), content_html: noteHtml.optional(), tags: noteTags.optional() }).strict(),
  z.object({ type: z.literal('update'), note_id: uuid, title: z.string().trim().min(1).max(256).optional(), content_html: noteHtml.optional(), tags: noteTags.optional() }).strict(),
  z.object({ type: z.literal('delete'), note_id: uuid }).strict(),
  z.object({ type: z.literal('assist'), note_id: uuid, action: z.enum(LIVE_NOTE_ASSIST_ACTIONS), prompt: z.string().trim().max(1000).optional() }).strict(),
]);
export type LiveNotesOperation = z.infer<typeof liveNotesOperationSchema>;
export const liveNotesRequestSchema = liveNotesReferenceSchema.extend({ operation: liveNotesOperationSchema }).strict();
export const liveNoteSchema = z.object({ id: uuid, lesson_id: uuid, title: z.string().max(256), excerpt: z.string().max(400), tags: z.array(z.string().max(64)).max(20), source: z.string().max(40), created_at: z.string().max(64), updated_at: z.string().max(64) }).strict();
export type LiveNote = z.infer<typeof liveNoteSchema>;
export const liveNoteEnrichmentSchema = z.object({ status: z.enum(['pending', 'ready', 'failed', 'unavailable']), summary: z.string().max(4000).nullable(), key_concepts: z.array(z.string().max(200)).max(30), suggested_tags: z.array(z.string().max(64)).max(20), knowledge_type: z.string().max(64).nullable() }).strict();
export const liveNoteDetailSchema = z.object({ id: uuid, lesson_id: uuid, title: z.string().max(256), excerpt: z.string().max(400), tags: z.array(z.string().max(64)).max(20), source: z.string().max(40), created_at: z.string().max(64), updated_at: z.string().max(64), content_html: noteHtml, enrichment: liveNoteEnrichmentSchema.nullable() }).strict();
export type LiveNoteDetail = z.infer<typeof liveNoteDetailSchema>;
export const liveNotesResponseSchema = z.object({
  course: z.object({ id: uuid, title: z.string().max(300) }).strict().optional(),
  lessons: z.array(z.object({ id: uuid, title: z.string().max(300) }).strict()).max(500).optional(),
  notes: z.array(liveNoteSchema).max(100).optional(),
  note: liveNoteDetailSchema.optional(),
  deleted: z.boolean().optional(),
  assistant: z.object({ text: z.string().max(8000) }).strict().optional(),
  notebook_url: z.string().url().max(2048).optional(),
}).strict();
export type LiveNotesResponse = z.infer<typeof liveNotesResponseSchema>;
