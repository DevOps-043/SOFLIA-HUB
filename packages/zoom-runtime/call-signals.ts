import type { ZoomVideo } from './video-client';
import { studioAudioModerationSchema, studioCallSignalRequestSchema, studioCallSignalSchema, type StudioCallRoster, type StudioCallSignal } from '../../src/shared/studio-call';

type Client = ReturnType<typeof ZoomVideo.createClient>;
type Stream = ReturnType<Client['getMediaStream']>;
type Emit = (type: string, detail?: unknown) => void;
type Checked = (result: unknown) => Promise<void>;

const MAX_SIGNAL_TEXT = 512;
const SEND_ATTEMPTS = 4, SEND_RETRY_MS = 750;
/** Solo el anfitrión o gestor puede ordenar a otros participantes. */
const HOST_SIGNALS = new Set<StudioCallSignal['kind']>(['lower-hand', 'hand-sync']);

/**
 * Canal efímero de la llamada: manos levantadas, reacciones inmediatas y
 * moderación de audio. El estado académico sigue en Learning.
 */
export function callSignals(client: Client, emit: Emit, checked: Checked, presentation: 'instructor' | 'participant') {
  const instructor = presentation === 'instructor';
  let stream: Stream | undefined;
  let rosterTimer: ReturnType<typeof setTimeout> | undefined;
  let disposed = false;
  const lastReaction = new Map<string, number>();

  function isModerator(userId?: number) {
    const user = userId === undefined ? client.getCurrentUserInfo() : client.getUser?.(userId);
    return !!user && (!!user.isHost || !!user.isManager);
  }
  function person(userId: number, userKey: string | undefined, name: string | undefined) {
    const user = client.getUser?.(userId);
    return { userId, userKey: (userKey || user?.userKey || '').slice(0, 128), name: (name || user?.displayName || 'Participante').slice(0, 160), host: !!user && (!!user.isHost || !!user.isManager) };
  }
  function roster(): StudioCallRoster {
    const self = client.getCurrentUserInfo()?.userId;
    let allowUnmute = true;
    try { allowUnmute = stream?.isAllowAudioUnmutedBySelf?.() ?? true; } catch { /* Versiones sin la política conservan el valor permisivo. */ }
    const people = [...new Map(client.getAllUser().map(user => [user.userId, user])).values()]
      .filter(user => user.userId !== self && !user.subsessionId)
      .slice(0, 500)
      .map(user => ({ userId: user.userId, userKey: (user.userKey ?? '').slice(0, 128), name: (user.displayName || 'Participante').slice(0, 160), host: !!user.isHost || !!user.isManager, audio: !!user.audio, muted: user.muted !== false, video: !!user.bVideoOn }));
    return { allowUnmute, people };
  }
  function publishRoster() {
    if (!instructor || disposed) return;
    clearTimeout(rosterTimer);
    // Agrupa ráfagas de eventos del proveedor en una sola publicación.
    rosterTimer = setTimeout(() => { if (!disposed && stream) emit('call-roster', roster()); }, 150);
  }
  function receive(payload: { senderId: string | number; senderName?: string; senderUserKey?: string; text: string }) {
    if (disposed || typeof payload?.text !== 'string' || payload.text.length > MAX_SIGNAL_TEXT) return;
    let parsed: ReturnType<typeof studioCallSignalSchema.safeParse>;
    try { parsed = studioCallSignalSchema.safeParse(JSON.parse(payload.text)); } catch { return; }
    if (!parsed.success) return;
    const signal = parsed.data;
    const senderId = Number(payload.senderId);
    if (!Number.isInteger(senderId) || senderId < 0 || senderId === client.getCurrentUserInfo()?.userId) return;
    if (HOST_SIGNALS.has(signal.kind) && !isModerator(senderId)) return;
    // Los participantes no necesitan conocer las manos levantadas de otros.
    if (signal.kind === 'hand' && !instructor) return;
    if (signal.kind === 'reaction' || signal.kind === 'sync') {
      const key = `${signal.kind}:${senderId}`, now = Date.now(), previous = lastReaction.get(key) ?? 0;
      if (now - previous < (signal.kind === 'sync' ? 250 : 900)) return;
      lastReaction.set(key, now);
    }
    emit('call-signal', { signal, sender: person(senderId, payload.senderUserKey, payload.senderName) });
  }
  async function send(detail: unknown) {
    const request = studioCallSignalRequestSchema.parse(detail);
    if (HOST_SIGNALS.has(request.signal.kind) && !isModerator()) throw new Error('Solo el instructor puede enviar esta señal.');
    const commands = client.getCommandClient?.();
    if (!commands) throw new Error('Canal de comandos no disponible.');
    const text = JSON.stringify(request.signal);
    // El canal de comandos se conecta después de ingresar: reintenta brevemente.
    for (let attempt = 0; ; attempt++) {
      try { await checked(request.to ? commands.send(text, request.to) : commands.send(text)); return; }
      catch (error) { if (disposed || attempt >= SEND_ATTEMPTS - 1) throw error; }
      await new Promise(resolve => setTimeout(resolve, SEND_RETRY_MS));
    }
  }
  async function moderate(detail: unknown) {
    if (!instructor || !stream || !isModerator()) throw new Error('Moderación no autorizada.');
    const action = studioAudioModerationSchema.parse(detail);
    if (action.action === 'mute') await checked(stream.muteAudio(action.userId));
    else if (action.action === 'ask-unmute') await checked(stream.unmuteAudio(action.userId));
    else if (action.action === 'mute-all') await checked(stream.muteAllAudio());
    else await checked(stream.allowAudioUnmutedBySelf(action.enabled));
    publishRoster();
  }
  /** El participante intenta activar el micrófono; informa si el instructor lo bloqueó. */
  function unmuteBlocked() {
    if (instructor) return false;
    try { if (stream?.isAllowAudioUnmutedBySelf?.() === false) { emit('audio-notice', 'mic-locked'); return true; } }
    catch { /* Sin la política el proveedor decide al activar. */ }
    return false;
  }

  // Se suscribe tras ingresar: antes no hay mensajes ni lista que publicar.
  function listen() {
    client.on('command-channel-message', receive);
    for (const name of ['user-added', 'user-updated', 'user-removed', 'current-audio-change'] as const) client.on(name, publishRoster);
    client.on('host-ask-unmute-audio', () => { if (!instructor && !disposed) emit('audio-notice', 'unmute-request'); });
    client.on('current-audio-change', (payload: { action?: string; source?: string }) => {
      if (instructor || disposed || payload?.action !== 'muted') return;
      if (typeof payload.source === 'string' && payload.source.startsWith('passive')) emit('audio-notice', 'muted-by-host');
    });
  }

  return {
    ready(next: Stream) { if (!stream) listen(); stream = next; publishRoster(); },
    send, moderate, unmuteBlocked, publishRoster,
    dispose() { disposed = true; clearTimeout(rosterTimer); lastReaction.clear(); },
  };
}
