import type { LiveNotesResponse } from './live-notes.contract';

/** Resultado del canal `learning-live:notes`; el espejo del contrato de Learning queda intacto. */
export type LiveNotesResult =
  | ({ success: true } & LiveNotesResponse)
  | { success: false; code: 'not_ready' | 'access_denied' | 'unavailable' | 'rate_limited'; error: string };
