import { StudioReactionPicker } from '../StudioReactionPicker';
import { useId, useState } from 'react';
import { LiveIcon } from '../LiveIcon';
import { StudioAudioSettings } from '../instructor/StudioAudioSettings';
import { useStudioMediaRuntime } from '../instructor/StudioMediaContext';
import { useStudioRuntime } from '../instructor/StudioRuntimeContext';
import { ParticipantRooms } from './ParticipantRooms';
import { useMovableToolbar } from './useMovableToolbar';
import { SessionRatingDialog, StarIcon } from './rating/SessionRating';
import { markRatingPrompted, useSessionRating, wasRatingPrompted } from './rating/useSessionRating';

export function ParticipantToolbar({onClose}:{onClose:()=>void}) {
  const media=useStudioMediaRuntime()!,runtime=useStudioRuntime()!;
  const {root:toolbarRef,style:toolbarStyle,collapsed,handle}=useMovableToolbar();
  const controlsId=useId();
  const [audio,setAudio]=useState(false),[rooms,setRooms]=useState(false),[reactions,setReactions]=useState(false),[notice,setNotice]=useState('');
  const [rating,setRating]=useState<'manual'|'leave'|null>(null);
  const sessionRating=useSessionRating(runtime.reference,runtime.snapshot);
  const calls=media.calls,handRaised=!!calls?.handRaised,audioNotice=calls?.audioNotice??null;
  const {state,user_id,participation_version}=runtime.snapshot;
  const member=state.members.find(item=>item.user_id===user_id);
  const room=state.rooms.find(item=>item.id===member?.room_id);
  const blocked=state.moderation.restrictions[user_id]==='blocked';
  const mic=media.zoomConnected?media.zoomMic:!!media.mic;
  const camera=media.zoomConnected?media.zoomCamera:!!media.camera;
  // La mano es una señal de la llamada: no publica mensajes en el chat del grupo.
  function hand() {
    calls?.clearAudioNotice();setReactions(false);
    if(!calls?.raiseHand(!handRaised)){setNotice('Podrás levantar la mano cuando se conecte la transmisión.');return;}
    setNotice(handRaised?'':'El instructor ve tu mano levantada.');
  }
  const audioMessage=audioNotice==='unmute-request'?'El instructor te pide activar tu micrófono.':audioNotice==='muted-by-host'?'El instructor silenció tu micrófono.':audioNotice==='mic-locked'?'El instructor desactivó los micrófonos del grupo. Levanta la mano para pedir la palabra.':audioNotice==='hand-lowered'?'El instructor bajó tu mano.':audioNotice==='signal-error'?'No se pudo avisar al instructor. Reintenta en un momento.':'';
  // Al salir se invita una sola vez a calificar; se omite con un clic y no retiene la salida.
  function leave() {
    const sessionId=runtime.snapshot.session_id;
    if(!runtime.reference||sessionRating.rating||wasRatingPrompted(sessionId)){onClose();return;}
    markRatingPrompted(sessionId);setRating('leave');
  }
  function toggle(kind:'mic'|'camera') {
    if(!media.zoomConnected){setNotice('Podrás activar tus dispositivos cuando se conecte la transmisión.');return;}
    if(kind==='mic') media.muteZoom();
    else if(media.callControls?.camera)media.toggleZoomCamera?.();
    else setNotice('Activa la cámara desde los controles de la llamada. El instructor puede restringir su uso.');
  }
  return <><div ref={toolbarRef} style={toolbarStyle} className={`participant-floating-controls ${collapsed?'is-collapsed':''}`}>
    {!collapsed&&audioMessage&&<p className="participant-toolbar-notice participant-audio-prompt" role="status">{audioMessage}{audioNotice==='unmute-request'&&!mic&&<button onClick={()=>{calls?.clearAudioNotice();media.muteZoom();}}>Activar micrófono</button>}<button aria-label="Cerrar aviso del instructor" onClick={()=>calls?.clearAudioNotice()}><LiveIcon name="close"/></button></p>}
    {!collapsed&&!audioMessage&&notice&&<p className="participant-toolbar-notice" role="status">{notice}<button aria-label="Cerrar aviso de controles" onClick={()=>setNotice('')}><LiveIcon name="close"/></button></p>}
    {!collapsed&&reactions&&participation_version===1&&<StudioReactionPicker roomId={member?.room_id??null} onComplete={()=>setReactions(false)}/>}
    <nav className="studio-media-dock participant-media-dock" aria-label="Controles de participación">
      <button type="button" className="participant-drag-handle" {...handle} aria-label={collapsed?'Mostrar controles de participación':'Mover o contraer controles'} aria-expanded={!collapsed} aria-controls={controlsId} title="Arrastra para mover · Haz clic para contraer o expandir · Flechas para mover"><LiveIcon name="grip"/></button>
      <div className="participant-dock-actions" id={controlsId} hidden={collapsed}>
      <div className="studio-dock-split"><button aria-label={mic?'Silenciar micrófono':'Activar micrófono'} aria-pressed={mic} title={mic?'Silenciar micrófono':'Activar micrófono'} disabled={media.zoomPending||media.pending} onClick={()=>toggle('mic')}><LiveIcon name={mic?'mic':'micOff'}/></button><button className="studio-device-chevron" aria-label="Configurar audio" onClick={()=>setAudio(true)}><LiveIcon name="chevron"/></button></div>
      <button aria-label={camera?'Apagar cámara':'Activar cámara'} aria-pressed={camera} title={camera?'Apagar cámara':'Activar cámara'} disabled={media.zoomPending||media.pending} onClick={()=>toggle('camera')}><LiveIcon name={camera?'video':'videoOff'}/></button>
      <span className="studio-dock-divider"/><button aria-label={handRaised?'Bajar la mano':'Levantar la mano'} aria-pressed={handRaised} className={handRaised?'is-active':''} title={handRaised?'Bajar la mano':'Avisar al instructor que quieres hablar'} disabled={blocked} onClick={hand}><LiveIcon name="hand"/><span>{handRaised?'Bajar mano':'Levantar mano'}</span></button>
      {participation_version===1&&<button aria-label="Reacciones" aria-expanded={reactions} disabled={blocked||!state.moderation.reactions||runtime.busy} onClick={()=>setReactions(!reactions)}><LiveIcon name="smile"/></button>}
      <span className="studio-dock-divider"/><button aria-label="Salas" aria-expanded={rooms} title={room?.name||'Ver mi sala asignada'} onClick={()=>setRooms(true)}><LiveIcon name="users"/><span>{room?.name||'Salas'}</span></button><span className="studio-dock-divider"/>
      <button aria-label="Calificar clase" aria-haspopup="dialog" title={sessionRating.rating?`Calificaste la clase con ${sessionRating.rating.rating} de 5`:'Calificar clase'} className={sessionRating.rating?'is-rated':''} onClick={()=>setRating('manual')}><StarIcon className="participant-rating-icon"/></button>
      <button className="studio-leave-control" aria-label="Salir del aula" onClick={leave}><LiveIcon name="logout"/><span>Salir</span></button>
      </div>
    </nav>
  </div>{audio&&<StudioAudioSettings onClose={()=>setAudio(false)}/>} {rooms&&<ParticipantRooms onClose={()=>setRooms(false)}/>}
    {rating&&<SessionRatingDialog state={sessionRating} mode={rating} onClose={()=>setRating(null)} onLeave={()=>{setRating(null);onClose();}}/>}</>;
}
