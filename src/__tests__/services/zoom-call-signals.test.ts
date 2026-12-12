import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { callSignals } from '../../../packages/zoom-runtime/call-signals';

const HAND = '00000000-0000-4000-8000-000000000101';
type Handler = (payload?: unknown) => void;
function setup(presentation: 'instructor' | 'participant', users: Record<number, { isHost?: boolean; isManager?: boolean; userKey?: string; displayName?: string }> = {}) {
  const handlers = new Map<string, Handler[]>();
  const send = vi.fn().mockResolvedValue({});
  const stream = { muteAudio: vi.fn().mockResolvedValue(''), unmuteAudio: vi.fn().mockResolvedValue(''), muteAllAudio: vi.fn().mockResolvedValue(''), allowAudioUnmutedBySelf: vi.fn().mockResolvedValue(''), isAllowAudioUnmutedBySelf: vi.fn().mockReturnValue(true) };
  const self = presentation === 'instructor' ? { userId: 1, isHost: true } : { userId: 2, isHost: false };
  const client = {
    on: vi.fn((name: string, handler: Handler) => handlers.set(name, [...handlers.get(name) ?? [], handler])),
    getCurrentUserInfo: () => self,
    getUser: (id: number) => users[id] ? { userId: id, ...users[id] } : undefined,
    getAllUser: () => [{ userId: 1, displayName: 'Instructora', isHost: true, audio: 'computer', muted: false, bVideoOn: true, userKey: 'ins' }, { userId: 7, displayName: 'Ana', audio: 'computer', muted: true, bVideoOn: false, userKey: 'ana' }],
    getCommandClient: () => ({ send }),
  };
  const emit = vi.fn();
  const checked = async (value: unknown) => { await value; };
  const signals = callSignals(client as never, emit, checked, presentation);
  signals.ready(stream as never);
  const fire = (name: string, payload?: unknown) => handlers.get(name)?.forEach(handler => handler(payload));
  return { signals, emit, send, stream, fire };
}
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('señales efímeras de la llamada', () => {
  it('entrega al instructor manos levantadas con la identidad firmada del remitente', () => {
    const { emit, fire } = setup('instructor', { 7: { userKey: 'ana', displayName: 'Ana' } });
    fire('command-channel-message', { senderId: '7', senderName: 'Ana', senderUserKey: 'ana', text: JSON.stringify({ kind: 'hand', id: HAND, raised: true }) });
    expect(emit).toHaveBeenCalledWith('call-signal', { signal: { kind: 'hand', id: HAND, raised: true }, sender: { userId: 7, userKey: 'ana', name: 'Ana', host: false } });
  });
  it('descarta mensajes inválidos, propios y órdenes de quien no es anfitrión', () => {
    const { emit, fire } = setup('participant', { 3: { displayName: 'Otro alumno' }, 1: { isHost: true } });
    fire('command-channel-message', { senderId: '3', text: '{"kind":"lower-hand","id":"' + HAND + '"}' });
    fire('command-channel-message', { senderId: '3', text: 'no es json' });
    fire('command-channel-message', { senderId: '2', text: JSON.stringify({ kind: 'reaction', id: HAND, emoji: '👏', room_id: null }) });
    fire('command-channel-message', { senderId: '3', text: JSON.stringify({ kind: 'hand', id: HAND, raised: true }) });
    expect(emit).not.toHaveBeenCalledWith('call-signal', expect.anything());
    fire('command-channel-message', { senderId: '1', text: JSON.stringify({ kind: 'lower-hand', id: HAND }) });
    expect(emit).toHaveBeenCalledWith('call-signal', expect.objectContaining({ signal: { kind: 'lower-hand', id: HAND } }));
  });
  it('limita reacciones repetidas del mismo remitente', () => {
    const { emit, fire } = setup('instructor', { 7: {} });
    const reaction = (id: string) => fire('command-channel-message', { senderId: 7, text: JSON.stringify({ kind: 'reaction', id, emoji: '🎉', room_id: null }) });
    reaction(HAND); reaction('00000000-0000-4000-8000-000000000102');
    expect(emit.mock.calls.filter(([type]) => type === 'call-signal')).toHaveLength(1);
    vi.advanceTimersByTime(1000); reaction('00000000-0000-4000-8000-000000000103');
    expect(emit.mock.calls.filter(([type]) => type === 'call-signal')).toHaveLength(2);
  });
  it('envía señales validadas y reserva bajar manos al anfitrión', async () => {
    const instructor = setup('instructor');
    await instructor.signals.send({ signal: { kind: 'lower-hand', id: HAND }, to: 7 });
    expect(instructor.send).toHaveBeenCalledWith(JSON.stringify({ kind: 'lower-hand', id: HAND }), 7);
    const participant = setup('participant');
    await expect(participant.signals.send({ signal: { kind: 'hand-sync', id: HAND } })).rejects.toThrow();
    await expect(participant.signals.send({ signal: { kind: 'hand', id: 'no-uuid', raised: true } })).rejects.toThrow();
    await participant.signals.send({ signal: { kind: 'hand', id: HAND, raised: true } });
    expect(participant.send).toHaveBeenCalledWith(JSON.stringify({ kind: 'hand', id: HAND, raised: true }));
  });
  it('reintenta mientras el canal de comandos termina de conectarse', async () => {
    const { signals, send } = setup('participant');
    send.mockReset().mockRejectedValueOnce(new Error('Canal sin conectar')).mockResolvedValueOnce({ senderId: 2, text: '', timestamp: 1 });
    const sent = signals.send({ signal: { kind: 'hand', id: HAND, raised: true } });
    await vi.advanceTimersByTimeAsync(800);
    await expect(sent).resolves.toBeUndefined();
    expect(send).toHaveBeenCalledTimes(2);
  });
  it('reenvía avisos de cambio a ambos roles con un límite por remitente', async () => {
    const { emit, fire } = setup('participant', { 3: {} });
    const sync = (id: string) => fire('command-channel-message', { senderId: 3, text: JSON.stringify({ kind: 'sync', id }) });
    sync(HAND); sync('00000000-0000-4000-8000-000000000104');
    expect(emit.mock.calls.filter(([type]) => type === 'call-signal')).toHaveLength(1);
    vi.advanceTimersByTime(300); sync('00000000-0000-4000-8000-000000000105');
    expect(emit.mock.calls.filter(([type]) => type === 'call-signal')).toHaveLength(2);
  });
  it('modera el audio del grupo y publica la lista sin incluir al instructor', async () => {
    const { signals, stream, emit } = setup('instructor');
    await signals.moderate({ action: 'mute', userId: 7 });
    await signals.moderate({ action: 'mute-all' });
    await signals.moderate({ action: 'allow-unmute', enabled: false });
    await signals.moderate({ action: 'ask-unmute', userId: 7 });
    expect(stream.muteAudio).toHaveBeenCalledWith(7); expect(stream.muteAllAudio).toHaveBeenCalledOnce();
    expect(stream.allowAudioUnmutedBySelf).toHaveBeenCalledWith(false); expect(stream.unmuteAudio).toHaveBeenCalledWith(7);
    vi.advanceTimersByTime(200);
    expect(emit).toHaveBeenCalledWith('call-roster', { allowUnmute: true, people: [{ userId: 7, userKey: 'ana', name: 'Ana', host: false, audio: true, muted: true, video: false }] });
  });
  it('impide que el participante modere y le avisa de las decisiones del instructor', async () => {
    const { signals, stream, emit, fire } = setup('participant');
    await expect(signals.moderate({ action: 'mute-all' })).rejects.toThrow();
    stream.isAllowAudioUnmutedBySelf.mockReturnValue(false);
    expect(signals.unmuteBlocked()).toBe(true);
    fire('host-ask-unmute-audio');
    fire('current-audio-change', { action: 'muted', source: 'passive(mute all)' });
    expect(emit.mock.calls.filter(([type]) => type === 'audio-notice').map(([, notice]) => notice)).toEqual(['mic-locked', 'unmute-request', 'muted-by-host']);
  });
});
