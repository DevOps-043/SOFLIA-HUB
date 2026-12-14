import { useStudioDimensions } from './useStudioDimensions';
import { useCallback, useRef, useState, type CSSProperties } from 'react';
import { useStudioRuntime } from './instructor/StudioRuntimeContext';
import { StudioLiveClock } from './instructor/StudioLiveClock';
import { StudioResizeHandle } from './StudioResizeHandle';
import { LiveIcon } from './LiveIcon';
import { usePracticeDrafts } from './usePracticeDrafts';
import { RoomWorkspace } from './rooms/RoomWorkspace';
import { RoomViewControls } from './rooms/RoomViewControls';
import { useRoomView } from './rooms/useRoomView';
import { ParticipantStage } from './participant/ParticipantStage';
import { ParticipantActivities, type ActivitiesView } from './participant/ParticipantActivities';
import { StudioDialog } from './instructor/StudioDialog';
import { ParticipantConversations } from './participant/ParticipantConversations';
import { ParticipantToolbar } from './participant/ParticipantToolbar';
import './instructor/instructor-studio.css';
import './instructor/studio-panels.css';
import './instructor/studio-controls.css';
import './instructor/studio-scenes.css';
import './participant/participant-studio.css';

export function ParticipantStudio({ onBack, onClose }: { onBack: () => void; onClose: () => void }) {
  const layoutRef=useRef<HTMLDivElement>(null),learningRef=useRef<HTMLElement>(null);
  const layoutSize=useStudioDimensions(layoutRef),learningSize=useStudioDimensions(learningRef);
  const [chatWidth,setChatWidth]=useState(340),[activityHeight,setActivityHeight]=useState<number|null>(null),[activityExpanded,setActivityExpanded]=useState(false);
  const maxChat=Math.max(260,Math.min(900,(layoutSize.width||1280)-320-12));
  const actualChat=Math.max(260,Math.min(maxChat,chatWidth));
  const maxActivity=Math.max(88,(learningSize.height||600)-202);
  const actualActivity=Math.max(88,Math.min(maxActivity,activityHeight??(activityExpanded?Math.min(350,Math.max(210,(learningSize.height||600)*.4)):166)));
  const {snapshot}=useStudioRuntime()!;
  const practiceDrafts=usePracticeDrafts();
  const [roomResources,setRoomResources]=useState(false);
  const [practiceId,setPracticeId]=useState<string>();
  const [mobile,setMobile]=useState<'class'|'chat'>('class');
  // La ventana emergente reutiliza borradores y vista; solo una instancia del panel está montada.
  const [popout,setPopout]=useState(false);
  const [activitiesView,setActivitiesView]=useState<ActivitiesView>();
  const rememberView=useCallback((view:ActivitiesView)=>setActivitiesView(view),[]);
  const {state,user_id}=snapshot;
  const participantCount = state.members.length;
  const current=state.members.find(member=>member.user_id===user_id)?.room_id;
  const room=state.rooms.find(item=>item.id===current);
  const roomPractice=room?state.room_activity?.practice_id??undefined:undefined;
  const roomView = useRoomView(layoutSize.width > 0 && layoutSize.width <= 760);
  const showRoomResources = !!room && roomView.activity && roomResources;
  return <section className={`instructor-studio participant-studio${room ? ' participant-has-room' : ` participant-show-${mobile}`}`} aria-label="Aula del participante">
    <header className="studio-topbar participant-topbar"><div className="studio-session-heading"><button className="studio-icon-button" aria-label="Volver a mis sesiones" onClick={onBack}><LiveIcon name="back"/></button><span className="studio-brand-mark"><LiveIcon name="book"/></span><div><span>SOFLIA LEARNING <i>/</i> MI CLASE</span><h1 title={snapshot.title}>{snapshot.title}</h1></div></div><div className="participant-session-status"><span><LiveIcon name="users"/>{participantCount} {participantCount === 1 ? 'participante' : 'participantes'}</span></div></header>
    {room ? <RoomViewControls {...roomView} /> : <nav className="participant-mobile-tabs" aria-label="Vistas del aula"><button aria-pressed={mobile==='class'} onClick={()=>setMobile('class')}><LiveIcon name="video"/>Clase</button><button aria-pressed={mobile==='chat'} onClick={()=>setMobile('chat')}><LiveIcon name="chat"/>Conversaciones</button></nav>}
    <div ref={layoutRef} className="participant-layout participant-resizable-layout studio-resizable-region"
      data-room-view={room ? roomView.view : undefined} data-room-expanded={!!room && roomView.expanded ? true : undefined}
      data-room-resources={showRoomResources ? true : undefined} style={{'--participant-chat-width':`${actualChat}px`} as CSSProperties}>
      <main ref={learningRef} className={`participant-learning-area studio-resizable-region${room ? ` participant-in-room${showRoomResources ? ' participant-room-resources' : ''}` : ''}`}
        style={{'--participant-activity-height':`${actualActivity}px`} as CSSProperties} aria-label="Contenido de la sesión">
        <ParticipantStage roomId={room?.id} hidden={!!room && roomView.expanded} />
        <div className="participant-learning-caption"><span>{room?`Trabajando con ${room.name}`:'Aprende y participa con tu grupo'}</span><StudioLiveClock compact/></div>
        <StudioResizeHandle axis="height" side="after" label="Cambiar altura de actividades y transmisión" value={actualActivity} min={88} max={maxActivity} onChange={setActivityHeight} onReset={()=>setActivityHeight(null)}/>
        <div hidden={!!room&&!showRoomResources} className="participant-resource-container" id="room-shared-resources" role={showRoomResources?'tabpanel':undefined} aria-labelledby={showRoomResources?'room-tab-resources':undefined}>
          {popout ? <section className="participant-learning-dock studio-panel" aria-label="Actividades y materiales"><div className="participant-popped-out"><span>Actividades y materiales abiertos en una ventana.</span><button type="button" onClick={()=>setPopout(false)}>Volver al panel</button></div></section>
            : <ParticipantActivities draftStore={practiceDrafts} onPractice={setPracticeId} onExpandedChange={setActivityExpanded} onPopout={()=>setPopout(true)} initialView={activitiesView} onViewChange={rememberView}/>}
        </div>
        <ParticipantToolbar onClose={onClose}/>
      </main>
      <StudioResizeHandle axis="width" side="after" label="Cambiar ancho del chat y transmisión" value={actualChat} min={260} max={maxChat} onChange={setChatWidth} onReset={()=>setChatWidth(340)}/>
      <ParticipantConversations hidden={!!room && roomView.view === 'video'} showChat={!room || roomView.chat}
        roomDetails={<RoomWorkspace hidden={!roomView.activity} draftStore={practiceDrafts} onResourcesChange={setRoomResources} />}
        room={room?{id:room.id,name:room.name,participants:room.user_ids.length}:null} practiceId={showRoomResources?practiceId??roomPractice:roomPractice??practiceId}/>
    </div>
    {popout&&<StudioDialog title="Actividades y materiales" icon="grid" closeLabel="Cerrar ventana de actividades" className="participant-activities-window" onClose={()=>setPopout(false)}>
      <ParticipantActivities windowed draftStore={practiceDrafts} onPractice={setPracticeId} initialView={activitiesView} onViewChange={rememberView}/>
    </StudioDialog>}
  </section>;
}
