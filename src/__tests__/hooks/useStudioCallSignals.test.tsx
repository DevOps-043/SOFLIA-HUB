import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStudioCallSignals } from '../../components/learning-live/instructor/useStudioCallSignals';

const ID = '00000000-0000-4000-8000-000000000201';
const ana = { userId: 7, userKey: 'ana', name: 'Ana', host: false };
const host = { userId: 1, userKey: 'ins', name: 'Instructora', host: true };
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('manos y reacciones de la llamada', () => {
  it('el instructor recupera manos al conectar, las lista y las baja', () => {
    const command = vi.fn();
    const { result } = renderHook(() => useStudioCallSignals({ command, connected: true, canManage: true, available: true }));
    expect(command).toHaveBeenCalledWith('signal', { signal: { kind: 'hand-sync', id: expect.any(String) } });
    act(() => result.current.onSignal({ signal: { kind: 'hand', id: ID, raised: true }, sender: ana }));
    act(() => result.current.onSignal({ signal: { kind: 'hand', id: ID, raised: true }, sender: ana }));
    expect(result.current.hands).toEqual([expect.objectContaining({ key: 'ana', userId: 7, name: 'Ana' })]);
    act(() => result.current.lowerHand(result.current.hands[0]));
    expect(result.current.hands).toEqual([]);
    expect(command).toHaveBeenLastCalledWith('signal', { signal: { kind: 'lower-hand', id: expect.any(String) }, to: 7 });
  });
  it('retira la mano de quien abandona la llamada y limpia todo al desconectar', () => {
    let connected = true;
    const { result, rerender } = renderHook(() => useStudioCallSignals({ command: vi.fn(), connected, canManage: true, available: true }));
    act(() => result.current.onSignal({ signal: { kind: 'hand', id: ID, raised: true }, sender: ana }));
    act(() => result.current.onRoster({ allowUnmute: true, people: [] }));
    expect(result.current.hands).toEqual([]);
    act(() => result.current.onSignal({ signal: { kind: 'hand', id: ID, raised: true }, sender: ana }));
    connected = false; rerender();
    expect(result.current.hands).toEqual([]); expect(result.current.available).toBe(false);
  });
  it('el participante levanta la mano, la reanuncia al instructor y acepta que la baje', () => {
    const command = vi.fn();
    const { result } = renderHook(() => useStudioCallSignals({ command, connected: true, canManage: false, available: true }));
    act(() => { result.current.raiseHand(true); });
    expect(result.current.handRaised).toBe(true);
    expect(command).toHaveBeenLastCalledWith('signal', { signal: { kind: 'hand', id: expect.any(String), raised: true } });
    act(() => result.current.onSignal({ signal: { kind: 'hand-sync', id: ID }, sender: host }));
    expect(command).toHaveBeenLastCalledWith('signal', { signal: { kind: 'hand', id: expect.any(String), raised: true }, to: 1 });
    act(() => result.current.onAudioNotice('unmute-request'));
    act(() => result.current.onSignal({ signal: { kind: 'lower-hand', id: ID }, sender: host }));
    expect(result.current.handRaised).toBe(false);
    expect(result.current.audioNotice).toBe('unmute-request');
  });
  it('relee el estado al recibir un aviso y lo anuncia tras un cambio propio', () => {
    const command = vi.fn(), onSync = vi.fn();
    const { result } = renderHook(() => useStudioCallSignals({ command, connected: true, canManage: false, available: true, onSync }));
    act(() => result.current.onSignal({ signal: { kind: 'sync', id: ID }, sender: ana }));
    expect(onSync).toHaveBeenCalledOnce();
    act(() => result.current.broadcastSync());
    expect(command).toHaveBeenLastCalledWith('signal', { signal: { kind: 'sync', id: expect.any(String) } });
  });
  it('sin transmisión no simula una mano levantada', () => {
    const command = vi.fn();
    const { result } = renderHook(() => useStudioCallSignals({ command, connected: false, canManage: false, available: true }));
    let sent = true;
    act(() => { sent = result.current.raiseHand(true); });
    expect(sent).toBe(false); expect(result.current.handRaised).toBe(false); expect(command).not.toHaveBeenCalled();
  });
  it('muestra reacciones al instante, sin duplicar la confirmación académica, y las retira a los 5 s', () => {
    const command = vi.fn();
    const { result } = renderHook(() => useStudioCallSignals({ command, connected: true, canManage: true, available: true }));
    act(() => result.current.onSignal({ signal: { kind: 'reaction', id: ID, emoji: '🎉', room_id: null }, sender: ana }));
    act(() => result.current.onSignal({ signal: { kind: 'reaction', id: ID, emoji: '🎉', room_id: null }, sender: ana }));
    expect(result.current.reactions).toEqual([expect.objectContaining({ id: ID, emoji: '🎉', author: 'Ana', userKey: 'ana' })]);
    expect(result.current.reactionShown(ID)).toBe(true);
    act(() => { vi.advanceTimersByTime(5100); });
    expect(result.current.reactions).toEqual([]);
    expect(result.current.reactionShown(ID)).toBe(true);
  });
});
