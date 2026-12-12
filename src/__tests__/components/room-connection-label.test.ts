import { describe, expect, it } from 'vitest';
import { roomConnectionLabel } from '../../components/learning-live/rooms/room-model';

describe('estado audiovisual de las salas', () => {
  it('muestra el motivo de un fallo del proveedor en lugar de esperar indefinidamente', () => {
    expect(roomConnectionLabel(true, 'error', 0, undefined, 'Crear salas: exceed maximum size')).toBe('No se pudieron preparar las salas de audio y video: Crear salas: exceed maximum size');
    expect(roomConnectionLabel(true, 'error')).toBe('No se pudieron preparar las salas de audio y video.');
    expect(roomConnectionLabel(true, 'ready')).toBe('Audio y video de las salas preparados');
    expect(roomConnectionLabel(false, 'error', 0, undefined, 'x')).toContain('Conecta la sesión');
  });
});
