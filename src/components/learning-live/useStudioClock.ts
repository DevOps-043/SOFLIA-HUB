import { useEffect, useRef, useState } from 'react';
import type { StudioSnapshot } from '../../shared/live-studio.contract';

type Clock = StudioSnapshot['state']['clock'];
const ALARM_PREFERENCE = 'soflia.live.clock-alarm';

export const formatClock = (seconds: number) => `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;

/** Tiempo visible derivado de la hora del servidor; no escribe en Learning cada segundo. */
export function useStudioClockTime(clock: Clock, serverTime: string, fallbackSeconds = 0) {
  // La muestra se descarta cuando llega otra hora de servidor; así no se fija estado dentro del efecto.
  const [sample, setSample] = useState<{ serverTime: string; now: number } | null>(null);
  const serverNow = sample?.serverTime === serverTime ? sample.now : Date.parse(serverTime);
  useEffect(() => {
    if (!clock?.running) return;
    const base = Date.parse(serverTime); const start = performance.now();
    const timer = window.setInterval(() => setSample({ serverTime, now: base + performance.now() - start }), 250);
    return () => window.clearInterval(timer);
  }, [clock?.running, serverTime]);
  const elapsed = clock?.running ? Math.max(0, Math.floor((serverNow - Date.parse(clock.updated_at)) / 1000)) : 0;
  const seconds = clock ? clock.mode === 'timer' ? Math.max(0, clock.seconds - elapsed) : clock.seconds + elapsed : fallbackSeconds;
  const finished = !!clock && clock.mode === 'timer' && clock.running && seconds === 0;
  // Quien entra cuando el tiempo ya terminó no debe escuchar una alarma atrasada.
  const recent = finished && serverNow - (Date.parse(clock.updated_at) + clock.seconds * 1000) < 6000;
  return { seconds, finished, recent };
}

/** Preferencia local del instructor; si el almacenamiento falla se conserva el sonido activo. */
export function readAlarmPreference() {
  try { return window.localStorage.getItem(ALARM_PREFERENCE) !== 'off'; } catch { return true; }
}
export function writeAlarmPreference(enabled: boolean) {
  try { window.localStorage.setItem(ALARM_PREFERENCE, enabled ? 'on' : 'off'); } catch { /* preferencia efímera */ }
}

/** Tres pulsos breves sintetizados localmente; no usa archivos ni captura audio. */
export function playStudioAlarm() {
  const AudioContextClass = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return;
  try {
    const context = new AudioContextClass();
    const start = context.currentTime + .05;
    for (let index = 0; index < 3; index += 1) {
      const at = start + index * .32;
      const oscillator = context.createOscillator(); const gain = context.createGain();
      oscillator.type = 'sine'; oscillator.frequency.setValueAtTime(index === 2 ? 1046 : 880, at);
      gain.gain.setValueAtTime(0.0001, at); gain.gain.exponentialRampToValueAtTime(.22, at + .02); gain.gain.exponentialRampToValueAtTime(0.0001, at + .26);
      oscillator.connect(gain).connect(context.destination); oscillator.start(at); oscillator.stop(at + .28);
    }
    window.setTimeout(() => void context.close().catch(() => undefined), 1400);
  } catch { /* el sonido es auxiliar; el aviso visual permanece */ }
}

/** Suena una sola vez por ejecución del temporizador (identificada por su última actualización). */
export function useClockAlarm(clock: Clock, finished: boolean, recent: boolean, enabled: boolean) {
  const played = useRef<string | null>(null);
  useEffect(() => {
    if (!clock || !finished || played.current === clock.updated_at) return;
    played.current = clock.updated_at;
    if (enabled && recent) playStudioAlarm();
  }, [clock, finished, recent, enabled]);
}
