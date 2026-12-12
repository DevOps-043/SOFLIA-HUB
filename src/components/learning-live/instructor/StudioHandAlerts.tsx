import { LiveIcon } from '../LiveIcon';
import { useStudioMediaRuntime } from './StudioMediaContext';

/** Manos levantadas sobre el escenario del instructor, con acción directa. */
export function StudioHandAlerts() {
  const calls = useStudioMediaRuntime()?.calls;
  const hands = calls?.hands ?? [];
  if (!calls || !hands.length) return null;
  const visible = hands.slice(-3);
  return <div className="studio-hand-alerts" role="group" aria-label="Manos levantadas">
    {visible.map(hand => <div className="studio-hand-alert" key={hand.key}>
      <LiveIcon name="hand" /><span><strong>{hand.name}</strong> levantó la mano</span>
      <button type="button" onClick={() => { calls.moderate({ action: 'ask-unmute', userId: hand.userId }); calls.lowerHand(hand); }}>Dar la palabra</button>
      <button type="button" aria-label={`Bajar la mano de ${hand.name}`} onClick={() => calls.lowerHand(hand)}><LiveIcon name="close" /></button>
    </div>)}
    {hands.length > visible.length && <small>+{hands.length - visible.length} más en Participantes</small>}
  </div>;
}
