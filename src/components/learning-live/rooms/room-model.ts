import type { StudioSnapshot } from '../../../shared/live-studio.contract';
import type { StudioRoomAudioCode } from '../../../shared/studio-call';

export function roomDistribution(total: number, mode: 'size' | 'count', value: number) {
  if (!Number.isInteger(total) || total < 1 || total > 500 || !Number.isInteger(value) || value < 1 || value > 50) return [];
  const count = Math.min(total, mode === 'size' ? Math.ceil(total / value) : value, 50);
  return Array.from({ length: count }, (_, index) => Math.floor(total / count) + (index < total % count ? 1 : 0));
}

export function availableRoomMembers(snapshot: StudioSnapshot) {
  const time = Date.parse(snapshot.server_time);
  return snapshot.state.members.filter(member => !member.instructor && snapshot.state.moderation.restrictions[member.user_id] !== 'blocked' && time - Date.parse(member.seen_at) < 90000);
}

/** Las salas de audio y video se abren desde la conexión del instructor a la llamada. */
export const ROOMS_NEED_CALL = 'Conecta la sesión: las salas de audio y video se abren desde tu conexión a la llamada. Mientras tanto, los equipos trabajan con chat y actividad.';

export function roomConnectionLabel(connected: boolean, status?: 'ready' | 'waiting' | 'unavailable' | 'error', missing = 0, reason?: 'assignment_revocation', detail?: string) {
  if (!connected) return ROOMS_NEED_CALL;
  if (status === 'error') return `No se pudieron preparar las salas de audio y video${detail ? `: ${detail}` : '.'}`;
  if (reason === 'assignment_revocation') return 'La asignación académica se retiró. Cierra y vuelve a abrir las salas para retirar también la asignación de audio y video.';
  if (status === 'ready') return 'Audio y video de las salas preparados';
  // El motivo (no ser anfitrión, cuenta sin subsesiones) dice qué corregir.
  if (status === 'unavailable') return detail ? `Salas de audio y video no disponibles: ${detail}` : 'Gestiona las salas de audio y video desde los controles de la llamada.';
  if (missing) return `Esperando la conexión audiovisual de ${missing} participantes`;
  // La llamada informa por qué espera (cierre de salas anteriores, reinicio del reparto).
  if (detail) return `Esperando confirmación del audio y video de las salas: ${detail}`;
  return 'Esperando confirmación del audio y video de las salas';
}

/** Solo una sala inminente silencia: en cualquier otro caso el grupo principal sigue siendo su audio. */
export const roomAudioMutes = (code: StudioRoomAudioCode) => code === 'pending';

/**
 * Aviso no bloqueante: la sala académica ya cambió, pero el audio y video no la siguió.
 * Explica por qué y qué escucha la persona mientras tanto; nunca impide activar el micrófono.
 */
export function roomAudioNotice(room: string | null, reason: string, code: StudioRoomAudioCode, participant: boolean) {
  const why = reason.trim() ? `: ${reason.trim().replace(/[.\s]+$/, '')}.` : '.';
  if (!room) return `Volviste al grupo principal. El audio y video no confirmó el regreso${why}`;
  const main = participant ? ' Mientras tanto sigues viendo y escuchando al grupo principal; si activas tu micrófono, te escucha toda la clase.' : ' Mientras tanto sigues en el audio y video del grupo principal.';
  const intro = 'Estás en la sala para chat y actividad.';
  switch (code) {
    case 'disabled': return `${intro} Esta llamada no admite salas de audio y video, así que la sala funciona solo con chat y actividad.${main}`;
    case 'no-host': return `${intro} El instructor no está conectado a la llamada y las salas de audio y video se abren desde su conexión.${main}`;
    case 'not-open': return `${intro} ${participant ? 'El instructor aún no abre' : 'Aún no se abren'} las salas de audio y video; te conectaremos en cuanto estén abiertas.${main}`;
    case 'pending': return `${intro} Tu sala de audio y video se está preparando y te conectaremos en unos segundos.${participant ? ' Silenciamos tu micrófono mientras tanto; puedes activarlo cuando quieras.' : ''}`;
    default: return `${intro} No se pudo conectar el audio y video de la sala${why}${main}`;
  }
}
