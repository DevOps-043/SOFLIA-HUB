import { useState } from 'react';
import { useStudioRuntime } from './StudioRuntimeContext';
import { StudioNumberField } from './StudioNumberField';
import { LiveIcon } from '../LiveIcon';
import { formatClock, readAlarmPreference, useClockAlarm, useStudioClockTime, writeAlarmPreference } from '../useStudioClock';

/** Resumen para el encabezado plegable del reloj; se actualiza sin redibujar la caja completa. */
export function StudioClockStatus() {
  const runtime = useStudioRuntime()!;
  const clock = runtime.snapshot.state.clock;
  const { seconds, finished } = useStudioClockTime(clock, runtime.snapshot.server_time);
  if (!clock) return <span className="studio-clock-status">Sin iniciar</span>;
  if (finished) return <span className="studio-clock-status is-finished">Terminado</span>;
  return <span className="studio-clock-status">{formatClock(seconds)}{clock.running ? '' : ' · en pausa'}</span>;
}

export function StudioLiveClock({ compact = false }: { compact?: boolean }) {
  const runtime = useStudioRuntime()!;
  const clock = runtime.snapshot.state.clock;
  const manage = runtime.snapshot.can_manage;
  const [minutes, setMinutes] = useState(5);
  const [ownAlarm, setOwnAlarm] = useState(readAlarmPreference);
  const { seconds, finished, recent } = useStudioClockTime(clock, runtime.snapshot.server_time, minutes * 60);
  // El instructor decide localmente; el participante solo escucha si el instructor lo habilitó.
  useClockAlarm(clock, finished, recent, manage ? ownAlarm : !!clock?.alarm);
  const groupAlarm = !!clock?.alarm;
  function update(mode: 'timer' | 'stopwatch', value: number, running: boolean, alarm = groupAlarm) {
    // `alarm` se omite cuando está apagado para conservar compatibilidad con servidores anteriores.
    void runtime.send({ type: 'clock', clock: { mode, seconds: Math.min(86400, value), running, ...(alarm ? { alarm: true } : {}) } });
  }
  if (compact) {
    if (!clock) return null;
    const urgent = clock.mode === 'timer' && clock.running && seconds > 0 && seconds <= 60;
    return <span className={`participant-clock${finished ? ' is-finished' : urgent ? ' is-urgent' : ''}${clock.running ? ' is-running' : ''}`} role="timer" aria-live={finished ? 'assertive' : 'off'} aria-label={finished ? 'Tiempo terminado' : `Tiempo de actividad ${formatClock(seconds)}`}>
      <LiveIcon name="clock" />
      <span className="participant-clock-label">{finished ? '¡Tiempo terminado!' : clock.mode === 'timer' ? clock.running ? 'Tiempo restante' : 'Temporizador en pausa' : 'Tiempo transcurrido'}</span>
      <output>{formatClock(seconds)}</output>
    </span>;
  }
  return <section className={`studio-clock${finished ? ' is-finished' : ''}`} aria-label="Reloj sincronizado">
    <div className="studio-small-tabs"><button disabled={!manage || runtime.busy} aria-pressed={!clock || clock.mode === 'timer'} onClick={() => update('timer', minutes * 60, false)}>Temporizador</button><button disabled={!manage || runtime.busy} aria-pressed={clock?.mode === 'stopwatch'} onClick={() => update('stopwatch', 0, false)}>Cronómetro</button></div>
    <div className="studio-clock-controls"><output aria-label="Tiempo de actividad">{formatClock(seconds)}</output>{manage && <><button className="studio-icon-button" aria-label={clock?.running && !finished ? 'Pausar reloj' : 'Iniciar reloj'} disabled={runtime.busy || clock?.mode === 'timer' && seconds === 0} onClick={() => update(clock?.mode ?? 'timer', seconds, !clock?.running)}><LiveIcon name={clock?.running && !finished ? 'pause' : 'play'} /></button><button className="studio-icon-button" aria-label="Reiniciar reloj" disabled={runtime.busy} onClick={() => update(clock?.mode ?? 'timer', clock?.mode === 'stopwatch' ? 0 : minutes * 60, false)}><LiveIcon name="refresh" /></button></>}</div>
    {finished && <p className="studio-clock-finished" role="status"><LiveIcon name="clock" />Tiempo terminado</p>}
    {manage && (!clock || clock.mode === 'timer') && <StudioNumberField label="Duración en minutos" min={1} max={180} compact value={minutes} onChange={setMinutes} disabled={clock?.running} />}
    {manage && <div className="studio-clock-alarms">
      <label><input type="checkbox" checked={ownAlarm} onChange={(event) => { setOwnAlarm(event.target.checked); writeAlarmPreference(event.target.checked); }} />Sonido al terminar</label>
      <label title="Los participantes escucharán un aviso breve cuando el temporizador llegue a cero."><input type="checkbox" checked={groupAlarm} disabled={runtime.busy} onChange={(event) => update(clock?.mode ?? 'timer', clock ? seconds : minutes * 60, !!clock?.running && !finished, event.target.checked)} />Sonido también para participantes</label>
    </div>}
    <small>Reloj sincronizado con Learning</small>
  </section>;
}
