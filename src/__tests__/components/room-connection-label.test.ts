import { describe, expect, it } from 'vitest';
import { roomAudioNotice, roomConnectionLabel } from '../../components/learning-live/rooms/room-model';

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
  it('avisa sin bloquear cuando la sala académica cambió y el audio y video no', () => {
    const notice = roomAudioNotice('sala', 'Las salas de audio y video aún no están abiertas.', true);
    expect(notice).toContain('Entraste a la sala');
    expect(notice).toContain('aún no está disponible: Las salas de audio y video aún no están abiertas.');
    expect(notice).toContain('con el micrófono silenciado');
    expect(roomAudioNotice('sala', '', false)).not.toContain('micrófono');
    expect(roomAudioNotice(null, 'La llamada no respondió a tiempo', false)).toBe('Volviste al grupo principal. El audio y video no confirmó el regreso: La llamada no respondió a tiempo.');
  });
});
