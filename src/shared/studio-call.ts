import { z } from 'zod';
import { studioReactionSchema } from './live-studio.contract';

/** Capacidades confirmadas por el runtime, nunca permisos elegidos por la UI. */
export const studioCallControlsSchema = z.object({
  camera: z.boolean(), captions: z.boolean(), captionsEnabled: z.boolean(),
  listening: z.boolean().optional(),
}).strict();
export type StudioCallControls = z.infer<typeof studioCallControlsSchema>;
export type StudioCallCommand = 'listen' | 'mute' | 'toggle-mic' | 'toggle-camera' | 'captions' | 'visit-room' | 'sync-rooms' | 'leave' | 'start-share' | 'stop-share' | 'get-devices' | 'select-device' | 'set-view' | 'signal' | 'moderate';
const callId = z.string().uuid();
/**
 * Señales efímeras de la llamada (canal de comandos del proveedor). No sustituyen
 * el estado académico: solo aceleran mano levantada y reacciones.
 */
export const studioCallSignalSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('hand'), id: callId, raised: z.boolean() }).strict(),
  z.object({ kind: z.literal('reaction'), id: callId, emoji: studioReactionSchema, room_id: callId.nullable() }).strict(),
  z.object({ kind: z.literal('lower-hand'), id: callId }).strict(),
  z.object({ kind: z.literal('hand-sync'), id: callId }).strict(),
  // Aviso sin contenido: alguien cambió el estado académico; cada cliente lo relee de Learning.
  z.object({ kind: z.literal('sync'), id: callId }).strict(),
]);
export type StudioCallSignal = z.infer<typeof studioCallSignalSchema>;
export const studioCallSignalRequestSchema = z.object({ signal: studioCallSignalSchema, to: z.number().int().positive().optional() }).strict();
export type StudioCallSignalRequest = z.infer<typeof studioCallSignalRequestSchema>;
const callPerson = z.object({ userId: z.number().int().nonnegative(), userKey: z.string().max(128), name: z.string().max(160), host: z.boolean() }).strict();
export const studioReceivedSignalSchema = z.object({ signal: studioCallSignalSchema, sender: callPerson }).strict();
export type StudioReceivedSignal = z.infer<typeof studioReceivedSignalSchema>;
export const studioCallRosterSchema = z.object({
  allowUnmute: z.boolean(),
  people: z.array(callPerson.extend({ audio: z.boolean(), muted: z.boolean(), video: z.boolean() }).strict()).max(500),
}).strict();
export type StudioCallRoster = z.infer<typeof studioCallRosterSchema>;
export const studioAudioModerationSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('mute'), userId: z.number().int().positive() }).strict(),
  z.object({ action: z.literal('ask-unmute'), userId: z.number().int().positive() }).strict(),
  z.object({ action: z.literal('mute-all') }).strict(),
  z.object({ action: z.literal('allow-unmute'), enabled: z.boolean() }).strict(),
]);
export type StudioAudioModeration = z.infer<typeof studioAudioModerationSchema>;
/** Avisos de audio que el proveedor dirige al participante. */
export const studioAudioNoticeSchema = z.enum(['unmute-request', 'muted-by-host', 'mic-locked']);
export type StudioAudioNotice = z.infer<typeof studioAudioNoticeSchema>;
/** `gallery` muestra a todas las personas de la llamada, con iniciales si su cámara está apagada. */
export const studioCallViewSchema = z.enum(['screen', 'camera', 'combined', 'gallery']);
export type StudioCallView = z.infer<typeof studioCallViewSchema>;
/** `tiles`: fichas de cámara dibujadas en el escenario del participante (incluida la propia); dimensiona la ventana pequeña. */
export const studioCallVisualSchema = z.object({ cameras: z.boolean(), remoteShare: z.boolean(), roomId: z.string().uuid().nullable().optional(), tiles: z.number().int().min(0).max(50).optional() }).strict();
export type StudioCallVisual = z.infer<typeof studioCallVisualSchema>;
export const studioRecordingStatusSchema = z.enum(['Recording', 'Paused', 'Stopped']);
export type StudioRecordingStatus = z.infer<typeof studioRecordingStatusSchema>;
export const studioRoomPlanSchema=z.array(z.object({id:z.string().uuid(),user_ids:z.array(z.string().uuid()).max(500)}).strict()).max(50).refine(rooms=>{
  const people=rooms.flatMap(room=>room.user_ids);
  return new Set(rooms.map(room=>room.id)).size===rooms.length&&people.length<=500&&new Set(people).size===people.length;
});
export type StudioRoomPlan=z.infer<typeof studioRoomPlanSchema>;
/** `error` lleva un motivo corto del SDK (sin datos personales) para diagnosticar y reintentar. */
export const studioRoomsStatusSchema=z.object({status:z.enum(['ready','waiting','unavailable','error']),missing:z.number().int().min(0).max(500),reason:z.literal('assignment_revocation').optional(),detail:z.string().max(240).optional()}).strict();
export type StudioRoomsStatus=z.infer<typeof studioRoomsStatusSchema>;
/**
 * Por qué el audio y video no siguió a la sala académica: la cuenta no admite salas, no hay
 * anfitrión en la llamada, el anfitrión no las abrió, la sala se está preparando o falló el proveedor.
 */
export const studioRoomAudioCodeSchema=z.enum(['disabled','no-host','not-open','pending','error']);
export type StudioRoomAudioCode=z.infer<typeof studioRoomAudioCodeSchema>;
export const studioCaptionSchema = z.object({ text: z.string().max(2000), speaker: z.string().max(160) }).strict();
export type StudioCaption = z.infer<typeof studioCaptionSchema>;
/** Calidad real de la pantalla compartida medida por el proveedor (envío o recepción). */
export const studioShareStatsSchema = z.object({
  encoding: z.boolean(), width: z.number().int().min(0).max(8192), height: z.number().int().min(0).max(8192),
  fps: z.number().min(0).max(240), isolated: z.boolean(),
}).strict();
export type StudioShareStats = z.infer<typeof studioShareStatsSchema>;
/** `high` aísla el iframe para habilitar la ruta de video del SDK; `compatible` es la anterior. */
export const studioVideoQualitySchema = z.enum(['high', 'compatible']);
export type StudioVideoQuality = z.infer<typeof studioVideoQualitySchema>;
const device=z.object({id:z.string().min(1).max(512),label:z.string().max(160)}).strict();
export const studioCallDevicesSchema=z.object({
  microphones:z.array(device).max(50),speakers:z.array(device).max(50),cameras:z.array(device).max(50),
  input:z.string().max(512),output:z.string().max(512),camera:z.string().max(512),
}).strict();
export const studioDeviceSelectionSchema=z.object({kind:z.enum(['microphone','speaker','camera']),id:z.string().min(1).max(512)}).strict();
export type StudioCallDevices=z.infer<typeof studioCallDevicesSchema>;
export type StudioDeviceSelection=z.infer<typeof studioDeviceSelectionSchema>;
