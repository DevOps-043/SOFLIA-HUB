import { createContext, useContext } from 'react';
import type { useStudioMedia } from './useStudioMedia';
import type { ReactNode } from 'react';
import type { StudioCallControls, StudioCaption, StudioCallDevices, StudioDeviceSelection, StudioCallView, StudioCallVisual, StudioRecordingStatus } from '../../../shared/studio-call';
import type { StudioRoomsStatus } from '../../../shared/studio-call';
import type { StudioCallSignals } from './useStudioCallSignals';
import type { StudioShareStats, StudioVideoQuality } from '../../../shared/studio-call';
export type StudioMediaRuntime = ReturnType<typeof useStudioMedia> & {
  configureProgramAudio?: (stream: MediaStream | null) => void;
  programAudioAvailable?: boolean;
  /** Cambia la sala académica; el audio y video la sigue cuando la llamada puede (`true` = sala académica confirmada). */
  visitRoom?: (id: string | null) => Promise<boolean>;
  /** Aviso no bloqueante cuando la sala académica cambió y el audio y video todavía no. */
  roomNotice?: string;
  /** Reintenta solo el cambio audiovisual hacia la sala académica vigente. */
  retryRoomAudio?: () => void;
  /** Oculta el aviso; la sala sigue sin audio y video propio hasta que la llamada la confirme. */
  dismissRoomNotice?: () => void;
  /** La sala académica no tiene audio y video: el escenario muestra la llamada del grupo principal. */
  roomMainFallback?: boolean;
  roomsStatus?: StudioRoomsStatus | null;
  zoomConnected: boolean;
  zoomPending: boolean;
  connectZoom: () => void;
  zoomStage: ReactNode;
  zoomMic: boolean;
  zoomCamera: boolean;
  zoomSharing: boolean;
  startZoomShare?: () => void;
  stopZoomShare: () => void;
  listenZoom?: () => void;
  muteZoom: () => void;
  toggleZoomCamera?: () => void;
  setCallView?: (view: StudioCallView) => void;
  callVisual?: StudioCallVisual;
  recordingStatus?: StudioRecordingStatus | null;
  callControls?: StudioCallControls;
  caption?: StudioCaption | null;
  callDevices?: StudioCallDevices | null;
  refreshCallDevices?: () => void;
  selectCallDevice?: (choice: StudioDeviceSelection) => void;
  setCaptions?: (enabled: boolean) => void;
  /** Manos, reacciones inmediatas y moderación de audio de la llamada. */
  calls?: StudioCallSignals;
  /** Calidad medida de la pantalla compartida (envío del instructor o recepción del alumno). */
  shareStats?: StudioShareStats | null;
  videoQuality?: StudioVideoQuality;
  /** Reenvía el plan de salas a la llamada tras un error del proveedor. */
  retryRooms?: () => void;
  setVideoQuality?: (quality: StudioVideoQuality) => void;
};
export const StudioMediaContext = createContext<StudioMediaRuntime | null>(null);
export const useStudioMediaRuntime = () => useContext(StudioMediaContext);
