import { LiveIcon } from '../LiveIcon';
import { StudioDialog } from './StudioDialog';
import { useStudioMediaRuntime } from './StudioMediaContext';

/** Moderación audiovisual del instructor: manos levantadas y micrófonos del grupo. */
export function StudioCallParticipants({ onClose }: { onClose: () => void }) {
  const calls = useStudioMediaRuntime()?.calls;
  const hands = calls?.hands ?? [];
  const people = calls?.roster?.people ?? [];
  const audioPeople = people.filter(person => !person.host);
  return <StudioDialog title="Participantes de la llamada" icon="users" closeLabel="Cerrar participantes" className="studio-call-dialog" onClose={onClose}>
    {!calls?.available ? <p className="studio-muted">Los controles de audio y las manos levantadas están disponibles mientras la transmisión está conectada.</p> : <>
      <section className="studio-call-section" aria-labelledby="studio-call-hands">
        <h3 id="studio-call-hands"><LiveIcon name="hand" />Manos levantadas · {hands.length}</h3>
        {hands.length ? <ul className="studio-call-people studio-call-hand-list">{hands.map(hand => <li key={hand.key}>
          <span>{hand.name}</span>
          <small>{new Date(hand.raisedAt).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}</small>
          <button type="button" onClick={() => { calls.moderate({ action: 'ask-unmute', userId: hand.userId }); calls.lowerHand(hand); }}>Dar la palabra</button>
          <button type="button" onClick={() => calls.lowerHand(hand)}>Bajar mano</button>
        </li>)}</ul> : <p className="studio-muted">Nadie ha levantado la mano.</p>}
      </section>
      <section className="studio-call-section" aria-labelledby="studio-call-audio">
        <h3 id="studio-call-audio"><LiveIcon name="mic" />Audio del grupo</h3>
        <div className="studio-call-audio">
          <label><input type="checkbox" role="switch" checked={calls.roster?.allowUnmute ?? true} disabled={!calls.roster} onChange={event => calls.moderate({ action: 'allow-unmute', enabled: event.target.checked })} />Permitir que los participantes activen su micrófono</label>
          <button type="button" className="studio-danger-button" disabled={!audioPeople.length} onClick={() => calls.moderate({ action: 'mute-all' })}>Silenciar a todos</button>
        </div>
      </section>
      <section className="studio-call-section" aria-labelledby="studio-call-people">
        <h3 id="studio-call-people"><LiveIcon name="users" />En la llamada · {people.length}</h3>
        {people.length ? <ul className="studio-call-people">{people.map(person => {
          const speaking = person.audio && !person.muted;
          return <li key={person.userId}>
            <LiveIcon name={speaking ? 'mic' : 'micOff'} className={speaking ? 'is-live' : undefined} />
            <span>{person.name}</span>
            {person.host ? <small>Instructor</small> : speaking
              ? <button type="button" aria-label={`Silenciar a ${person.name}`} onClick={() => calls.moderate({ action: 'mute', userId: person.userId })}>Silenciar</button>
              : person.audio ? <button type="button" aria-label={`Pedir a ${person.name} que active su micrófono`} onClick={() => calls.moderate({ action: 'ask-unmute', userId: person.userId })}>Pedir micrófono</button>
                : <small>Sin audio</small>}
          </li>;
        })}</ul> : <p className="studio-muted">Aún no hay participantes conectados a la llamada.</p>}
      </section>
    </>}
  </StudioDialog>;
}
