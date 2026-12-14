import type { PreparationDelivery } from '../../shared/preparation-delivery.contract';
import { LiveIcon } from './LiveIcon';

/**
 * El acuse de preparación ya no se resume en la caja de herramientas (revisiones y fecha
 * de carga). Solo se avisa cuando falta la preparación o no se pudo comprobar, porque
 * esos casos requieren una acción del instructor.
 */
const ALERTS: Partial<Record<PreparationDelivery['status'], string>> = {
  missing: 'No se encontró la preparación de esta sesión. Actualiza antes de continuar y solicita revisión si persiste. No programes otra reunión.',
  unavailable: 'No se pudo comprobar la preparación automática. Actualiza para reintentar.',
};

export function PreparationDeliveryNotice({ delivery, refresh }: { delivery?: PreparationDelivery; refresh: () => void }) {
  const message = delivery ? ALERTS[delivery.status] : undefined;
  if (!message) return null;
  return <div className="studio-preparation-alert">
    <LiveIcon name="file" />
    <p role="alert">{message}</p>
    <button type="button" onClick={refresh}><LiveIcon name="refresh" />Actualizar preparación</button>
  </div>;
}
