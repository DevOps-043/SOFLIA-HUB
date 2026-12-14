// Generado desde Learning. Sincronizar con scripts/quality/sync-learning-studio.mjs.
import { publishedSessionDocumentSchema } from './engine-session-documents.contract';
import { engineConductionSchema, engineSessionManifestSchema, studioPracticeSchema } from './engine-preparation.contract';
export { engineSessionManifestSchema } from './engine-preparation.contract';
import { z } from 'zod';
import { preparationDeliverySchema } from './preparation-delivery.contract';
import { recordingOperationSchema,recordingResponseSchema,recordingSnapshotSchema } from './recordings.contract';

const id = z.string().uuid();
const text = (max: number) => z.string().trim().min(1).max(max);
export const studioReferenceSchema = z.object({ organization_slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100), session_id: id }).strict();
export const studioSceneSchema = z.object({ id, name: text(60), kind: z.enum(['slide', 'screen', 'image', 'video']), title: text(160), description: z.string().max(500), asset_path: z.string().max(500).optional() }).strict();
export const studioMaterialSchema = z.object({ id, name: text(160), kind: z.enum(['file', 'reading', 'quiz']), asset_path: text(500), mime: text(100), bytes: z.number().int().min(1).max(25 * 1024 * 1024) }).strict();
export const STUDIO_QUIZ_HEADER = 'X-Soflia-Studio-Quiz';
export const MAX_QUIZ_QUESTIONS = 20;
export const MAX_OPEN_ANSWER = 500;
const optionIndex = z.number().int().min(0).max(5);
const quizBase = z.object({
  id, question: text(300),
  options: z.array(text(120)).min(2).max(6).refine(items => new Set(items).size === items.length),
  correct: optionIndex,
}).strict();
const openQuestion = z.object({ id, question: text(300), kind: z.literal('open') }).strict();
const choice = quizBase.extend({ kind: z.literal('choice') });
const validKey = (item: { correct: number; options: string[] }) => item.correct < item.options.length;
const uniqueQuestions = (items: { id: string }[]) => new Set(items.map(item => item.id)).size === items.length;
const quizSet = z.object({
  id, title: text(160),
  questions: z.array(z.union([openQuestion, choice.refine(validKey)])).min(1).max(MAX_QUIZ_QUESTIONS).refine(uniqueQuestions),
}).strict();
export const studioQuizSchema = z.union([quizBase.refine(validKey), quizSet])
  .refine(quiz => new TextEncoder().encode(JSON.stringify(quiz)).length <= 30000, 'El quiz supera 30 KB.');
export type StudioQuizSet = z.infer<typeof quizSet>;
const visibleChoice = choice.extend({ correct: optionIndex.optional() });
const visibleQuiz = z.union([
  visibleChoice.omit({ kind: true }),
  quizSet.extend({ questions: z.array(z.union([openQuestion, visibleChoice])).min(1).max(MAX_QUIZ_QUESTIONS).refine(uniqueQuestions) }),
]);
export type VisibleQuiz = z.infer<typeof visibleQuiz>;
export function quizQuestions(quiz: VisibleQuiz) {
  return 'questions' in quiz ? quiz.questions : [{ ...quiz, kind: 'choice' as const }];
}
export function quizTitle(quiz: VisibleQuiz) {
  return 'title' in quiz ? quiz.title : quiz.question;
}
const quizResponse = { quiz_id: id, question_id: id.optional(), answer: z.union([optionIndex, text(MAX_OPEN_ANSWER)]) };
const practice = studioPracticeSchema;
export const studioRoomActivitySchema=z.object({practice_id:id.nullable(),mode:z.enum(['size','count']),value:z.number().int().min(1).max(50),opened_at:z.string().datetime()}).strict();
export const studioClockSchema = z.object({ mode: z.enum(['timer', 'stopwatch']), seconds: z.number().int().min(0).max(86400), running: z.boolean(), alarm: z.boolean().optional(), updated_at: z.string().datetime() }).strict();
export const studioReactionSchema=z.enum(['👏','👍','💡','❤️','🎉','😂']);
export const studioCommandSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('publish_document'), document_id: text(200), published: z.boolean() }).strict(),
  z.object({type:z.literal('reaction'),emoji:studioReactionSchema,room_id:id.nullable()}).strict(),
  z.object({type:z.literal('chat_interval'),seconds:z.number().int().min(0).max(300)}).strict(),
  z.object({ type: z.literal('post'), content: text(2000), question: z.boolean(), room_id: id.nullable() }).strict(),
  z.object({ type: z.literal('moderation'), locked: z.boolean(), reactions: z.boolean(), soflia: z.boolean().optional() }).strict(),
  z.object({ type: z.literal('restrict'), user_id: id, restriction: z.enum(['none', 'chat', 'blocked']) }).strict(),
  z.object({ type: z.literal('presence'), room_id: id.nullable(), leave: z.boolean().optional() }).strict(),
  z.object({ type: z.literal('rooms'), mode: z.enum(['size', 'count']), value: z.number().int().min(1).max(50) }).strict(),
  z.object({ type: z.literal('open_rooms'), practice_id:id.nullable(), mode:z.enum(['size','count']), value:z.number().int().min(1).max(50) }).strict(),
  z.object({ type:z.literal('assign_room'),user_id:id,room_id:id.nullable() }).strict(),
  z.object({ type:z.literal('rename_room'),room_id:id,name:text(60) }).strict(),
  z.object({ type: z.literal('close_rooms') }).strict(),
  z.object({ type: z.literal('scene'), scene: studioSceneSchema }).strict(),
  z.object({ type: z.literal('remove_scene'), scene_id: id }).strict(),
  z.object({ type: z.literal('select_scene'), scene_id: id.nullable() }).strict(),
  z.object({ type: z.literal('material'), material: studioMaterialSchema }).strict(),
  z.object({ type: z.literal('remove_material'), material_id: id }).strict(),
  z.object({ type: z.literal('quiz'), quiz: studioQuizSchema }).strict(),
  z.object({ type: z.literal('publish_quiz'), quiz_id: id.nullable() }).strict(),
  z.object({ type: z.literal('answer_quiz'), ...quizResponse }).strict(),
  z.object({ type: z.literal('practice'), practice }).strict(),
  z.object({ type: z.literal('submit_practice'), practice_id: id, content: text(2000) }).strict(),
  z.object({ type: z.literal('clock'), clock: studioClockSchema.omit({ updated_at: true }) }).strict(),
  z.object({ type: z.literal('import_engine'), manifest: engineSessionManifestSchema }).strict(),
]);
export type StudioCommand = z.infer<typeof studioCommandSchema>;
export const STUDIO_RECORDING_NOTICE_VERSION = 1;
export const STUDIO_RECORDING_NOTICE_HEADER = 'X-Soflia-Studio-Recording-Notice';
export const STUDIO_RECORDING_NOTICE_REQUIRED = 'Se requiere aceptar el aviso vigente de grabación.';
export const STUDIO_TUTOR_HEADER = 'X-Soflia-Studio-Tutor';
export const STUDIO_TUTOR_POLICY_REQUIRED = 'Activa el consentimiento vigente de IA en Learning para consultar a SofLIA.';
export const STUDIO_TUTOR_UNAVAILABLE = 'SofLIA no pudo responder. Puedes reintentar.';
export const STUDIO_TUTOR_ROOM_CHANGED = 'La pregunta o su sala ya no están disponibles.';
export const STUDIO_TUTOR_PENDING = 'SofLIA está atendiendo una consulta. Espera un momento antes de reintentar.';
// Hub anteriores validan moderation con .strict(): solo reciben `soflia` si negocian esta cabecera.
export const STUDIO_TUTOR_SETTINGS_HEADER = 'X-Soflia-Studio-Tutor-Settings';
// Hub anteriores validan el reloj con .strict(): solo reciben `clock.alarm` si negocian esta cabecera.
export const STUDIO_CLOCK_ALARM_HEADER = 'X-Soflia-Studio-Clock-Alarm';
export const STUDIO_TUTOR_DISABLED = 'El instructor no habilitó a SofLIA en el chat de esta sesión.';
// Hub agrega a la consulta privada una descripción automática de lo proyectado tras este encabezado.
export const STUDIO_TUTOR_SCREEN_HEADING = '[Transmisión actual — descripción automática]';
const studioTutorReplySchema = z.object({ post_id: id, user_id: id, answer: text(1800) }).strict();
export const studioTutorMessageSchema = z.object({ role: z.enum(['user', 'model']), text: text(1800) }).strict();

// Acepta menciones exactas y evita activar correos o nombres más largos.
const studioTutorMention = /(?<![\p{L}\p{N}_.@-])@sofl[ií]a(?![\p{L}\p{N}_@-]|\.[\p{L}\p{N}])/iu;
export function hasStudioTutorMention(message: string): boolean {
  return studioTutorMention.test(message);
}

export function studioTutorQuestion(message: string): string {
  return message.replace(studioTutorMention, ' ').trim();
}

export const studioOperationSchema = z.discriminatedUnion('type', [
  z.object({type:z.literal('recordings'),operation:recordingOperationSchema}).strict(),
  z.object({ type: z.literal('snapshot') }).strict(),
  z.object({ type: z.literal('soflia_public'), post_id: id }).strict(),
  z.object({ type: z.literal('soflia_private'), question: text(2000), history: z.array(studioTutorMessageSchema).max(8), practice_id: id.optional() }).strict(),
  z.object({ type: z.literal('command'), id, revision: z.number().int().nonnegative(), command: studioCommandSchema }).strict(),
  z.object({ type: z.literal('zoom'), recording_notice_version: z.literal(STUDIO_RECORDING_NOTICE_VERSION).optional() }).strict(),
  z.object({ type: z.literal('upload'), name: text(160), mime: text(100), bytes: z.number().int().min(1).max(25 * 1024 * 1024) }).strict(),
  z.object({ type: z.literal('rate'), rating: z.number().int().min(1).max(5), comment: z.string().trim().max(1000).optional() }).strict(),
]);
export const studioRequestSchema = studioReferenceSchema.extend({ operation: studioOperationSchema, participation_version:z.literal(1).optional() }).strict();
export const studioStateSchema = z.object({
  version: z.literal(1), revision: z.number().int().nonnegative(), engine_revision: z.string().max(100).nullable(),
  engine_preparation: engineConductionSchema.optional(),
  engine_payload_hash: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  published_document_ids: z.array(text(200)).max(14).optional(),
  moderation: z.object({ locked: z.boolean(), reactions: z.boolean(), soflia: z.boolean().optional(), message_interval_seconds:z.number().int().min(0).max(300).default(0), restrictions: z.record(id, z.enum(['chat', 'blocked'])) }).strict(),
  reaction_events:z.array(z.object({id,user_id:id,author:text(160),emoji:studioReactionSchema,room_id:id.nullable(),created_at:z.string().datetime()}).strict()).max(100).default([]),
  participation:z.record(id,z.object({last_message_at:z.string().datetime().optional(),last_reaction_at:z.string().datetime().optional()}).strict()).refine(items=>Object.keys(items).length<=5000).default({}),
  messages: z.array(z.object({ id, user_id: id, author: text(160), instructor: z.boolean(), content: text(2000), question: z.boolean(), room_id: id.nullable(), created_at: z.string().datetime() }).strict()).max(100),
  members: z.array(z.object({ user_id: id, name: text(160), instructor: z.boolean(), room_id: id.nullable(), seen_at: z.string().datetime() }).strict()).max(500),
  room_activity:studioRoomActivitySchema.nullable().optional(),
  rooms: z.array(z.object({ id, name: text(60), user_ids: z.array(id).max(500) }).strict()).max(50),
  scenes: z.array(studioSceneSchema).max(12), active_scene_id: id.nullable(),
  materials: z.array(studioMaterialSchema).max(20),
  quizzes: z.array(studioQuizSchema).max(20), active_quiz_id: id.nullable(),
  answers: z.array(z.object({ user_id: id, ...quizResponse }).strict()).max(10000),
  practices: z.array(practice).max(20),
  submissions: z.array(z.object({ practice_id: id, user_id: id, content: text(2000), created_at: z.string().datetime() }).strict()).max(500),
  clock: studioClockSchema.nullable(),
}).strict();
export type StudioState = z.infer<typeof studioStateSchema>;
// Hub anteriores validan el snapshot con .strict(): solo reciben `my_rating` si negocian esta cabecera.
export const STUDIO_RATING_HEADER = 'X-Soflia-Studio-Rating';
export const studioRatingSchema = z.object({ rating: z.number().int().min(1).max(5), comment: z.string().max(1000).nullable(), updated_at: z.string().datetime() }).strict();
export const studioSnapshotSchema = z.object({
  preparation_delivery: preparationDeliverySchema.optional(),
  session_status:z.enum(['scheduled','live','ended','cancelled']).optional(),
  tutor_replies: z.array(studioTutorReplySchema).max(100).optional(),
  rooms_version:z.literal(1).optional(),
  participation_version:z.literal(1).optional(),
  session_id: id, user_id: id, can_manage: z.boolean(), title: text(160), server_time: z.string().datetime(),
  state: studioStateSchema.omit({ engine_payload_hash: true, published_document_ids: true, quizzes: true }).extend({ quizzes: z.array(visibleQuiz).max(20) }),
  published_documents: z.array(publishedSessionDocumentSchema).max(14).optional(),
  asset_urls: z.record(z.string(), z.string().url().max(4096)),
  my_rating: studioRatingSchema.optional(),
}).strict().superRefine((snapshot, context) => {
  if (!snapshot.can_manage && (snapshot.state.engine_preparation || snapshot.preparation_delivery ||
    snapshot.state.quizzes.some(quiz => quizQuestions(quiz).some(item => 'correct' in item && item.correct !== undefined) || quiz.id !== snapshot.state.active_quiz_id) ||
    snapshot.state.answers.some(answer => answer.user_id !== snapshot.user_id) ||
    snapshot.state.submissions.some(submission => submission.user_id !== snapshot.user_id))) {
    context.addIssue({ code: 'custom', message: 'El snapshot contiene contenido reservado para otra audiencia.' });
  }
});
export type StudioSnapshot = z.infer<typeof studioSnapshotSchema>;
const meetingJoinSchema = z.object({ provider: z.literal("zoom-meeting").optional(), meetingNumber: z.string().regex(/^\d{9,11}$/), signature: text(4096), userName: text(160), password: z.string().max(100), zak: z.string().max(8192).optional(), userEmail:z.string().email().max(254).optional(), recording_required:z.literal(true).default(true), recording_recovery_allowed:z.boolean().default(false) }).strict();
export const videoJoinSchema = z.object({ provider: z.literal("zoom-video"), sessionName: text(200), token: text(4096), userName: text(160), password: z.string().min(1).max(10), recording_required: z.literal(true).default(true) }).strict();
export const zoomJoinSchema = z.union([meetingJoinSchema, videoJoinSchema]);
export type ZoomJoin = z.infer<typeof zoomJoinSchema>;
export const studioResponseSchema = z.object({ tutor_answer: text(1800).optional(), snapshot: studioSnapshotSchema.optional(), zoom: zoomJoinSchema.optional(), recording_snapshot: recordingSnapshotSchema.optional(), playback: recordingResponseSchema.shape.playback, upload: z.object({ path: text(500), token: text(8192), url: z.string().url().max(4096) }).strict().optional(), rating: studioRatingSchema.optional() }).strict();
export type StudioResult = ({ success: true } & z.infer<typeof studioResponseSchema>) | { success: false; code: 'not_ready' | 'access_denied' | 'conflict' | 'rate_limited' | 'unavailable'; error: string };
