import type { StudioSnapshot } from '../../shared/live-studio.contract';

export function StudioLifecycleNotice({ status, connected, busy, refresh }: {
  status: StudioSnapshot['session_status']; connected: boolean; busy: boolean; refresh: () => void;
}) {
  if(status==='ended'||status==='cancelled')return <p className="studio-rehearsal-notice" role="status">{status==='ended'?'La sesión finalizó en Academy.':'La sesión se canceló en Academy.'} La conexión audiovisual está cerrada.</p>;
  if(!connected)return null;
  // Una sesión en vivo no necesita aviso: ocuparía espacio del escenario.
  if(status==='live')return null;
  return <div className="studio-rehearsal-notice" role="status">
    Video conectado. Academy todavía no confirma el inicio de la sesión. La grabación y el chat se verifican por separado.
    <button type="button" disabled={busy} onClick={refresh}>Actualizar confirmación</button>
  </div>;
}
