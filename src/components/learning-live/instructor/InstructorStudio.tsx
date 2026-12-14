import { studioConnectionLabel } from '../studio-connection-label';
import { useStudioDimensions } from '../useStudioDimensions';
import { StudioResizeHandle } from '../StudioResizeHandle';
import { useRef,useState,type CSSProperties } from 'react';
import { useStudioRuntime } from './StudioRuntimeContext';
import { useStudioMediaRuntime } from './StudioMediaContext';
import { LiveIcon } from '../LiveIcon';
import { StudioChat } from './StudioChat';
import { StudioActivities } from './StudioActivities';
import { RoomViewControls } from '../rooms/RoomViewControls';
import { useRoomView } from '../rooms/useRoomView';
import { RoomWorkspace } from '../rooms/RoomWorkspace';
import { InstructorRoomPanel } from '../rooms/InstructorRoomPanel';
import { StudioPreview } from './StudioPreview';
import { StudioMediaDock } from './StudioMediaDock';
import { useStudioScenes } from './useStudioScenes';
import { useStudioSceneSharing } from './useStudioSceneSharing';
import {StudioProgramControls} from './StudioProgramControls';
import { useStudioProgram } from './useStudioProgram';
import { StudioCallParticipants } from './StudioCallParticipants';
import type { StudioExamples, StudioRoom, StudioViewMode } from './studio-types';
import './instructor-studio.css';
import './studio-panels.css';
import './studio-controls.css';
import './studio-scenes.css';

export function InstructorStudio({ title = 'Estudio de la sesión', instructorName = 'Instructor', examples, onBack, onClose }: {
  title?: string; instructorName?: string; examples?: StudioExamples; onBack: () => void; onClose: () => void;
}) {
  const layoutRef=useRef<HTMLDivElement>(null),layoutSize=useStudioDimensions(layoutRef);
  const [leftWidth,setLeftWidth]=useState(310),[rightWidth,setRightWidth]=useState(310);
  const usable=Math.max(784,layoutSize.width||1280);
  const actualRight=Math.max(220,Math.min(rightWidth,700,usable-220-320-24));
  const maxLeft=Math.max(220,Math.min(700,usable-actualRight-320-24));
  const actualLeft=Math.max(220,Math.min(leftWidth,maxLeft));
  const maxRight=Math.max(220,Math.min(700,usable-actualLeft-320-24));
  const runtime = useStudioRuntime();
  const media = useStudioMediaRuntime();
  const scenes = useStudioScenes(examples?.scenes ?? runtime?.snapshot.state.scenes.map((scene) => ({ ...scene, assetUrl: scene.asset_path ? runtime.snapshot.asset_urls[scene.asset_path] : undefined })),runtime?`${runtime.snapshot.user_id}:${runtime.reference?.session_id??runtime.snapshot.session_id}`:undefined);
  const { bindCanvas, ...program } = useStudioProgram(media?.configureProgramAudio,!!media?.zoomSharing);
  const programEnabled = program.state !== 'idle';
  const [viewMode, setViewMode] = useState<StudioViewMode>('combined');
  const [roomsPanel, setRoomsPanel] = useState(false);
  function openRoomsPanel() { setRoomsPanel(true); setMobilePanel('preview'); }
  const [localRooms, setRooms] = useState<StudioRoom[]>([]);
  const [localRoomId, setActiveRoomId] = useState<string | null>(null);
  const rooms = runtime ? runtime.snapshot.state.rooms.map((room) => ({ id: room.id, name: room.name, participants: room.user_ids.length })) : localRooms;
  const activeRoomId = runtime ? runtime.snapshot.state.members.find((member) => member.user_id === runtime.snapshot.user_id)?.room_id ?? null : localRoomId;
  const activeRoom = rooms.find((room) => room.id === activeRoomId) ?? null;
  const visitingRoom = !!activeRoom && !!runtime;
  const showRoomView = visitingRoom && !roomsPanel;
  const roomView = useRoomView(layoutSize.width > 0 && layoutSize.width <= 960);
  function showRoomGallery() { setRoomsPanel(false); setMobilePanel('preview'); }
  function updateRooms(next: StudioRoom[]) { if (runtime) { if (!next.length) void runtime.send({ type: 'close_rooms' }); return; } setRooms(next); setActiveRoomId(null); }
  function visitRoom(id: string | null) { if (id && !rooms.some((room) => room.id === id)) return; if (media?.visitRoom) void media.visitRoom(id); else if (runtime) void runtime.send({ type: 'presence', room_id: id }); else setActiveRoomId(id); setMobilePanel('preview'); }
  const [localMic, setMic] = useState(false);
  const [localCamera, setCamera] = useState(!!examples);
  const [localScreen, setScreen] = useState(!!examples);
  const [rehearsal, setRehearsal] = useState(false);
  const [mobilePanel, setMobilePanel] = useState<'preview' | 'chat' | 'activities'>('preview');
  const [callPeople, setCallPeople] = useState(false);
  const hands = media?.calls?.hands ?? [];
  const mic = media ? media.zoomConnected ? media.zoomMic : !!media.mic : localMic;
  const camera = media ? media.zoomConnected ? media.zoomCamera : !!media.camera : localCamera;
  // Con la llamada conectada, «Compartiendo» solo refleja lo que el grupo recibe, no una vista local.
  const screen = media ? media.zoomConnected ? media.zoomSharing : !!media.screen : localScreen;
  const { sceneError, scenePending, selectScene, addScene, relinkScene, removeScene, shareScene } = useStudioSceneSharing(scenes, media, () => setScreen(!localScreen));
  const [programNotice, setProgramNotice] = useState('');
  function removePreparedScene(id: string) {
    if (program.pending || programEnabled && program.programScene?.id === id) { setProgramNotice('Cambia primero la escena en programa antes de quitarla.'); return; }
    if (programEnabled) scenes.removeScene(id); else removeScene(id);
  }
  function stopProgram() { if (media?.zoomSharing) media.stopZoomShare(); program.stop(); }
  /** Solo las láminas académicas importadas se publican; las escenas locales no salen del estudio. */
  function publishScene(id: string) {
    const state = runtime?.snapshot.state;
    if (!runtime || !state?.scenes.some((scene) => scene.id === id) || state.active_scene_id === id) return;
    void runtime.send({ type: 'select_scene', scene_id: id });
  }
  async function showScene(id: string) {
    if (program.pending || scenePending) return;
    const scene = scenes.scenes.find((item) => item.id === id);
    if (!scene) return;
    if (!programEnabled) { if (await selectScene(id)) publishScene(id); return; }
    if (await program.take(scene)) { scenes.selectScene(id); publishScene(id); setProgramNotice(''); }
  }
  function startProgram() {
    const scene = scenes.activeScene;
    if (!scene || media?.zoomSharing || program.pending || scenePending) return;
    media?.stopScreen();
    void program.take(scene, true).then((ok) => { if (ok) publishScene(scene.id); });
  }
  function sharePreparedScene() {
    if (!programEnabled) { void shareScene(); return; }
    if (media?.zoomSharing) media.stopZoomShare();
    else if (program.state === 'ready' && media?.zoomConnected && media.startZoomShare) media.startZoomShare();
    else setProgramNotice('La salida continua está preparada. Pulsa Compartir en la llamada para transmitirla.');
  }
  const recordingLabel = media?.recordingStatus === 'Recording' ? 'Grabación en curso'
    : media?.recordingStatus === 'Paused' ? 'Grabación pausada'
      : media?.recordingStatus === 'Stopped' ? 'Grabación detenida' : 'Verificando grabación…';
  const participants = runtime ? runtime.snapshot.state.members.filter((member) => !member.instructor).length : examples?.participants ?? 0;
  return <section className={`instructor-studio show-${mobilePanel}${roomsPanel || visitingRoom ? ' studio-rooms-open' : ''}${visitingRoom ? ' studio-visiting-room' : ''}`} aria-label="Estudio del instructor"><header className="studio-topbar"><div className="studio-session-heading"><button className="studio-icon-button" aria-label="Volver a mis sesiones" onClick={onBack}><LiveIcon name="back" /></button><span className="studio-brand-mark"><LiveIcon name="book" /></span><div><span>SOFLIA LEARNING <i>/</i> ESTUDIO DEL INSTRUCTOR</span><h1 title={title}>{title}</h1></div></div><div className="studio-topbar-actions">{hands.length > 0 && <button className="studio-hands-pill" aria-label={`${hands.length} ${hands.length === 1 ? 'mano levantada' : 'manos levantadas'}: ${hands.map(hand => hand.name).join(', ')}`} onClick={() => setCallPeople(true)}><LiveIcon name="hand" />{hands.length === 1 ? hands[0].name : hands.length}</button>}<span className="studio-sr-only" role="status">{hands.length ? `${hands[hands.length - 1].name} levantó la mano` : ''}</span>{media?.programAudioAvailable && media.zoomConnected && <span role="status" className="studio-recording-status" data-recording={media.recordingStatus === 'Recording'}>{recordingLabel}</span>}<>{runtime && <button className="studio-icon-button" aria-label="Gestionar salas de trabajo" aria-pressed={roomsPanel} onClick={() => { if(roomsPanel) setRoomsPanel(false); else openRoomsPanel(); }}><LiveIcon name="users" /></button>}{runtime && <button className="studio-icon-button" aria-label="Actualizar estudio" disabled={runtime.busy} onClick={() => void runtime.refresh()}><LiveIcon name="refresh" /></button>}</><button className={`studio-rehearse ${rehearsal ? 'is-rehearsing' : ''}`} disabled={media?.zoomPending || media?.zoomConnected || ['ended','cancelled'].includes(runtime?.snapshot.session_status || '')} onClick={() => media ? media.connectZoom() : setRehearsal(!rehearsal)}><i />{media ? studioConnectionLabel(media.zoomConnected, media.zoomPending, runtime?.snapshot.session_status) : rehearsal ? 'Detener ensayo' : 'Ensayar transmisión'}</button><button className="studio-icon-button" aria-label="Cerrar aula" onClick={onClose}><LiveIcon name="close" /></button></div></header>
    {showRoomView ? <RoomViewControls {...roomView} /> : <nav className="studio-mobile-nav" aria-label="Paneles del estudio"><button aria-pressed={mobilePanel === 'chat'} onClick={() => setMobilePanel('chat')}><LiveIcon name="chat" />Chat</button><button aria-pressed={mobilePanel === 'preview'} onClick={() => setMobilePanel('preview')}><LiveIcon name="video" />Transmisión</button><button aria-pressed={mobilePanel === 'activities'} onClick={() => setMobilePanel('activities')}><LiveIcon name="grid" />Actividades</button></nav>}
    {rehearsal && <div className="studio-rehearsal-notice" role="status">Ensayo local activo · tu grupo no recibe esta transmisión.</div>}
    {scenes.storageNotice&&<p role="status" className="studio-muted">{scenes.storageNotice}</p>}
    {sceneError && <div className="studio-rehearsal-notice" role="status">{sceneError}</div>}
    {programEnabled&&<StudioProgramControls camera={program.cameraOverlay} pending={program.cameraPending} audio={program.audioEnabled} audioAvailable={!!media?.programAudioAvailable} sharing={!!media?.zoomSharing} label={program.label} onCamera={()=>void program.toggleCamera()} onAudio={()=>void program.toggleAudio()} onLabel={program.updateLabel}/>}
    {programNotice && <div className="studio-rehearsal-notice" role="status">{programNotice}</div>}
    <div ref={layoutRef} className="studio-layout studio-resizable-layout studio-resizable-region"
      data-room-view={showRoomView ? roomView.view : undefined} data-room-expanded={showRoomView && roomView.expanded ? true : undefined} style={{'--studio-left-width':`${actualLeft}px`,'--studio-right-width':`${actualRight}px`} as CSSProperties}><div className={visitingRoom ? 'studio-room-sidebar room-split-sidebar' : 'studio-chat-slot'} hidden={showRoomView && roomView.view === 'video'}>
        {visitingRoom && <RoomWorkspace hidden={showRoomView && !roomView.activity} />}
        <StudioChat initialMessages={examples?.messages} room={activeRoom} hidden={showRoomView && !roomView.chat} /></div><StudioResizeHandle axis="width" side="before" label="Cambiar ancho del chat del instructor" value={actualLeft} min={220} max={maxLeft} onChange={setLeftWidth} onReset={()=>setLeftWidth(310)}/><StudioPreview hidden={showRoomView && roomView.expanded} roomsPanel={roomsPanel && runtime ? <InstructorRoomPanel onReturn={showRoomGallery} onVisit={showRoomGallery} /> : undefined} viewMode={viewMode} onViewMode={setViewMode} camera={camera} mic={mic} sceneBank={scenes} onSelect={(id) => void showScene(id)} onRemove={removePreparedScene} onAdd={addScene} onRelink={(id) => { if (programEnabled) setProgramNotice('Cierra la salida antes de cambiar un vínculo de pantalla.'); else void relinkScene(id); }} pending={scenePending || program.pending} output={{ active: programEnabled, pending: program.pending, sharing: !!media?.zoomSharing && programEnabled, error: program.error, canStart: !!scenes.activeScene && !media?.zoomSharing && !scenePending, start: startProgram, stop: stopProgram }} canvasRef={bindCanvas} instructorName={instructorName} room={activeRoom} /><StudioResizeHandle axis="width" side="after" label="Cambiar ancho de actividades del instructor" value={actualRight} min={220} max={maxRight} onChange={setRightWidth} onReset={()=>setRightWidth(310)}/><StudioActivities initialResources={examples?.resources} participants={participants} rooms={rooms} onRoomsChange={updateRooms} onOpenRooms={openRoomsPanel} /></div>
    <StudioMediaDock mic={mic} camera={camera} screen={screen} capturePending={scenePending || program.pending} onMic={() => media ? media.zoomConnected ? media.muteZoom() : void media.toggle('mic') : setMic(!mic)} onCamera={() => media ? media.zoomConnected ? media.toggleZoomCamera?.() : void media.toggle('camera') : setCamera(!camera)} onScreen={sharePreparedScene} onClose={onClose} participants={participants} rooms={rooms} activeRoom={activeRoom} onVisitRoom={visitRoom} onOpenRooms={runtime ? openRoomsPanel : undefined} onOpenParticipants={media?.calls ? () => setCallPeople(true) : undefined} hands={hands.length} />
    {callPeople && <StudioCallParticipants onClose={() => setCallPeople(false)} />}
  </section>;
}
