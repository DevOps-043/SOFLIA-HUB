import { LiveIcon } from '../LiveIcon';
import { useStudioMediaRuntime } from '../instructor/StudioMediaContext';
import './room-audio-banner.css';

/**
 * Aviso compacto cuando la sala académica cambió y el audio y video no la siguió.
 * `overlay` flota en la parte superior del escenario; `inline` ocupa su lugar en paneles y diálogos.
 */
export function RoomAudioBanner({ variant = 'inline' }: { variant?: 'overlay' | 'inline' }) {
  const media = useStudioMediaRuntime();
  if (!media?.roomNotice) return null;
  return <div className={`room-audio-banner is-${variant}`} role="status">
    <span className="room-audio-banner-icon" aria-hidden="true"><LiveIcon name="video" /></span>
    <p>{media.roomNotice}</p>
    <div className="room-audio-banner-actions">
      {media.retryRoomAudio && <button type="button" className="room-audio-banner-retry" onClick={media.retryRoomAudio}>Reintentar audio y video</button>}
      {media.dismissRoomNotice && <button type="button" className="room-audio-banner-close" aria-label="Cerrar aviso de audio y video" title="Cerrar aviso" onClick={media.dismissRoomNotice}><LiveIcon name="close" /></button>}
    </div>
  </div>;
}
