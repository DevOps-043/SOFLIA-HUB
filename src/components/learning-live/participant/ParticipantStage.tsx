import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { StudioReactions } from '../StudioReactions';
import { LiveIcon } from '../LiveIcon';
import { StudioSceneCanvas } from '../instructor/StudioSceneCanvas';
import { useStudioRuntime } from '../instructor/StudioRuntimeContext';
import { useStudioMediaRuntime } from '../instructor/StudioMediaContext';
import { RoomGalleryFallback } from '../rooms/RoomGalleryFallback';
import { RoomAudioBanner } from '../rooms/RoomAudioBanner';
import './participant-stage-pip.css';

export function ParticipantStage({ roomId, hidden }: { roomId?: string; hidden?: boolean } = {}) {
  const {snapshot}=useStudioRuntime()!;
  const media=useStudioMediaRuntime()!;
  const root=useRef<HTMLElement>(null);
  const [full,setFull]=useState(false),[notice,setNotice]=useState(''),[people,setPeople]=useState(false);
  const setCallView=media.setCallView;
  // La galería solo aplica a la sesión principal; una sala ya muestra a su equipo.
  const peopleView=people&&!roomId&&media.zoomConnected;
  useEffect(()=>{ if(media.zoomConnected) setCallView?.(peopleView?'gallery':'combined'); },[peopleView,media.zoomConnected,setCallView]);
  const scene=snapshot.state.scenes.find(item=>item.id===snapshot.state.active_scene_id);
  const caption=media.caption;
  // Si la sala no tiene audio y video propio, se ve y escucha la llamada del grupo principal.
  const roomReady = !!roomId && media.zoomConnected && (media.callVisual?.roomId === roomId || (!!media.roomMainFallback && media.callVisual?.roomId === null));
  const stageVisible = roomId ? roomReady : !media.callVisual?.roomId;
  const showCall = !!media.zoomStage && stageVisible;
  const visual = media.callVisual;
  // Prioridad del escenario: pantalla compartida > lámina de la sesión > cámaras. Una cámara nunca tapa la lámina.
  const showFallback = !showCall || !media.zoomConnected || (!peopleView && !!visual && !visual.remoteShare && (!!scene || !visual.cameras));
  const showScene = !roomId && showFallback && !!scene;
  // Con la lámina en pantalla, las cámaras de la llamada se muestran en una ventana pequeña.
  const cameraPip = showScene && showCall && media.zoomConnected && !peopleView && !!visual?.cameras;
  // La ventana crece como tira: una ficha por cámara (incluida la propia), hasta 3.
  const pipTiles = Math.min(3, Math.max(1, visual?.tiles ?? 1));
  const sharing = media.zoomConnected && showCall && visual?.remoteShare && !peopleView;
  const stats = media.shareStats;
  const receivedStats = stats && !stats.encoding && stats.width ? `${stats.width}×${stats.height} · ${Math.round(stats.fps)} fps` : '';
  const connectionNotice = media.zoomPending ? 'Conectando con la transmisión…' :
    !media.zoomConnected && snapshot.session_status === 'scheduled' ? 'Esperando el inicio de la clase' : '';
  const showEmpty = !roomId && showFallback && !scene;
  const emptyTitle = connectionNotice || (media.zoomConnected ? 'Esperando al instructor' : 'Transmisión de la clase');
  const emptyDescription = media.zoomPending ? 'Preparando el audio y el video de la clase. Tomará unos segundos.'
    : connectionNotice ? 'Te conectaremos automáticamente cuando el instructor inicie la sesión.'
      : 'La presentación aparecerá aquí cuando el instructor la comparta.';
  useEffect(()=>{
    const element=root.current;
    const changed=()=>setFull(document.fullscreenElement===element);
    document.addEventListener('fullscreenchange',changed);
    return()=>{document.removeEventListener('fullscreenchange',changed);if(document.fullscreenElement===element) void document.exitFullscreen().catch(()=>{});};
  },[]);
  async function fullscreen() { try { if(document.fullscreenElement===root.current) await document.exitFullscreen(); else await root.current?.requestFullscreen();setNotice(''); } catch {setNotice('No se pudo abrir pantalla completa. Vuelve a intentarlo.');} }
  function captions() {
    if(!media.zoomConnected){setNotice('Los subtítulos estarán disponibles cuando se conecte la transmisión.');return;}
    if(!media.callControls?.captions){setNotice('Los subtítulos no están habilitados en esta llamada. Solicita al instructor que los active desde sus controles.');return;}
    media.setCaptions?.(!media.callControls.captionsEnabled);setNotice('');
  }
  return <section ref={root} className={roomId ? 'participant-stage room-gallery-stage' : 'participant-stage'} aria-label={roomId ? 'Galería de la sala' : 'Escenario de la clase'} hidden={hidden} data-tutor-stage="">
    <div className="participant-stage-content">
      <div className="participant-embedded-call" data-pip={cameraPip || undefined} style={cameraPip ? { '--pip-tiles': pipTiles } as CSSProperties : undefined} hidden={!showCall}>{media.zoomStage}</div>
      {roomId && !roomReady && <RoomGalleryFallback roomId={roomId} />}
      {!roomId && showFallback && <div className="participant-stage-fallback">
        {scene ? <StudioSceneCanvas key={scene.id} scene={{ ...scene, assetUrl: scene.asset_path ? snapshot.asset_urls[scene.asset_path] : undefined }} /> :
          <div className="participant-stage-empty" role={connectionNotice ? 'status' : undefined} data-connecting={media.zoomPending || undefined}>
            <span className="participant-stage-empty-icon" aria-hidden="true"><LiveIcon name="video"/></span>
            <h2>{emptyTitle}</h2>
            <p>{emptyDescription}</p>
          </div>}
      </div>}
    </div>
    {(sharing || showScene || peopleView) && <span className="participant-stage-label">{peopleView ? 'Participantes' : sharing ? `Pantalla compartida${receivedStats ? ` · ${receivedStats}` : ''}` : 'Material de la sesión'}</span>}
    {connectionNotice && !showEmpty && <span className="participant-stage-status" role="status">{connectionNotice}</span>}
    {media.zoomConnected && stageVisible && media.listenZoom && media.callControls?.listening === false &&
      <button type="button" className="participant-stage-listen" onClick={media.listenZoom}>
        <LiveIcon name="volume"/> Escuchar la clase
      </button>}
    <RoomAudioBanner variant="overlay"/>
    <StudioReactions/>
    {stageVisible&&media.callControls?.captionsEnabled&&caption&&<div className="participant-caption" key={caption.text+caption.speaker} role="status"><strong>{caption.speaker}</strong><span>{caption.text}</span></div>}
    <div className="participant-stage-bar" role="group" aria-label="Controles de la transmisión">
      {!roomId&&<button aria-label={peopleView?'Volver a la clase':'Ver a los participantes'} aria-pressed={peopleView} title={peopleView?'Volver a la clase':'Ver a los participantes'} onClick={()=>{ if(!media.zoomConnected){setNotice('Podrás ver a los participantes cuando se conecte la transmisión.');return;} setPeople(!people);setNotice(''); }}><LiveIcon name="users"/></button>}
      <button aria-label={media.callControls?.captionsEnabled?'Desactivar subtítulos':'Activar subtítulos automáticos'} aria-pressed={!!media.callControls?.captionsEnabled} title="Subtítulos automáticos" onClick={captions}><LiveIcon name="captions"/></button>
      <button aria-label={full?'Salir de pantalla completa':'Ver presentación en pantalla completa'} title={full?'Salir de pantalla completa':'Pantalla completa'} onClick={()=>void fullscreen()}><LiveIcon name="fullscreen"/></button>
    </div>
    {notice&&<p className="participant-stage-notice" role="status">{notice}</p>}
  </section>;
}
