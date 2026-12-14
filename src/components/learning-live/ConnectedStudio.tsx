import { StudioLifecycleNotice } from './StudioLifecycleNotice';
import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import type { LearningLiveSessionReference } from '../../shared/learning-live-session';
import type { StudioCallControls, StudioCaption, StudioCallDevices, StudioCallView, StudioCallVisual, StudioRecordingStatus } from '../../shared/studio-call';
import type { StudioRoomAudioCode, StudioRoomsStatus } from '../../shared/studio-call';
import { STUDIO_RECORDING_NOTICE_VERSION, type ZoomJoin } from '../../shared/live-studio.contract';
import { studioOperation } from '../../services/live-studio-service';
import { InstructorStudio } from './instructor/InstructorStudio';
import { StudioRecordingNotice } from './instructor/StudioRecordingNotice';
import { useStudioSession } from './instructor/useStudioSession';
import { StudioRuntimeContext } from './instructor/StudioRuntimeContext';
import { StudioMediaContext } from './instructor/StudioMediaContext';
import { useStudioMedia } from './instructor/useStudioMedia';
import { StudioZoomFrame, type StudioZoomHandle } from './instructor/StudioZoomFrame';
import { roomAudioMutes, roomAudioNotice } from './rooms/room-model';
import { ParticipantStudio } from './ParticipantStudio';
import { LiveIcon } from './LiveIcon';
import { studioCapture } from '../../services/studio-capture';
import { useStudioCallSignals } from './instructor/useStudioCallSignals';
import { StudioLeaveDialog } from './instructor/StudioLeaveDialog';
import { EndedSessionRating } from './participant/rating/SessionRating';
import { useStudioVideoQuality } from './instructor/useStudioVideoQuality';
import type { StudioShareStats } from '../../shared/studio-call';
import './instructor/studio-runtime.css';
import './instructor/studio-call-controls.css';

/** `onMinimize` oculta el aula sin cortar la llamada; volver la restaura intacta. */
type ConnectedStudioProps = { reference: LearningLiveSessionReference; onClose: () => void; onBack: () => void; onMinimize?: () => void };
export function ConnectedStudio(props: ConnectedStudioProps) {
  const runtime = useStudioSession(props.reference);
  const scoped=runtime.snapshot?.session_id===props.reference.session_id?runtime:{...runtime,snapshot:null};
  const access = scoped.snapshot ? `${props.reference.organization_slug}:${props.reference.session_id}:${scoped.snapshot.user_id}:${scoped.snapshot.can_manage}` : 'sin-acceso';
  // Un cambio de identidad o rol destruye medios, iframe y grants de la vista anterior.
  return <StudioConnection key={access} {...props} runtime={scoped} />;
}

function StudioConnection({ reference, onClose, onBack, onMinimize, runtime }: ConnectedStudioProps & { runtime: ReturnType<typeof useStudioSession> }) {
  const media = useStudioMedia();
  const [join, setJoin] = useState<ZoomJoin | null>(null);
  const [zoomConnected, setConnected] = useState(false);
  const [zoomPending, setZoomPending] = useState(false);
  const [showRecordingNotice, setShowRecordingNotice] = useState<false | 'normal' | 'compatible'>(false);
  const [zoomError, setZoomError] = useState('');
  const [zoomMedia, setZoomMedia] = useState({ mic: false, camera: false });
  const [zoomSharing, setZoomSharing] = useState(false);
  const [callVisual, setCallVisual] = useState<StudioCallVisual>();
  const [recordingStatus, setRecordingStatus] = useState<StudioRecordingStatus | null>(null);
  const [callControls, setCallControls] = useState<StudioCallControls>({ camera: false, captions: false, captionsEnabled: false });
  const [caption, setCaption] = useState<StudioCaption | null>(null);
  const [callDeviceList,setCallDeviceList]=useState<StudioCallDevices|null>(null);
  const zoom = useRef<StudioZoomHandle>(null);
  const alive = useRef(true);
  const joinGeneration = useRef({ value: 0 });
  const requestPending = useRef(false);
  const automaticAttempt = useRef<'scheduled' | 'open'>(undefined);
  const sessionStatus = runtime.snapshot?.session_status;
  const academicClosed = sessionStatus === 'ended' || sessionStatus === 'cancelled';
  const sessionClosed = useRef(academicClosed);
  const currentStatus = useRef(sessionStatus);
  useLayoutEffect(() => {
    sessionClosed.current = academicClosed;
    currentStatus.current = sessionStatus;
  }, [academicClosed, sessionStatus]);
  const [programAudio,setProgramAudio]=useState<MediaStream|null>(null);
  useEffect(()=>{
    if(zoomConnected&&join?.provider==='zoom-video')void zoom.current?.setProgramAudio(programAudio).then(ok=>{if(!ok&&alive.current)setZoomError('No se confirmó el audio del programa. Desactívalo y vuelve a activarlo antes de compartir.');});
  },[programAudio,zoomConnected,join?.provider]);
  const roomVisitPending=useRef(false);
  const [roomsStatus,setRoomsStatus]=useState<StudioRoomsStatus|null>(null);
  const academicMembers=new Set(runtime.snapshot?.state.members.map(member=>member.user_id));
  const roomPlan=JSON.stringify(runtime.snapshot?.state.rooms.map(({id,user_ids})=>({id,user_ids:user_ids.filter(user=>academicMembers.has(user)&&runtime.snapshot?.state.moderation.restrictions[user]!=='blocked')}))??[]);
  const canManage=runtime.snapshot?.can_manage??false;
  const syncRooms=useCallback(()=>{if(zoomConnected&&canManage&&join?.provider==='zoom-video')zoom.current?.command('sync-rooms',JSON.parse(roomPlan));},[roomPlan,canManage,join?.provider,zoomConnected]);
  useEffect(()=>{syncRooms();},[syncRooms]);
  const roomError=useRef<{detail:string;code:StudioRoomAudioCode}>({detail:'',code:'error'});
  const zoomRooms=zoomConnected&&join?.provider==='zoom-video';
  /** Último cambio de sala cuyo audio y video quedó pendiente; no revierte la sala académica. */
  const [roomAudio,setRoomAudio]=useState<{room:string|null;text:string;dismissed:boolean}|null>(null);
  async function followRoomAudio(id:string|null){
    roomError.current={detail:'',code:'error'};
    if(await zoom.current?.visitRoom(id)){setRoomAudio(null);return;}
    const {detail,code}=roomError.current;
    // Solo una sala a punto de conectarse silencia; el micrófono sigue bajo control de la persona.
    if(id&&!canManage&&roomAudioMutes(code))zoom.current?.command('mute',true);
    setRoomAudio({room:id,text:roomAudioNotice(id,detail,code,!canManage),dismissed:false});
  }
  async function visitRoom(id:string|null){
    if(roomVisitPending.current)return false;roomVisitPending.current=true;
    try{
      // La presencia académica es la fuente de verdad: chat y actividad no esperan a la llamada.
      if(!await runtime.send({type:'presence',room_id:id}))return false;
      if(zoomRooms)await followRoomAudio(id);
      return true;
    }finally{roomVisitPending.current=false;}
  }
  const myRoom=runtime.snapshot?.state.members.find(member=>member.user_id===runtime.snapshot?.user_id)?.room_id??null;
  // El aviso desaparece cuando la llamada confirma la sala o la persona cambia de ubicación.
  const roomAudioMissing=!!roomAudio&&zoomRooms&&roomAudio.room===myRoom&&callVisual?.roomId!==myRoom;
  const roomNotice=roomAudioMissing&&!roomAudio.dismissed?roomAudio.text:'';
  // Sin audio y video de la sala, el escenario muestra la llamada del grupo principal en vez de una galería vacía.
  const roomMainFallback=roomAudioMissing&&!!myRoom&&callVisual?.roomId===null;
  function dismissRoomNotice(){setRoomAudio(previous=>previous&&{...previous,dismissed:true});}
  function retryRoomAudio(){
    if(roomVisitPending.current||!zoomRooms)return;
    roomVisitPending.current=true;
    void followRoomAudio(myRoom).finally(()=>{roomVisitPending.current=false;});
  }
  // La conexión nueva empieza en el grupo principal aunque Learning conserve la visita.
  const restoreRoomAudio = useEffectEvent(() => {
    const snapshot = runtime.snapshot;
    if (!myRoom || !snapshot) return;
    const room = snapshot.state.rooms.find(item => item.id === myRoom);
    if (room && (canManage || room.user_ids.includes(snapshot.user_id))) retryRoomAudio();
  });
  useEffect(() => { if (zoomRooms) restoreRoomAudio(); }, [zoomRooms]);
  const setCallView = useCallback((view: StudioCallView) => zoom.current?.command('set-view', view), []);
  const callCommand = useCallback((type: Parameters<StudioZoomHandle['command']>[0], detail?: unknown) => zoom.current?.command(type, detail), []);
  const refreshStudio = runtime.refresh;
  const syncTimer = useRef<number | undefined>(undefined);
  // Varios avisos seguidos producen una sola lectura del estado.
  const onSync = useCallback(() => { window.clearTimeout(syncTimer.current); syncTimer.current = window.setTimeout(() => { void refreshStudio(); }, 120); }, [refreshStudio]);
  useEffect(() => () => window.clearTimeout(syncTimer.current), []);
  const calls = useStudioCallSignals({ command: callCommand, connected: zoomConnected, canManage, available: join?.provider === 'zoom-video', onSync });
  const { broadcastSync } = calls;
  const runtimeSend = runtime.send;
  // Tras un cambio confirmado, el resto del grupo lo relee al instante sin depender de Realtime.
  const send = useCallback(async (command: Parameters<typeof runtimeSend>[0], id?: string) => {
    const ok = await runtimeSend(command, id);
    if (ok && command.type !== 'presence') broadcastSync();
    return ok;
  }, [runtimeSend, broadcastSync]);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [preferredQuality, setVideoQuality] = useStudioVideoQuality();
  const [compatibleRetry, setCompatibleRetry] = useState(false);
  const [useCompatible, setUseCompatible] = useState(false);
  const videoQuality = useCompatible ? 'compatible' : preferredQuality;
  const [shareStats, setShareStats] = useState<StudioShareStats | null>(null);
  const refreshCallDevices=useCallback(()=>zoom.current?.command('get-devices'),[]);
  useEffect(() => { alive.current = true; const generation=joinGeneration.current; return () => { alive.current = false; generation.value++; void studioCapture.clear().catch(() => console.warn('[Estudio] No se pudieron liberar los vínculos al cerrar.')); }; }, []);
  const authorized = !!runtime.snapshot;
  const stopMedia = media.stop;
  useEffect(() => { if (!authorized) stopMedia(); }, [authorized, stopMedia]);
  useEffect(() => {
    if (!sessionClosed.current) return;
    joinGeneration.current.value++;
    zoom.current?.command('leave'); stopMedia();
    requestPending.current = false;
    setJoin(null); setConnected(false); setZoomPending(false); setShowRecordingNotice(false);
  }, [runtime.snapshot?.session_status, stopMedia]);
  const { organization_slug, session_id } = reference;
  // El transporte espera 25 s. Acotar también la espera del renderer si el IPC no vuelve.
  useEffect(() => {
    if (!zoomPending || join) return;
    const generation = joinGeneration.current.value;
    const timer = window.setTimeout(() => {
      if (!requestPending.current || generation !== joinGeneration.current.value) return;
      joinGeneration.current.value++;
      requestPending.current = false;
      setZoomPending(false);
      setZoomError('Learning no confirmó el acceso a Zoom en 30 segundos. Reintenta conectar la sesión.');
    }, 30000);
    return () => window.clearTimeout(timer);
  }, [zoomPending, join]);
  const connectZoom = useCallback(async (recordingNoticeAccepted = false, compatible = false) => {
    if (!authorized || sessionClosed.current || requestPending.current || zoomPending || join) return;
    if (canManage && !recordingNoticeAccepted) {
      setShowRecordingNotice(compatible ? 'compatible' : 'normal');
      return;
    }
    const generation = ++joinGeneration.current.value;
    requestPending.current = true;
    setZoomPending(true);
    setZoomError('');
    const result = await studioOperation({ organization_slug, session_id }, canManage
      ? { type: 'zoom', recording_notice_version: STUDIO_RECORDING_NOTICE_VERSION }
      : { type: 'zoom' });
    if (!alive.current || generation !== joinGeneration.current.value || sessionClosed.current) return;

    requestPending.current = false;
    if (!result.success || !result.zoom) {
      setZoomError(result.success ? 'Learning no devolvió acceso a la conexión audiovisual.' : result.error);
      setZoomPending(false);
      return;
    }
    if (!canManage && result.zoom.provider === 'zoom-video' && currentStatus.current === 'scheduled') {
      setZoomPending(false);
      return;
    }
    stopMedia();
    setUseCompatible(compatible);
    setCompatibleRetry(false);
    setJoin(result.zoom);
  }, [authorized, canManage, join, organization_slug, session_id, stopMedia, zoomPending]);

  useEffect(() => {
    const phase = sessionStatus === 'scheduled' ? 'scheduled' : 'open';
    if (!authorized || canManage || academicClosed || zoomPending || join || automaticAttempt.current === phase) return;
    // Aplaza la solicitud hasta que termine el montaje, también en StrictMode.
    const timer = window.setTimeout(() => {
      automaticAttempt.current = phase;
      void connectZoom();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [academicClosed, authorized, canManage, connectZoom, join, sessionStatus, zoomPending]);

  function retry() {
    if (zoomError && !zoomConnected) {
      void connectZoom();
      return;
    }
    setZoomError('');
    if (!zoomConnected) setJoin(null);
    void runtime.reconnect();
  }
  // Salir del aula descarta también el guion del teleprompter flotante.
  function leave(callback: () => void) { joinGeneration.current.value++; zoom.current?.command('leave'); media.stop(); void window.teleprompter?.close(); callback(); }
  const inCall = zoomConnected || zoomPending || !!join;
  // Volver conserva la llamada en segundo plano: el grupo sigue recibiendo la clase.
  function back() { if (inCall && onMinimize) { setConfirmLeave(false); onMinimize(); } else leave(onBack); }
  function close() { if (inCall && runtime.snapshot?.can_manage) setConfirmLeave(true); else leave(onClose); }
  const snapshot = runtime.snapshot;
  const visibleError = zoomError || runtime.error || media.error;
  if (!snapshot) return <section className="learning-workspace"><header className="learning-workspace-toolbar"><button type="button" aria-label="Volver a mis sesiones" onClick={() => leave(onBack)}><LiveIcon name="back" /></button><button type="button" aria-label="Cerrar aula" onClick={() => leave(onClose)}><LiveIcon name="close" /></button></header><div className="learning-workspace-canvas learning-workspace-state" role="region" aria-label="Espacio de la sesión">{runtime.error ? <div className="learning-workspace-status" role="alert"><LiveIcon name="video" /><h2>Tu aula aún no está disponible</h2><p>{runtime.error}</p><button type="button" onClick={() => void runtime.reconnect()}>Reintentar</button></div> : <p className="learning-workspace-status" role="status">Conectando con tu sesión…</p>}</div></section>;
  if (academicClosed) return <section className="learning-workspace" aria-label="Sesión cerrada">
    <header className="learning-workspace-toolbar">
      <button type="button" onClick={() => leave(onBack)}>Volver a mis sesiones</button>
      <button type="button" onClick={() => leave(onClose)}>Cerrar aula</button>
    </header>
    <StudioLifecycleNotice status={snapshot.session_status} connected={false} busy={false} refresh={() => void runtime.refresh()} />
    {/* Al terminar la clase se invita una vez al participante a calificarla; es opcional. */}
    {!snapshot.can_manage && snapshot.session_status === 'ended' && <EndedSessionRating reference={reference} snapshot={snapshot} />}
  </section>;
  const zoomStage = join ? <StudioZoomFrame ref={zoom} join={join} participant={!snapshot.can_manage} onMedia={setZoomMedia} onShare={setZoomSharing} onVisual={setCallVisual} onRecording={setRecordingStatus} onControls={setCallControls} onDevices={setCallDeviceList} onRooms={setRoomsStatus} onCaption={setCaption} onSignal={calls.onSignal} onRoster={calls.onRoster} onAudioNotice={calls.onAudioNotice} onSignalError={calls.onSignalError} onShareStats={setShareStats} onRoomError={(detail,code)=>{roomError.current={detail,code};}} key={videoQuality} quality={videoQuality} onStatus={(connected, error, offerCompatible) => { if (sessionClosed.current) return; setCompatibleRetry(!!offerCompatible); setConnected(connected); setZoomPending(false); if (!connected) { setJoin(null); setCallVisual(undefined); setRecordingStatus(null); setZoomSharing(false); setCallControls({camera:false,captions:false,captionsEnabled:false}); setCaption(null); setCallDeviceList(null); setShareStats(null); } if (error) setZoomError(error); else if (!connected && !snapshot.can_manage) setZoomError('Se interrumpió la transmisión de la clase.'); }} /> : null;
  return <StudioRuntimeContext.Provider value={{ ...runtime, send, snapshot, reference }}><StudioMediaContext.Provider value={{ ...media, configureProgramAudio:setProgramAudio,programAudioAvailable:join?.provider==='zoom-video',visitRoom,roomNotice,retryRoomAudio,dismissRoomNotice,roomMainFallback,roomsStatus,retryRooms:syncRooms, zoomConnected, zoomPending, connectZoom: () => void connectZoom(), zoomStage, zoomMic: zoomMedia.mic, zoomCamera: zoomMedia.camera, zoomSharing, callVisual, recordingStatus, setCallView, startZoomShare: join?.provider === 'zoom-video' ? () => zoom.current?.command('start-share') : undefined, stopZoomShare: () => zoom.current?.command('stop-share'), listenZoom: join?.provider === 'zoom-video' ? () => zoom.current?.command('listen') : undefined, muteZoom: () => zoom.current?.command('toggle-mic'), toggleZoomCamera: () => zoom.current?.command('toggle-camera'), callControls, callDevices:callDeviceList, refreshCallDevices, selectCallDevice:(choice)=>zoom.current?.command('select-device',choice), caption, calls, shareStats: zoomSharing || callVisual?.remoteShare ? shareStats : null, videoQuality, setVideoQuality: (next) => {
      if (next === videoQuality) return;
      // El iframe se vuelve a montar con la otra variante y reingresa con el mismo acceso.
      setShareStats(null); setZoomSharing(false); setCallVisual(undefined);
      if (join) { setConnected(false); setZoomPending(true); }
      setUseCompatible(false); setCompatibleRetry(false); setVideoQuality(next);
    }, setCaptions: (enabled) => { if (!enabled) setCaption(null); zoom.current?.command('captions', enabled); } }}><div className="studio-connected-root">
    <StudioLifecycleNotice status={snapshot.session_status} connected={zoomConnected} busy={runtime.busy} refresh={() => void runtime.refresh()} />
    {visibleError && <div className="studio-runtime-error" role="alert">{visibleError}<button type="button" disabled={zoomPending} onClick={retry}>Reintentar</button>
      {compatibleRetry && zoomError && !join && !zoomConnected && <button type="button" disabled={zoomPending} onClick={() => {
        void connectZoom(false, true);
      }}>Reintentar en modo compatible</button>}</div>}
    {snapshot.can_manage&&snapshot.state.rooms.length>0&&zoomConnected&&<p role="status" className="studio-muted">{join?.provider!=='zoom-video'?'Las salas académicas están preparadas. Gestiona el audio y video desde la llamada.':roomsStatus?.reason==='assignment_revocation'?'Cierra y vuelve a abrir las salas para completar el retiro de asignaciones de audio y video.':roomsStatus?.status==='ready'?'Salas de audio y video preparadas.':roomsStatus?.status==='unavailable'?(roomsStatus.detail?`Salas de audio y video no disponibles: ${roomsStatus.detail}`:'Esta cuenta no tiene habilitadas las salas de audio y video.'):roomsStatus?.status==='error'?`No se pudieron preparar las salas de audio y video${roomsStatus.detail?`: ${roomsStatus.detail}`:'.'}`:roomsStatus?.missing?`Esperando la conexión audiovisual de ${roomsStatus.missing} participantes.`:roomsStatus?.detail?`Preparando salas de audio y video: ${roomsStatus.detail}`:'Preparando salas de audio y video…'}</p>}
    {snapshot.can_manage ? <InstructorStudio title={snapshot.title} instructorName={snapshot.state.members.find((member) => member.user_id === snapshot.user_id)?.name || 'Instructor'} onClose={close} onBack={back} /> : <ParticipantStudio onClose={close} onBack={back} />}
    {confirmLeave && <StudioLeaveDialog onStay={() => setConfirmLeave(false)} onMinimize={onMinimize ? back : undefined} onLeave={() => { setConfirmLeave(false); leave(onClose); }} />}
    {showRecordingNotice && snapshot.can_manage && <StudioRecordingNotice
      onClose={() => setShowRecordingNotice(false)}
      onAccept={() => { setShowRecordingNotice(false); void connectZoom(true, showRecordingNotice === 'compatible'); }}
    />}
  </div></StudioMediaContext.Provider></StudioRuntimeContext.Provider>;
}
