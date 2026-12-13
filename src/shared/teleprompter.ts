import { z } from 'zod';
import type { engineConductionSchema } from './engine-preparation.contract';

type EngineConduction = z.infer<typeof engineConductionSchema>;

/**
 * Teleprompter privado del instructor.
 *
 * El guion vive solo en memoria (proceso principal y ventana del teleprompter): nunca se
 * persiste, no entra al estado compartido del aula y la ventana se excluye de la captura
 * de pantalla. Cuando Architect entregue un guion explícito en el contrato de preparación,
 * `buildTeleprompterScript` es el único punto que debe aprender a leerlo.
 */
export const TELEPROMPTER_LIMITS = { sections: 60, title: 200, text: 12000 } as const;

export const teleprompterSectionSchema = z.object({
  id: z.string().min(1).max(200),
  kind: z.enum(['block', 'note', 'script']),
  title: z.string().min(1).max(TELEPROMPTER_LIMITS.title),
  text: z.string().min(1).max(TELEPROMPTER_LIMITS.text),
  minutes: z.number().int().min(0).max(480).optional(),
}).strict();

export const teleprompterScriptSchema = z.object({
  session_id: z.string().min(1).max(100),
  title: z.string().min(1).max(TELEPROMPTER_LIMITS.title),
  /** Revisión de la preparación de origen; permite detectar si el guion abierto quedó desactualizado. */
  revision: z.string().max(100),
  /** `architect-script`: guion explícito de Architect; `preparation`: derivado del plan y las notas. */
  source: z.enum(['preparation', 'architect-script']),
  sections: z.array(teleprompterSectionSchema).min(1).max(TELEPROMPTER_LIMITS.sections),
}).strict();

export type TeleprompterSection = z.infer<typeof teleprompterSectionSchema>;
export type TeleprompterScript = z.infer<typeof teleprompterScriptSchema>;

/** Órdenes que llegan desde los atajos globales mientras otra aplicación tiene el foco. */
export const teleprompterCommandSchema = z.enum(['toggle', 'faster', 'slower', 'previous', 'next', 'restart', 'toggle-ghost']);
export type TeleprompterCommand = z.infer<typeof teleprompterCommandSchema>;

export const TELEPROMPTER_OPACITY = { min: 0.35, max: 1 } as const;

export interface TeleprompterViewState {
  script: TeleprompterScript | null;
  /** Atajos globales que el sistema aceptó registrar (pueden estar ocupados por otra app). */
  shortcuts: Array<{ command: TeleprompterCommand; accelerator: string }>;
  /** La ventana se oculta de capturas y pantallas compartidas. */
  captureProtected: boolean;
}

/** API del estudio (ventana principal). */
export interface TeleprompterApi {
  open: (script: TeleprompterScript) => Promise<{ success: boolean; error?: string }>;
  update: (script: TeleprompterScript) => Promise<{ success: boolean }>;
  close: () => Promise<{ success: boolean }>;
  onState: (callback: (state: { open: boolean }) => void) => () => void;
}

/** API de la ventana del teleprompter (preload limitado a este canal). */
export interface TeleprompterViewApi {
  state: () => Promise<TeleprompterViewState>;
  setClickThrough: (enabled: boolean) => Promise<{ success: boolean }>;
  setOpacity: (opacity: number) => Promise<{ success: boolean }>;
  dismiss: () => Promise<{ success: boolean }>;
  onScript: (callback: (script: TeleprompterScript) => void) => () => void;
  onCommand: (callback: (command: TeleprompterCommand) => void) => () => void;
}

declare global { interface Window { teleprompter?: TeleprompterApi; teleprompterView?: TeleprompterViewApi } }

const clip = (value: string, max: number) => (value.length > max ? `${value.slice(0, max - 1)}…` : value);
const paragraphs = (...parts: Array<string | undefined>) => parts.map(part => part?.trim()).filter(Boolean).join('\n\n');

interface ScriptReference {
  sessionId: string;
  title: string;
  revision: string;
  scenes: ReadonlyArray<{ id: string; title: string }>;
}

/**
 * Convierte la preparación aprobada en un guion leíble: cada bloque del plan aporta su
 * explicación y su actividad; las notas privadas del ponente se agregan al final por lámina.
 */
export function buildTeleprompterScript(preparation: EngineConduction, reference: ScriptReference): TeleprompterScript {
  const sceneTitles = new Map(reference.scenes.map(scene => [scene.id, scene.title]));
  const blocks: TeleprompterSection[] = preparation.blocks.map(block => ({
    id: `block:${block.id}`,
    kind: 'block',
    title: clip(block.purpose, TELEPROMPTER_LIMITS.title),
    text: clip(paragraphs(block.explanation, block.activity && `Actividad: ${block.activity}`), TELEPROMPTER_LIMITS.text),
    minutes: block.minutes,
  }));
  const notes: TeleprompterSection[] = preparation.speaker_notes.map(note => ({
    id: `note:${note.scene_id}`,
    kind: 'note',
    title: clip(sceneTitles.get(note.scene_id) || 'Nota del ponente', TELEPROMPTER_LIMITS.title),
    text: clip(note.content, TELEPROMPTER_LIMITS.text),
  }));
  return teleprompterScriptSchema.parse({
    session_id: reference.sessionId,
    title: clip(reference.title, TELEPROMPTER_LIMITS.title),
    revision: reference.revision,
    source: 'preparation',
    sections: [...blocks, ...notes].filter(section => section.text.length > 0).slice(0, TELEPROMPTER_LIMITS.sections),
  });
}
