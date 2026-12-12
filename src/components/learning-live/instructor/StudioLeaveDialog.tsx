import { useId } from 'react';
import { StudioDialog } from './StudioDialog';

/** Salir de la transmisión es explícito: volver o minimizar conservan la clase. */
export function StudioLeaveDialog({ onStay, onMinimize, onLeave }: { onStay: () => void; onMinimize?: () => void; onLeave: () => void }) {
  const description = useId();
  return <StudioDialog title="¿Salir de la transmisión?" icon="logout" closeLabel="Cerrar y seguir en la clase" descriptionId={description} className="studio-leave-dialog" onClose={onStay}>
    <p id={description} className="studio-muted">Tu grupo dejará de recibir tu audio, cámara y pantalla. La sesión sigue abierta en Academy y puedes volver a conectarte.{onMinimize ? ' Si solo necesitas usar otra parte de SofLIA, minimiza el aula y la clase continuará.' : ''}</p>
    <div className="studio-dialog-actions">
      <button type="button" onClick={onStay}>Seguir en la clase</button>
      {onMinimize && <button type="button" onClick={onMinimize}>Minimizar aula</button>}
      <button type="button" className="studio-danger-button" onClick={onLeave}>Salir de la transmisión</button>
    </div>
  </StudioDialog>;
}
