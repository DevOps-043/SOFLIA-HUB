import { describe, expect, it } from 'vitest';
import { ROOMS_NEED_CALL, roomAudioMutes, roomAudioNotice, roomConnectionLabel } from '../../components/learning-live/rooms/room-model';

describe('estado audiovisual de las salas', () => {
  it('muestra el motivo de un fallo del proveedor en lugar de esperar indefinidamente', () => {
    expect(roomConnectionLabel(true, 'error', 0, undefined, 'Crear salas: exceed maximum size')).toBe('No se pudieron preparar las salas de audio y video: Crear salas: exceed maximum size');
    expect(roomConnectionLabel(true, 'error')).toBe('No se pudieron preparar las salas de audio y video.');
    expect(roomConnectionLabel(true, 'ready')).toBe('Audio y video de las salas preparados');
    expect(roomConnectionLabel(false, 'error', 0, undefined, 'x')).toContain('Conecta la sesión');
  });
  it('explica por qué espera la llamada', () => {
    expect(roomConnectionLabel(true, 'waiting', 0, undefined, 'Se están cerrando las salas anteriores.')).toBe('Esperando confirmación del audio y video de las salas: Se están cerrando las salas anteriores.');
    expect(roomConnectionLabel(true, 'waiting')).toBe('Esperando confirmación del audio y video de las salas');
    expect(roomConnectionLabel(true, 'waiting', 2, undefined, 'x')).toBe('Esperando la conexión audiovisual de 2 participantes');
  });
  it('avisa sin bloquear cuando la sala académica cambió y el audio y video no, según el motivo', () => {
    const open = roomAudioNotice('sala', 'Las salas de audio y video aún no están abiertas.', 'not-open', true);
    expect(open).toContain('Estás en la sala para chat y actividad');
    expect(open).toContain('El instructor aún no abre las salas de audio y video');
    // Sin sala inminente el micrófono queda bajo control de la persona: el grupo principal la escucha.
    expect(open).toContain('si activas tu micrófono, te escucha toda la clase');
    expect(open).not.toContain('Silenciamos');
    expect(roomAudioNotice('sala', '', 'disabled', true)).toContain('Esta llamada no admite salas de audio y video');
    expect(roomAudioNotice('sala', '', 'no-host', true)).toContain('El instructor no está conectado a la llamada');
    expect(roomAudioNotice('sala', '', 'pending', true)).toContain('Silenciamos tu micrófono mientras tanto; puedes activarlo cuando quieras');
    expect(roomAudioNotice('sala', 'Entrar a la sala: INVALID_OPERATION (7504)', 'error', false)).toContain('No se pudo conectar el audio y video de la sala: Entrar a la sala: INVALID_OPERATION (7504).');
    expect(roomAudioNotice('sala', '', 'pending', false)).not.toContain('micrófono');
    expect(roomAudioNotice(null, 'La llamada no respondió a tiempo', 'error', false)).toBe('Volviste al grupo principal. El audio y video no confirmó el regreso: La llamada no respondió a tiempo.');
    expect(roomAudioMutes('pending')).toBe(true);
    for (const code of ['disabled', 'no-host', 'not-open', 'error'] as const) expect(roomAudioMutes(code)).toBe(false);
  });
  it('dice qué corregir cuando las salas no están disponibles o falta la conexión del instructor', () => {
    expect(roomConnectionLabel(true, 'unavailable', 1, undefined, 'La cuenta de Zoom Video SDK no tiene habilitadas las subsesiones (SUBSESSION_ACCOUNT_DISABLE).')).toBe('Salas de audio y video no disponibles: La cuenta de Zoom Video SDK no tiene habilitadas las subsesiones (SUBSESSION_ACCOUNT_DISABLE).');
    expect(roomConnectionLabel(true, 'unavailable')).toBe('Gestiona las salas de audio y video desde los controles de la llamada.');
    expect(roomConnectionLabel(false)).toBe(ROOMS_NEED_CALL);
    expect(ROOMS_NEED_CALL).toContain('se abren desde tu conexión a la llamada');
  });
});
