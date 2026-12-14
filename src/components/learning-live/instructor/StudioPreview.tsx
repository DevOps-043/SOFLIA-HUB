import { useStudioDimensions } from '../useStudioDimensions';
import { useEffect, useId, useRef, useState, type ReactNode, type CSSProperties } from 'react';
import { StudioResizeHandle } from '../StudioResizeHandle';
import { RoomGalleryFallback } from '../rooms/RoomGalleryFallback';
import { RoomAudioBanner } from '../rooms/RoomAudioBanner';
import { StudioReactions } from '../StudioReactions';
import { StudioHandAlerts } from './StudioHandAlerts';
import { useStudioMediaRuntime } from './StudioMediaContext';
import { useStudioRuntime } from './StudioRuntimeContext';
import { StudioStreamVideo } from './StudioStreamVideo';
import { LiveIcon } from '../LiveIcon';
import { StudioSceneBank } from './StudioSceneBank';
import { StudioSceneCanvas } from './StudioSceneCanvas';
import { useStudioScenes } from './useStudioScenes';
import type { StudioRoom, StudioViewMode } from './studio-types';
import type { StudioSceneDraft } from './useStudioScenes';

const SCENE_DOCK_PREFERENCE = 'soflia.live.scene-dock';
/** Preferencia visual local; si el almacenamiento falla, las escenas se muestran. */
function readSceneDockHidden() {
  try { return window.localStorage.getItem(SCENE_DOCK_PREFERENCE) === 'hidden'; } catch { return false; }
}
function writeSceneDockHidden(hidden: boolean) {
  try { window.localStorage.setItem(SCENE_DOCK_PREFERENCE, hidden ? 'hidden' : 'visible'); } catch { /* preferencia efímera */ }
}

export function StudioPreview({ viewMode, onViewMode, camera, mic, sceneBank, onSelect, onRemove, onAdd, onRelink, pending, instructorName, room, output, canvasRef, roomsPanel, hidden }: {
  roomsPanel?: ReactNode;
  hidden?: boolean;
  viewMode: StudioViewMode; onViewMode: (mode: StudioViewMode) => void; camera: boolean; mic: boolean;
  sceneBank: ReturnType<typeof useStudioScenes>; onSelect: (id: string) => void; onRemove: (id: string) => void; onAdd: (draft: StudioSceneDraft) => string | null; onRelink: (id: string) => void; pending: boolean; instructorName: string; room: StudioRoom | null;
  canvasRef: (canvas: HTMLCanvasElement | null) => void;
  output: { active: boolean; pending: boolean; sharing: boolean; error: string; canStart: boolean; start: () => void; stop: () => void };
}) {
  const previewRef=useRef<HTMLElement>(null),previewSize=useStudioDimensions(previewRef);
  const [sceneHeight,setSceneHeight]=useState(144);
  const maxSceneHeight=Math.max(72,(previewSize.height||500)-190);
  const actualSceneHeight=Math.max(72,Math.min(sceneHeight,maxSceneHeight));
  // Ocultar el dock solo lo saca de la vista: el banco, el programa y la salida siguen montados.
  const [scenesHidden,setScenesHidden]=useState(readSceneDockHidden);
  const scenesDockId=useId();
  function toggleScenes(){const next=!scenesHidden;setScenesHidden(next);writeSceneDockHidden(next);}
  const media = useStudioMediaRuntime();
  const setCallView = media?.setCallView;
  const zoomConnected = media?.zoomConnected;
  useEffect(() => {
    if (zoomConnected) setCallView?.(viewMode);
  }, [setCallView, viewMode, zoomConnected]);
  const runtime = useStudioRuntime();
  const gallery = !!room && !!runtime;
  // Una sala sin audio y video propio muestra la llamada del grupo principal en lugar de una galería vacía.
  const roomReady = gallery && !!media?.zoomConnected && (media.callVisual?.roomId === room?.id || (!!media.roomMainFallback && media.callVisual?.roomId === null));
  const { scenes, activeScene } = sceneBank;
  const peopleView = viewMode === 'gallery';
  const showContent = viewMode !== 'camera' && !peopleView;
  const showCamera = camera && !media?.zoomStage && viewMode !== 'screen' && !peopleView;
  const videoSdkStage = media?.programAudioAvailable ? media.zoomStage : null;
  const showRemoteShare = viewMode !== 'camera' && !peopleView && !!media?.callVisual?.remoteShare &&
    (viewMode === 'combined' || !activeScene && !media?.screen);
  const showCallCameras = viewMode !== 'screen' && !!media?.callVisual?.cameras;
  const showCall = !media?.callVisual?.roomId && !!videoSdkStage && !!media?.zoomConnected && !output.active &&
    (peopleView || showRemoteShare || showCallCameras || viewMode !== 'camera' && media.zoomSharing);
  const showCallOverlay = showCall && !showRemoteShare && !media?.zoomSharing &&
    viewMode === 'combined' && !!(activeScene || media?.screen);
  const legacyStage = videoSdkStage ? null : media?.zoomStage;
  // Como Zoom y Meet: mientras compartes no se muestra tu propia pantalla (evita el espejo infinito).
  // La tarjeta cubre el monitor sin detenerlo; el canvas de la salida sigue emitiendo.
  const sharingCover = !gallery && !!media?.zoomSharing && (viewMode === 'screen' || viewMode === 'combined');
  const sentStats = media?.shareStats?.encoding && media.shareStats.width ? `${media.shareStats.width}×${media.shareStats.height} · ${Math.round(media.shareStats.fps)} fps` : '';
  function showScene(id: string) { onSelect(id); if (viewMode === 'camera') onViewMode(camera ? 'combined' : 'screen'); }
  return <main ref={previewRef} className="studio-production studio-compact-production studio-resizable-region" style={{'--studio-scenes-height':`${actualSceneHeight}px`} as CSSProperties} aria-label="Vista previa de transmisión" hidden={hidden}>{roomsPanel}<div className={`studio-preserved-transmission studio-resizable-region${gallery ? ' studio-room-transmission' : ''}`} hidden={!!roomsPanel}><header className="studio-production-heading"><div><span className="studio-eyebrow">{room ? 'RETROALIMENTACIÓN' : 'TU ESPACIO DE TRANSMISIÓN'}</span><h2 title={room?.name || 'Tu transmisión'}>{room?.name || 'Tu transmisión'}</h2></div><div className="studio-preview-tools" hidden={gallery}><span className="studio-preview-state"><i />{output.active ? output.sharing ? 'En emisión' : 'Salida local' : 'Vista previa'}</span><div className="studio-view-modes" role="group" aria-label="Modo de vista previa">{([{ id: 'screen', title: 'Pantalla', label: 'Ver solo pantalla', icon: 'screen' }, { id: 'camera', title: 'Cámara', label: 'Ver solo cámara', icon: 'video' }, { id: 'combined', title: 'Combinada', label: 'Ver pantalla y cámara', icon: 'grid' }, { id: 'gallery', title: 'Participantes', label: 'Ver a los participantes de la llamada', icon: 'users' }] as const).map((mode) => <button key={mode.id} aria-label={mode.label} title={mode.title} aria-pressed={viewMode === mode.id} disabled={output.active} onClick={() => onViewMode(mode.id)}><LiveIcon name={mode.icon} /><span>{mode.title}</span></button>)}</div><button type="button" className={`studio-scenes-toggle${scenesHidden ? ' is-collapsed' : ''}`} aria-controls={scenesDockId} aria-label={scenesHidden ? 'Mostrar escenas' : 'Ocultar escenas'} title={scenesHidden ? 'Mostrar el dock de escenas' : 'Ocultar el dock de escenas para ampliar el escenario'} onClick={toggleScenes}><LiveIcon name="dock" /><span>{scenesHidden ? 'Mostrar escenas' : 'Ocultar escenas'}</span>{scenesHidden && scenes.length > 0 && <b>{scenes.length}</b>}</button><button className="studio-output-toggle" disabled={output.pending || !output.active && !output.canStart} onClick={output.active ? output.stop : output.start} title={output.active ? 'Cerrar salida continua' : 'Prepara las escenas para compartir desde la llamada'}><LiveIcon name={output.active ? 'close' : 'screen'} />{output.active ? 'Cerrar salida' : 'Activar salida'}</button></div></header>
    {room && !gallery && <div className="studio-room-stage" role="status"><LiveIcon name="users" /><span>{room.name} · {room.participants} participantes</span><small>{runtime ? 'Sala académica · audio gestionado en la llamada' : 'Visita de diseño'}</small></div>}
    <div className={`studio-monitor-area ${legacyStage && !gallery ? 'has-call' : ''}`}>
    <StudioReactions roomId={room?.id??null}/>
    <StudioHandAlerts/>
    {legacyStage && <div className="studio-zoom-stage" hidden={gallery}>{legacyStage}</div>}
    <div className={`studio-video-frame scene-${viewMode} ${output.active ? 'is-program' : ''}`} role="region" aria-label={gallery ? 'Galería de la sala' : 'Escenario seleccionado'}>
      {videoSdkStage && <div className={`studio-embedded-video${!gallery && showCallOverlay ? ' is-overlay' : ''}`} hidden={gallery ? !roomReady : !showCall}>{videoSdkStage}</div>}
      {gallery && !roomReady && room && <RoomGalleryFallback roomId={room.id} />}
      {gallery && <RoomAudioBanner variant="overlay" />}
      {sharingCover && <div className="studio-sharing-cover" role="status">
        <span className="studio-sharing-cover-icon" aria-hidden="true"><LiveIcon name="screen" /></span>
        <h3>Estás compartiendo tu pantalla</h3>
        <p>Tu grupo la ve con normalidad. Aquí no se muestra para evitar el efecto espejo.</p>
        {sentStats && <small>Enviando {sentStats}</small>}
        <div><button type="button" onClick={() => onViewMode('gallery')}>Ver participantes</button><button type="button" className="is-stop" onClick={() => media?.stopZoomShare()}>Dejar de compartir</button></div>
      </div>}
      <canvas ref={canvasRef} className="studio-program-canvas" hidden={gallery || !output.active} aria-label="Monitor de salida del curso" />
      {!gallery && !output.active && !sharingCover && <div className="studio-preview-label"><LiveIcon name="video" />{showCall && !showCallOverlay ? 'EN SESIÓN' : 'VISTA LOCAL'}</div>}
      {!gallery && !output.active && (!showCall || showCallOverlay) && <>
      {showContent && media?.screen && (!activeScene || activeScene.kind === 'screen') ? <StudioStreamVideo stream={media.screen} label="Pantalla compartida local" /> : showContent && activeScene ? <StudioSceneCanvas key={activeScene.id} scene={activeScene} /> : peopleView ? <div className="studio-preview-empty"><LiveIcon name="users" /><h3>Participantes</h3><p>Conecta la sesión para ver<br />a las personas de tu grupo.</p></div> : showContent ? <div className="studio-preview-empty"><LiveIcon name="screen" /><h3>Tu siguiente escena, aquí.</h3><p>Prepara una lámina, pantalla o archivo<br />y selecciónalo en Escenas.</p></div> : !showCamera ? <div className="studio-preview-empty"><LiveIcon name="video" /><h3>Cámara apagada</h3><p>Activa la cámara para preparar esta composición.</p></div> : null}
      {showCamera && <div className={`studio-camera-preview ${showContent ? 'is-overlay' : ''}`}><div className="studio-camera-backdrop" />{media?.camera ? <StudioStreamVideo stream={media.camera} label="Cámara local del instructor" /> : <span className="studio-camera-avatar">{instructorName.slice(0, 1)}</span>}<span className="studio-camera-caption"><LiveIcon name={mic ? 'mic' : 'micOff'} />{instructorName}<small>{media ? 'Vista local' : 'Cámara de ejemplo'}</small></span></div>}
      </>}
    </div></div>
    <div className="studio-preview-caption" hidden={gallery}><span><i />{room?.name || 'Grupo principal'}{activeScene ? ` · ${activeScene.name}` : ''}</span><span>{output.active ? output.sharing ? 'Compartiendo escenas' : 'Salida local · comparte desde la llamada' : media?.zoomSharing ? `${activeScene?.capture ? 'Transmitiendo la fuente ligada' : 'Compartiendo pantalla en la llamada'}${media.shareStats?.encoding && media.shareStats.width ? ` · ${media.shareStats.width}×${media.shareStats.height} · ${Math.round(media.shareStats.fps)} fps` : ''}` : media?.screen ? 'Vista local de la fuente ligada' : activeScene?.capture ? media?.zoomConnected ? 'Fuente ligada · inicia Compartir en la llamada' : 'Fuente ligada · pulsa Compartir' : 'Solo tú ves esta composición'}</span></div>
    {output.error && <p className="studio-output-error" role="alert">{output.error}</p>}
    {!gallery && !scenesHidden && <StudioResizeHandle axis="height" side="after" label="Cambiar altura de escenas y vista previa" value={actualSceneHeight} min={72} max={maxSceneHeight} onChange={setSceneHeight} onReset={()=>setSceneHeight(144)}/>}
    <div className="studio-bottom-docks" id={scenesDockId} hidden={gallery || scenesHidden}>
      <StudioSceneBank scenes={scenes} activeId={activeScene?.id ?? null} onSelect={showScene} onRemove={onRemove} onAdd={onAdd} onRelink={onRelink} capturePending={pending} />
    </div>
  </div></main>;
}
