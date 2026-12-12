import { useEffect, useRef, useState } from 'react';
import { StudioReactions } from '../StudioReactions';
import { LiveIcon } from '../LiveIcon';
import { StudioSceneCanvas } from '../instructor/StudioSceneCanvas';
import { useStudioRuntime } from '../instructor/StudioRuntimeContext';
import { useStudioMediaRuntime } from '../instructor/StudioMediaContext';
import { RoomGalleryFallback } from '../rooms/RoomGalleryFallback';

export function ParticipantStage({ roomId, hidden }: { roomId?: string; hidden?: boolean } = {}) {
  const {snapshot}=useStudioRuntime()!;
  const media=useStudioMediaRuntime()!;
  const root=useRef<HTMLElement>(null);
  const [full,setFull]=useState(false),[notice,setNotice]=useState('');
  const scene=snapshot.state.scenes.find(item=>item.id===snapshot.state.active_scene_id);
  const caption=media.caption;
  const roomReady = !!roomId && media.zoomConnected && media.callVisual?.roomId === roomId;
  const stageVisible = roomId ? roomReady : !media.callVisual?.roomId;
  const showCall = !!media.zoomStage && stageVisible;
  const visual = media.callVisual;
  const showFallback = !showCall || !media.zoomConnected || (!!visual && !visual.cameras && !visual.remoteShare);
  const showScene = !roomId && showFallback && !!scene;
  const sharing = media.zoomConnected && showCall && visual?.remoteShare;
  const connectionNotice = media.zoomPending ? 'Conectando con la transmisión…' :
    !media.zoomConnected && snapshot.session_status === 'scheduled' ? 'Esperando el inicio de la clase' : '';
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
  return <section ref={root} className={roomId ? 'participant-stage room-gallery-stage' : 'participant-stage'} aria-label={roomId ? 'Galería de la sala' : 'Escenario de la clase'} hidden={hidden}>
    <div className="participant-stage-content">
      <div className="participant-embedded-call" hidden={!showCall}>{media.zoomStage}</div>
      {roomId && !roomReady && <RoomGalleryFallback roomId={roomId} />}
      {!roomId && showFallback && <div className="participant-stage-fallback">
        {scene ? <StudioSceneCanvas key={scene.id} scene={{ ...scene, assetUrl: scene.asset_path ? snapshot.asset_urls[scene.asset_path] : undefined }} /> :
          <div className="participant-stage-empty">
            <LiveIcon name="video"/>
            <h2>{media.zoomConnected ? 'Esperando al instructor' : 'Transmisión de la clase'}</h2>
            <p>La presentación aparecerá aquí cuando el instructor la comparta.</p>
          </div>}
      </div>}
    </div>
    {(sharing || showScene) && <span className="participant-stage-label">{sharing ? 'Pantalla compartida' : 'Material de la sesión'}</span>}
    {connectionNotice && <span className="participant-stage-status" role="status">{connectionNotice}</span>}
    {media.zoomConnected && stageVisible && media.listenZoom && media.callControls?.listening === false &&
      <button type="button" className="participant-stage-listen" onClick={media.listenZoom}>
        <LiveIcon name="volume"/> Escuchar la clase
      </button>}
    <StudioReactions/>
    {stageVisible&&media.callControls?.captionsEnabled&&caption&&<div className="participant-caption" key={caption.text+caption.speaker} role="status"><strong>{caption.speaker}</strong><span>{caption.text}</span></div>}
    <div className="participant-stage-bar" role="group" aria-label="Controles de la transmisión">
      <button aria-label={media.callControls?.captionsEnabled?'Desactivar subtítulos':'Activar subtítulos automáticos'} aria-pressed={!!media.callControls?.captionsEnabled} title="Subtítulos automáticos" onClick={captions}><LiveIcon name="captions"/></button>
      <button aria-label={full?'Salir de pantalla completa':'Ver presentación en pantalla completa'} title={full?'Salir de pantalla completa':'Pantalla completa'} onClick={()=>void fullscreen()}><LiveIcon name="fullscreen"/></button>
    </div>
    {notice&&<p className="participant-stage-notice" role="status">{notice}</p>}
  </section>;
}
