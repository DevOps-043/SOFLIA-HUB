import { ZoomVideo, VideoQuality } from './video-client';
import { videoJoinSchema } from '../../src/shared/live-studio.contract';
import { studioCallViewSchema } from '../../src/shared/studio-call';
import { manageZoomSharing } from './share-lifecycle';
import { callDevices } from './call-devices';
import { academicRooms, RoomSyncError } from './academic-rooms';
import { receiveProgramAudio } from './program-audio';
import { peopleInVideoRoom, roomVideoContext, roomVideoPage } from './room-video-context';
import { observeZoomJoin } from './join-diagnostic';
import { callSignals } from './call-signals';

export function videoAssetSource(pageUrl: string): string {
  const url = new URL(pageUrl);
  // El proveedor solo admite HTTP(S) para assets propios; otros esquemas
  // activan su fallback legado, incompatible con la versión instalada.
  return url.protocol === 'http:' || url.protocol === 'https:' ? new URL('./lib', url).href : 'Global';
}

/** El código 200 agrupa varios rechazos. Nunca reenviar el texto libre del proveedor. */
function joinFailureReason(error: unknown) {
  if (!error || typeof error !== 'object' || !('reason' in error)) return undefined;
  switch (error.reason) {
    case 'Verify JWT failed': return 'signature';
    case 'The token has expired, is over 2 days old, or is ineffective.': return 'expired';
    case 'This account does not exist or does not belong to you': return 'account';
    case 'Topic is invalid': return 'topic';
    case 'connection error': return 'connection';
    default: return undefined;
  }
}

/** Adaptador aislado: los listeners y recursos pertenecen a este iframe. */
export function start(initial: MessageEvent) {
  const args = videoJoinSchema.parse(initial.data.detail);
  const client = ZoomVideo.createClient();
  const rooms=academicRooms(client);
  let roomPlanReceived=false;
  const nonce = location.hash.slice(1), origin = initial.origin;
  const status = document.getElementById('status')!, root = document.getElementById('meeting')!;
  const emit = (type: string, detail?: unknown) => parent.postMessage({ source: 'soflia-zoom', nonce, type, detail }, origin === 'null' ? '*' : origin);
  let joined = false, disposed = false, audio = false, camera = false, shared = false, remoteShare = 0;
  const participant = initial.data.presentation === 'participant';
  const signals = callSignals(client, emit, checked, participant ? 'participant' : 'instructor');
  let speakerOnly = false;
  let autoplayBlocked = false;
  let captionsEnabled = false;
  let recordingTimer: ReturnType<typeof setTimeout> | undefined;
  let operations = Promise.resolve(), renders = Promise.resolve();
  const programAudio=receiveProgramAudio(emit);
  let stream: ReturnType<typeof client.getMediaStream>;
  let devices:ReturnType<typeof callDevices>;
  let joinTask: Promise<void> = Promise.resolve();
  if (initial.data.presentation === 'instructor') document.documentElement.classList.add('instructor-video-document');
  root.classList.add('video-session', initial.data.presentation === 'participant' ? 'participant-presentation' : 'instructor-presentation');
  const grid = document.createElement('video-player-container'); grid.className = 'video-grid';
  const paging = document.createElement('nav'); paging.className = 'video-grid-paging'; paging.hidden = true;
  paging.setAttribute('aria-label', 'Páginas de la galería');
  const previous = document.createElement('button'), next = document.createElement('button'), pageLabel = document.createElement('span');
  previous.textContent = 'Anterior'; next.textContent = 'Siguiente'; pageLabel.setAttribute('role', 'status');
  paging.append(previous, pageLabel, next);
  const share = document.createElement('video-player-container'); share.className = 'video-share'; share.hidden = true;
  let sdkPreview: HTMLVideoElement | HTMLCanvasElement;
  // Como Zoom y Meet, quien comparte no ve su propia captura: mostrarla dentro de la
  // pantalla compartida crea un espejo infinito que además obliga a recodificar cada cuadro.
  const sharingNotice = document.createElement('p');
  sharingNotice.className = 'share-monitor-notice'; sharingNotice.hidden = true; sharingNotice.setAttribute('role', 'status');
  sharingNotice.textContent = 'Estás compartiendo tu pantalla. Tu grupo la ve con normalidad.';
  root.append(share, sharingNotice, grid);
  const sharing = manageZoomSharing(navigator.mediaDevices, (active) => {
    shared = active;
    root.classList.toggle('has-local-share', active);
    sharingNotice.hidden = !active;
    emit('sharing', active);
  }, programAudio.ready);
  function failure() {
    status.hidden = false; status.textContent = 'No se pudo completar la acción. Revisa los permisos del dispositivo y la conexión.';
    emit('action-error');
  }
  async function checked(result: unknown) { const value = await result; if (value && typeof value === 'object' && ('type' in value || value instanceof Error)) throw value; }
  const roomFailure = (error: unknown) => (error instanceof RoomSyncError ? error.detail : 'La llamada no confirmó el cambio de sala.').slice(0, 240);
  /** El panel decide con el código si silencia (sala inminente) o deja el audio del grupo principal. */
  const roomCode = (error: unknown) => error instanceof RoomSyncError ? error.code : 'error';
  /** Cerrar y reabrir salas depende de eventos del SDK; un sondeo acotado evita esperar para siempre. */
  const ROOM_RETRY_MS = 1500, ROOM_RETRY_LIMIT = 10;
  let roomRetry: ReturnType<typeof setTimeout> | undefined, roomRetries = 0;
  /** Sala académica elegida: el audio y video entra en cuanto el SDK abre o invita a la sala. */
  let desiredRoom: string | null = null;
  /** Un fallo de salas, también un plan inválido, se informa como estado con motivo; no como error genérico de medios. */
  async function syncRooms(update?: { plan: unknown }) {
    if (update) {
      try { rooms.setPlan(update.plan); roomPlanReceived = true; roomRetries = 0; }
      catch { return { status: 'error' as const, missing: 0, detail: 'El plan de salas recibido no es válido.' }; }
    }
    try { return await rooms.sync(); }
    catch (error) { return { status: 'error' as const, missing: 0, detail: roomFailure(error) }; }
  }
  function publishRooms(result: Awaited<ReturnType<typeof syncRooms>>) {
    emit('rooms-status', result);
    clearTimeout(roomRetry);
    // Espera sin ausentes o «no disponible» por anfitrión o cuenta: el estado del SDK puede llegar después de conectar.
    const recheck = result.status === 'waiting' ? !result.missing : result.status === 'unavailable' && !result.reason;
    if (!recheck) { roomRetries = 0; return; }
    if (roomRetries >= ROOM_RETRY_LIMIT) return;
    roomRetries++;
    roomRetry = setTimeout(() => { if (roomPlanReceived) roomAction(async () => publishRooms(await syncRooms())); }, ROOM_RETRY_MS);
  }
  function action(task: () => Promise<void>) {
    operations = operations.then(async () => { if (joined && !disposed) { await task(); media(); } }).catch(() => failure());
  }
  /** Las salas usan su propia cola: micrófono, cámara o pantalla sin respuesta no bloquean visitas ni sincronización. */
  let roomOperations = Promise.resolve();
  function roomAction(task: () => Promise<void>) {
    roomOperations = roomOperations.then(async () => { if (joined && !disposed) { await task(); media(); } }).catch(() => failure());
  }
  /** Entra a la sala deseada si el SDK ya lo permite; si no, se reintenta con el próximo evento de salas. */
  async function joinDesiredRoom() {
    const target = desiredRoom, active = currentSubsession();
    // Durante un cambio en curso no se pide otra entrada: el SDK la duplicaría.
    if (!target || switchingRoom || String(active?.userStatus) === 'joining' || roomVideoContext(active) === target) return;
    try { await rooms.visit(target); render(); }
    catch { /* La sala académica sigue activa; el aviso del panel explica la espera. */ }
  }
  async function listen() {
    if (!participant || audio || (speakerOnly && !autoplayBlocked)) return;
    if (speakerOnly) {
      await checked(stream.stopAudio());
      speakerOnly = false;
    }
    if (disposed) return;
    autoplayBlocked = false;
    const { speakerId } = devices.audioOptions();
    await checked(stream.startAudio({ speakerOnly: true, ...(speakerId ? { speakerId } : {}) }));
    speakerOnly = true;
  }
  async function toggleMicrophone() {
    if (audio) {
      if (client.getCurrentUserInfo()?.muted) { if (signals.unmuteBlocked()) return; await checked(stream.unmuteAudio()); }
      else await checked(stream.muteAudio());
      return;
    }

    const wasListening = speakerOnly;
    if (wasListening) {
      await checked(stream.stopAudio());
      speakerOnly = false;
    }
    if (disposed) return;
    try {
      await checked(stream.startAudio(devices.audioOptions()));
      audio = true;
    } catch (error) {
      try { if (wasListening && !disposed) await listen(); }
      finally { if (!disposed) controls(); }
      throw error;
    }
  }
  async function startShare() {
    if (shared) return;
    try { await checked(stream.startShareScreen(sdkPreview)); }
    catch (error) { sharing.stop(); throw error; }
  }
  function media() {
    const user = client.getCurrentUserInfo(); camera = !!user?.bVideoOn;
    emit('media', { mic: audio && !user?.muted, camera });
    reportDevices();
    controls();
  }
  function reportDevices(){try{if(devices)emit('call-devices',devices.list());}catch{/* La lista puede no estar disponible antes de autorizar los dispositivos. */}}
  function controls() {
    let available = false;
    try { const state = client.getLiveTranscriptionClient().getLiveTranscriptionStatus(); available = !!state?.isLiveTranscriptionEnabled && !state.isHostDisableCaptions; }
    catch { /* La ausencia de captions no bloquea los medios de la llamada. */ }
    if (!available) captionsEnabled = false;
    emit('call-controls', { camera: true, captions: available, captionsEnabled, ...(participant ? { listening: audio || (speakerOnly && !autoplayBlocked) } : {}) });
  }
  let publishedRoom: string | null | undefined;
  let switchingRoom = false;
  const currentSubsession = () => client.getSubsessionClient().getCurrentSubsession();
  const currentRoom = () => switchingRoom ? undefined : roomVideoContext(currentSubsession());
  function reportVisual() {
    // La cámara propia cuenta: el escenario del participante la muestra en la ventana pequeña sobre la lámina.
    emit('visual', { cameras: videos.size > 0, remoteShare: !!remoteShare, roomId: publishedRoom, ...(participant ? { tiles: grid.childElementCount } : {}) });
  }
  async function stopShare() {
    if (shared) sharing.stop();
    if (joined) await checked(stream.stopShareScreen());
    media();
  }
  const videos = new Map<number, HTMLElement>();
  let galleryRoom: string | null | undefined, page = 0;
  previous.onclick = () => { page--; render(); };
  next.onclick = () => { page++; render(); };

  async function showRemoteShare(userId: number, scope: string | null) {
    if (disposed || scope !== currentRoom()) return;
    const next = userId === client.getCurrentUserInfo()?.userId ? 0 : userId;
    if (next === remoteShare) return;

    const previousShare = remoteShare;
    remoteShare = 0;
    share.replaceChildren();
    share.hidden = true;
    root.classList.remove('has-remote-share');
    reportVisual();
    if (previousShare) await stream.detachShareView(previousShare);
    if (!next || disposed || scope !== currentRoom()) return;

    const player = await stream.attachShareView(next);
    if (!(player instanceof HTMLElement)) throw new Error('Vista de pantalla compartida no disponible.');
    if (disposed || scope !== currentRoom()) {
      await stream.detachShareView(next);
      return;
    }
    share.append(player);
    remoteShare = next;
    share.hidden = false;
    root.classList.add('has-remote-share');
    reportVisual();
  }

  function render(refreshShare = false) {
    renders = renders.then(async () => {
      if (!joined || disposed) return;
      const subsession = currentSubsession();
      const scope = switchingRoom ? undefined : roomVideoContext(subsession);
      const roomChanged = scope !== galleryRoom;
      if (roomChanged) {
        publishedRoom = undefined; galleryRoom = scope; page = 0;
        grid.replaceChildren(); paging.remove();
        share.hidden = true; root.classList.remove('has-remote-share');
        reportVisual();
        const staleIds = [...videos.keys()]; videos.clear();
        await Promise.allSettled(staleIds.map(id => stream.detachVideo(id)));
        if (remoteShare) { const staleShare = remoteShare; remoteShare = 0; share.replaceChildren(); await stream.detachShareView(staleShare); }
      }
      if (scope === undefined || disposed || scope !== currentRoom()) return;
      root.classList.toggle('room-presentation', !!scope);
      const current = client.getCurrentUserInfo(), self = current?.userId;
      // El SDK no emite peer-video-state-change para la cámara propia: su estado sale del usuario actual.
      const videoOn = (user: { userId: number; bVideoOn?: boolean }) => user.userId === self ? !!current?.bVideoOn : !!user.bVideoOn;
      const users = [...new Map(client.getAllUser().map(user => [user.userId, user])).values()];
      const residents = scope && client.getSubsessionClient().getSubsessionList().find(room => room.subsessionId === subsession.subsessionId);
      const joinedGuids = new Set(residents ? residents.userList.flatMap(user => user.isInSubsession && user.userGuid ? [user.userGuid] : []) : []);
      // La galería muestra a todas las personas de la sesión principal, también sin cámara.
      const gallery = root.dataset.view === 'gallery', roster = !!scope || gallery;
      const candidates = scope ? peopleInVideoRoom(users, subsession.subsessionId, self, joinedGuids) : users.filter(user => !user.subsessionId && (gallery || videoOn(user)));
      // En el escenario del participante su propia vista va primero para quedar siempre visible en la tira.
      const selfFirst = participant && !roster;
      candidates.sort((a, b) => (selfFirst ? Number(b.userId === self) - Number(a.userId === self) : 0) || Number(b.isHost) - Number(a.isHost) || Number(videoOn(b)) - Number(videoOn(a)) || a.userId - b.userId);
      const selection = roomVideoPage(candidates, roster ? page : 0);
      page = selection.page;
      const visible = selection.people;
      if (roster && selection.pages > 1) {
        paging.hidden = false;
        if (!paging.isConnected) root.append(paging);
      } else paging.remove();
      previous.disabled = page === 0; next.disabled = page + 1 >= selection.pages;
      pageLabel.textContent = `Página ${page + 1} de ${selection.pages}`;
      const cameraIds = new Set(visible.filter(videoOn).map(user => user.userId));
      for (const [id, player] of videos) {
        if (cameraIds.has(id)) continue;
        player.remove(); videos.delete(id);
        await stream.detachVideo(id);
      }
      let position = 0;
      for (const user of visible) {
        if (disposed || scope !== currentRoom()) return;
        if (videos.has(user.userId) || !videoOn(user)) continue;
        try {
          const player = await stream.attachVideo(user.userId, VideoQuality.Video_360P);
          if (!(player instanceof HTMLElement)) continue;
          if (disposed || scope !== currentRoom()) { await stream.detachVideo(user.userId); return; }
          videos.set(user.userId, player);
        } catch { /* Una cámara que no se puede cargar conserva su ficha. */ }
      }
      if (disposed || scope !== currentRoom()) return;
      const displayed = new Set(visible.map(user => String(user.userId)));
      for (const tile of Array.from(grid.children)) if (!displayed.has((tile as HTMLElement).dataset.userId ?? '')) tile.remove();
      for (const user of visible) {
        const id = String(user.userId);
        const tile = grid.querySelector<HTMLElement>(`[data-user-id="${id}"]`) ?? document.createElement('div');
        tile.dataset.userId = id; tile.className = 'video-tile';
        const player = videos.get(user.userId);
        const person = document.createElement('span'); person.className = 'video-tile-name';
        person.textContent = `${user.displayName}${(roster || participant) && user.userId === self ? ' (tú)' : ''}${roster && user.muted ? ' · Silenciado' : ''}`;
        // Sin video dibujable (cámara apagada o que no cargó) se muestra inicial y nombre, nunca un recuadro negro.
        if (!player) {
          const initial = document.createElement('div'); initial.className = 'video-tile-initial';
          initial.textContent = user.displayName.slice(0, 1).toLocaleUpperCase(); initial.setAttribute('aria-hidden', 'true');
          tile.replaceChildren(initial, person);
        } else if (player) {
          if (tile.firstChild !== player) tile.replaceChildren(player, person);
          else tile.querySelector('.video-tile-name')?.replaceWith(person);
        }
        if (tile.firstChild) {
          const atPosition = grid.children.item(position++);
          if (atPosition !== tile) grid.insertBefore(tile, atPosition);
        }
      }
      publishedRoom = scope;
      grid.style.visibility = '';
      reportVisual(); media();
      if (roomChanged || refreshShare) {
        const active = stream.getActiveShareUserId();
        const people = scope ? candidates : users.filter(user => !user.subsessionId);
        if (people.some(user => user.userId === active)) await showRemoteShare(active, scope);
        else await showRemoteShare(0, scope);
      }
    }).catch(() => { if (!disposed) failure(); });
  }
  async function dispose() {
    if (disposed) return;
    disposed = true;
    clearTimeout(recordingTimer); clearTimeout(roomRetry); sharing.dispose(); programAudio.close(); signals.dispose(); window.removeEventListener('message', receive);
    try { await joinTask; await operations; await roomOperations; await renders; if (joined) await checked(client.leave()); }
    catch { /* La destrucción del cliente libera los recursos aunque la red falle. */ }
    finally { joined = false; await ZoomVideo.destroyClient(); root.replaceChildren(); emit('disconnected'); }
  }
  function receive(event: MessageEvent) {
    if (event.source !== parent || event.origin !== origin || event.data?.nonce !== nonce || event.data?.source !== 'soflia-studio') return;
    const { type, detail } = event.data;
    if (type === 'set-view') {
      const view = studioCallViewSchema.safeParse(detail);
      if (view.success && root.dataset.view !== view.data) { root.dataset.view = view.data; page = 0; render(); }
      return;
    }
    if(type==='program-audio-stop'){programAudio.close();return;}
    if(type==='program-audio-pending'){if(joined&&!disposed)try{programAudio.expect(detail);}catch{failure();}return;}
    if(type==='program-audio-offer'){if(joined&&!disposed)void programAudio.offer(detail).catch(()=>{if(!disposed)failure();});return;}
    if (type === 'leave') void dispose();
    else if (type === 'start-share') action(startShare);
    else if (type === 'stop-share') { sharing.stop(); action(stopShare); }
    else if (type === 'mute') action(async () => { if (audio) await checked(detail ? stream.muteAudio() : stream.unmuteAudio()); });
    else if (type === 'listen') action(listen);
    else if (type === 'toggle-mic') action(toggleMicrophone);
    else if (type === 'toggle-camera') action(async () => {
      if (camera) await checked(stream.stopVideo());
      // La vista propia del participante se ve en espejo (solo localmente, como en Zoom).
      else await checked(stream.startVideo({ ...devices.videoOptions(), ...(participant ? { mirrored: true } : {}) }));
      render();
    });
    else if (type === 'get-devices') action(async()=>{reportDevices();});
    // Las señales no esperan la cola de medios: una mano no debe aguardar al micrófono.
    else if (type === 'signal') { if (joined && !disposed) void signals.send(detail).catch(() => { if (!disposed) emit('signal-error'); }); }
    else if (type === 'moderate') action(() => signals.moderate(detail));
    else if (type === 'select-device') action(async()=>{await devices.select(detail);});
    else if (type === 'captions' && typeof detail === 'boolean') action(async () => {
      const transcription = client.getLiveTranscriptionClient();
      const state = transcription.getLiveTranscriptionStatus();
      if (detail && (!state.isLiveTranscriptionEnabled || state.isHostDisableCaptions)) throw new Error('Subtítulos no disponibles.');
      if (detail) await checked(transcription.startLiveTranscription());
      captionsEnabled = detail; controls();
    });
    else if(type==='sync-rooms')roomAction(async()=>{publishRooms(await syncRooms({plan:detail}));});
    else if(type==='visit-room'){
      const room=detail?.room_id,request=detail?.request_id;
      if(typeof request!=='string'||!/^[-a-f0-9]{36}$/.test(request))return;
      if(room!==null&&(typeof room!=='string'||!/^[-a-f0-9]{36}$/.test(room))){emit('room-error',{request_id:request,detail:'Sala inválida.',code:'error'});return;}
      if(!joined||disposed){emit('room-error',{request_id:request,detail:'La llamada todavía no está conectada.',code:'error'});return;}
      roomAction(async()=>{
        desiredRoom=room;
        // Una visita fallida responde de inmediato con su motivo; no deja esperar al panel.
        try{await rooms.visit(room);}
        catch(error){
          // Mientras espera la sala elegida no se queda en el audio de otro equipo.
          const active=roomVideoContext(currentSubsession());
          if(room!==null&&active&&active!==room){try{await rooms.visit(null);render();}catch{/* Mejor esfuerzo: el motivo original es el que importa. */}}
          emit('room-error',{request_id:request,detail:roomFailure(error),code:roomCode(error)});return;
        }
        render();emit('room-joined',{room_id:room,request_id:request});
      });
    }
  }
  window.addEventListener('message', receive);
  window.addEventListener('pagehide', () => { void dispose(); }, { once: true });
  let failedBeforeJoin = false;
  client.on('connection-change', event => {
    if (event.state === 'Closed' || event.state === 'Fail') {
      // Zoom puede emitir Fail antes de que join devuelva el código del rechazo.
      if (!joined) failedBeforeJoin = true;
      else void dispose();
      return;
    }
    if (event.state === 'Reconnecting' && ['join breakout room', 'move to breakout room', 'back to main session'].includes(event.reason ?? '')) {
      switchingRoom = true;
      grid.style.visibility = 'hidden';
      share.hidden = true;
      publishedRoom = undefined;
      reportVisual();
    }
    if (event.state === 'Connected') switchingRoom = false;
    if (joined && !disposed) render(event.state === 'Connected');
  });
  // Al ingresar, la lista de usuarios puede llegar después de la pantalla activa.
  client.on('user-added', () => render(!remoteShare));
  client.on('user-updated', changes => {
    render();
    if (!roomPlanReceived || disposed || !joined || !changes?.length) return;
    const selfId = client.getCurrentUserInfo()?.userId;
    if (changes.some(change => change.userId === selfId && (change.isHost !== undefined || change.isManager !== undefined))) {
      roomAction(async () => publishRooms(await syncRooms()));
    }
  });
  for (const name of ['user-removed', 'peer-video-state-change', 'subsession-user-update', 'subsession-state-change'] as const) {
    client.on(name, () => render());
  }
  for(const name of ['user-added','main-session-user-updated','subsession-state-change'] as const)client.on(name,()=>{
    if(roomPlanReceived&&!disposed&&joined)roomAction(async()=>{publishRooms(await syncRooms());});
  });
  // El participante recibe la invitación al abrirse las salas; el anfitrión, el cambio de estado.
  for(const name of ['subsession-invite-to-join','subsession-state-change'] as const)client.on(name,()=>{
    if(desiredRoom&&!disposed&&joined)roomAction(joinDesiredRoom);
  });
  client.on('video-capturing-change', () => { if (joined && !disposed) render(); });
  client.on('device-change',()=>{if(joined&&!disposed)reportDevices();});
  client.on('auto-play-audio-failed', () => {
    if (!participant || audio || disposed || !joined) return;
    autoplayBlocked = true;
    controls();
  });
  for (const name of ['caption-status', 'caption-enable', 'caption-host-disable'] as const) client.on(name, () => { if (joined && !disposed) controls(); });
  client.on('caption-message', event => {
    if (captionsEnabled && !disposed) emit('caption', { text: event.text.slice(0, 2000), speaker: event.displayName.slice(0, 160) });
  });
  client.on('recording-change', value => {
    if (value === 'Recording') clearTimeout(recordingTimer);
    emit('recording', value);
  });
  client.on('passively-stop-share', () => { if (shared) sharing.stop(); });
  let lastShareStats = 0;
  client.on('share-statistic-data-change', (payload: { data?: { encoding?: boolean; width?: number; height?: number; fps?: number } }) => {
    const data = payload?.data, now = Date.now();
    if (!data || disposed || now - lastShareStats < 2000) return;
    lastShareStats = now;
    emit('share-stats', { encoding: !!data.encoding, width: Math.max(0, Math.min(8192, Math.round(data.width ?? 0))), height: Math.max(0, Math.min(8192, Math.round(data.height ?? 0))), fps: Math.max(0, Math.min(240, Number(data.fps) || 0)), isolated: self.crossOriginIsolated === true });
  });
  client.on('active-share-change', event => {
    if (!joined || disposed || event.userId === client.getCurrentUserInfo()?.userId) return;
    const scope = currentRoom();
    if (scope === undefined) return;
    renders = renders.then(async () => {
      if (event.state === 'Active') await showRemoteShare(event.userId, scope);
      else if (remoteShare === event.userId) await showRemoteShare(0, scope);
    }).catch(() => { if (!disposed) failure(); });
  });
  joinTask = (async () => {
    let stage = 'init';
    let diagnostic: ReturnType<typeof observeZoomJoin> | undefined;
    try {
      await checked(client.init('es-ES', videoAssetSource(location.href), { patchJsMedia: false, leaveOnPageUnload: true }));
      if (disposed) return;
      stage = 'join';
      diagnostic = observeZoomJoin();
      try { await checked(client.join(args.sessionName, args.token, args.userName, args.password)); }
      finally { diagnostic.stop(); }
      if (failedBeforeJoin) throw new Error('Zoom cerró el ingreso.');
      stage = 'media';
      joined = true; stream = client.getMediaStream();
      devices=callDevices(stream,()=>({audio,camera,speaker:audio||speakerOnly}),checked);
      signals.ready(stream);
      // Mide la calidad real de la pantalla para mostrarla y diagnosticar sin suposiciones.
      try { void Promise.resolve(stream.subscribeShareStatisticData?.({ encode: true, decode: true })).catch(() => undefined); }
      catch { /* Las estadísticas son informativas. */ }
      if (disposed) return;
      sdkPreview = document.createElement(stream.isStartShareScreenWithVideoElement() ? 'video' : 'canvas');
      sdkPreview.className = 'sdk-share-preview';
      sdkPreview.setAttribute('aria-hidden', 'true');
      root.append(sdkPreview);
      status.hidden = true; emit('connected'); render();
      if (participant) action(async () => {
        try { await listen(); }
        catch { /* El escenario conserva la acción para escuchar manualmente. */ }
      });
      const currentRecording = client.getRecordingClient().getCloudRecordingStatus();
      if (currentRecording === 'Recording' || currentRecording === 'Paused') emit('recording', currentRecording);
      recordingTimer = setTimeout(async () => {
        if (!joined || disposed) return;
        const recording = client.getRecordingClient();
        const state = recording.getCloudRecordingStatus();
        if (state === 'Recording' || state === 'Paused') {
          emit('recording', state);
          return;
        }
        try {
          if (!args.recording_required || !client.getCurrentUserInfo()?.isHost || !recording.canStartRecording()) {
            emit('recording-error');
            return;
          }
          await checked(recording.startCloudRecording());
          if (disposed) return;
          recordingTimer = setTimeout(() => {
            if (!joined || disposed) return;
            const state = recording.getCloudRecordingStatus();
            if (state === 'Recording') emit('recording', state);
            else emit('recording-error');
          }, 8000);
        } catch { if (!disposed) emit('recording-error'); }
      }, 7000);
    } catch (error) {
      if (disposed) return;
      const code = error && typeof error === 'object' && 'errorCode' in error ? error.errorCode : undefined;
      const reason = joinFailureReason(error);
      emit('error', { stage, ...(Number.isSafeInteger(code) ? { code } : {}), ...(reason ? { reason } : {}),
        ...(stage === 'join' ? diagnostic?.result() : {}) });
      void dispose();
    }
  })();
}
