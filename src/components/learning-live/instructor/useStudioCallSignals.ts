import { useCallback, useEffect, useRef, useState } from 'react';
import type { StudioAudioModeration, StudioAudioNotice, StudioCallCommand, StudioCallRoster, StudioCallSignalRequest, StudioReceivedSignal } from '../../../shared/studio-call';
import type { studioReactionSchema } from '../../../shared/live-studio.contract';
import type { z } from 'zod';

export type StudioRaisedHand = { key: string; userId: number; name: string; raisedAt: number };
export type StudioCallReaction = { id: string; emoji: z.infer<typeof studioReactionSchema>; author: string; userKey: string; roomId: string | null; at: number };
const REACTION_MS = 5000;

/**
 * Estado efímero de la llamada: manos levantadas, reacciones inmediatas y
 * moderación de audio. Solo existe mientras la llamada está conectada.
 */
export function useStudioCallSignals({ command, connected, canManage, available, onSync }: {
  command: (type: StudioCallCommand, detail?: unknown) => void;
  /** Otro participante cambió el estado académico: releerlo sin esperar al sondeo. */
  onSync?: () => void;
  connected: boolean;
  canManage: boolean;
  /** El canal de comandos solo existe con Video SDK. */
  available: boolean;
}) {
  const [hands, setHands] = useState<StudioRaisedHand[]>([]);
  const [reactions, setReactions] = useState<StudioCallReaction[]>([]);
  const [roster, setRoster] = useState<StudioCallRoster | null>(null);
  const [handRaised, setHandRaised] = useState(false);
  const [audioNotice, setAudioNotice] = useState<StudioAudioNotice | 'hand-lowered' | 'signal-error' | null>(null);
  const ownHand = useRef(false);
  const syncRef = useRef(onSync);
  useEffect(() => { syncRef.current = onSync; }, [onSync]);
  // Evita repetir una reacción cuando Learning confirma la misma después.
  const shown = useRef(new Set<string>());
  const remember = useCallback((id: string) => { shown.current.add(id); if (shown.current.size > 200) shown.current.delete(shown.current.values().next().value!); }, []);
  const enabled = connected && available;
  const send = useCallback((request: StudioCallSignalRequest) => { command('signal', request); }, [command]);

  const [wasEnabled, setWasEnabled] = useState(enabled);
  if (wasEnabled !== enabled) {
    setWasEnabled(enabled);
    // Al desconectar no se conservan manos ni reacciones de otra llamada.
    if (!enabled) { setHands([]); setReactions([]); setRoster(null); }
  }
  useEffect(() => {
    if (!enabled) return;
    // El instructor recupera las manos levantadas antes de su llegada; el participante
    // vuelve a anunciar la suya tras reconectar.
    if (canManage) send({ signal: { kind: 'hand-sync', id: crypto.randomUUID() } });
    else if (ownHand.current) send({ signal: { kind: 'hand', id: crypto.randomUUID(), raised: true } });
  }, [enabled, canManage, send]);
  useEffect(() => {
    if (!reactions.length) return;
    const next = Math.min(...reactions.map(reaction => reaction.at)) + REACTION_MS - Date.now();
    const timer = window.setTimeout(() => setReactions(previous => previous.filter(reaction => Date.now() - reaction.at < REACTION_MS)), Math.max(50, next));
    return () => window.clearTimeout(timer);
  }, [reactions]);

  const onSignal = useCallback(({ signal, sender }: StudioReceivedSignal) => {
    const key = sender.userKey || `zoom:${sender.userId}`;
    if (signal.kind === 'hand' && canManage) {
      setHands(previous => signal.raised
        ? previous.some(hand => hand.key === key) ? previous : [...previous, { key, userId: sender.userId, name: sender.name, raisedAt: Date.now() }]
        : previous.filter(hand => hand.key !== key));
    } else if (signal.kind === 'reaction') {
      remember(signal.id);
      setReactions(previous => previous.some(reaction => reaction.id === signal.id) ? previous
        : [...previous.slice(-23), { id: signal.id, emoji: signal.emoji, author: sender.name, userKey: sender.userKey, roomId: signal.room_id, at: Date.now() }]);
    } else if (signal.kind === 'lower-hand' && !canManage && ownHand.current) {
      ownHand.current = false; setHandRaised(false);
      // Dar la palabra también baja la mano: la solicitud de micrófono prevalece.
      setAudioNotice(previous => previous === 'unmute-request' ? previous : 'hand-lowered');
    } else if (signal.kind === 'hand-sync' && !canManage && ownHand.current) {
      send({ signal: { kind: 'hand', id: crypto.randomUUID(), raised: true }, to: sender.userId });
    } else if (signal.kind === 'sync') syncRef.current?.();
  }, [canManage, send, remember]);
  const onRoster = useCallback((next: StudioCallRoster) => {
    setRoster(next);
    // Una persona que abandona la llamada deja de tener la mano levantada.
    const present = new Set(next.people.map(person => person.userId));
    setHands(previous => previous.some(hand => !present.has(hand.userId)) ? previous.filter(hand => present.has(hand.userId)) : previous);
  }, []);

  return {
    available: enabled,
    hands, reactions, roster, handRaised, audioNotice,
    clearAudioNotice: () => setAudioNotice(null),
    reactionShown: (id: string) => shown.current.has(id),
    onSignal, onRoster,
    onAudioNotice: setAudioNotice,
    onSignalError: () => setAudioNotice('signal-error'),
    raiseHand(raised: boolean) {
      if (!enabled) return false;
      ownHand.current = raised; setHandRaised(raised);
      send({ signal: { kind: 'hand', id: crypto.randomUUID(), raised } });
      return true;
    },
    lowerHand(hand: StudioRaisedHand) {
      setHands(previous => previous.filter(item => item.key !== hand.key));
      if (enabled) send({ signal: { kind: 'lower-hand', id: crypto.randomUUID() }, to: hand.userId });
    },
    /** Anuncia la reacción en la llamada y la muestra localmente sin esperar a Learning. */
    sendReaction(reaction: Omit<StudioCallReaction, 'at' | 'userKey'>) {
      remember(reaction.id);
      setReactions(previous => [...previous.slice(-23), { ...reaction, userKey: '', at: Date.now() }]);
      if (enabled) send({ signal: { kind: 'reaction', id: reaction.id, emoji: reaction.emoji, room_id: reaction.roomId } });
    },
    moderate(action: StudioAudioModeration) { if (enabled && canManage) command('moderate', action); },
    /** Avisa a la llamada de un cambio confirmado por Learning; nunca transporta su contenido. */
    broadcastSync() { if (enabled) send({ signal: { kind: 'sync', id: crypto.randomUUID() } }); },
  };
}
export type StudioCallSignals = ReturnType<typeof useStudioCallSignals>;
