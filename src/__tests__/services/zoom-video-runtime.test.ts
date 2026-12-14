import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const sdk = vi.hoisted(() => ({
  client: { init: vi.fn(), join: vi.fn(), leave: vi.fn(), on: vi.fn(), getMediaStream: vi.fn(), getAllUser: vi.fn(), getCurrentUserInfo: vi.fn(), getRecordingClient: vi.fn(), getLiveTranscriptionClient: vi.fn(), getSubsessionClient: vi.fn() },
  transcription: { startLiveTranscription: vi.fn(), getLiveTranscriptionStatus: vi.fn() },
  stream: { startAudio: vi.fn(), stopAudio: vi.fn(), muteAudio: vi.fn(), unmuteAudio: vi.fn(), startVideo: vi.fn(), stopVideo: vi.fn(), startShareScreen: vi.fn(), stopShareScreen: vi.fn(), getActiveShareUserId: vi.fn(), attachShareView: vi.fn(), detachShareView: vi.fn(), attachVideo: vi.fn(), detachVideo: vi.fn(), isStartShareScreenWithVideoElement: vi.fn(),getMicList:vi.fn(),getSpeakerList:vi.fn(),getCameraList:vi.fn(),getActiveMicrophone:vi.fn(),getActiveSpeaker:vi.fn(),getActiveCamera:vi.fn(),switchMicrophone:vi.fn(),switchSpeaker:vi.fn(),switchCamera:vi.fn() },
  destroy: vi.fn(),
}));
vi.mock('../../../packages/zoom-runtime/video-client', () => ({ ZoomVideo: { createClient: () => sdk.client, destroyClient: sdk.destroy }, VideoQuality: { Video_360P: 2 } }));
import { start, videoAssetSource } from '../../../packages/zoom-runtime/video-runtime';
const origin = location.origin;
const flush = async () => { for (let index = 0; index < 20; index++) await Promise.resolve(); };
function launch(presentation: 'instructor' | 'participant' = 'instructor') {
  start(new MessageEvent('message', { origin, source: window, data: { presentation, detail: { provider: 'zoom-video', sessionName: 'aula', token: 'jwt', userName: 'Ana', password: '123456', recording_required: true } } }));
}
function command(type: string, detail?: unknown, source: MessageEventSource | null = window, from = origin) {
  window.dispatchEvent(new MessageEvent('message', { source, origin: from, data: { source: 'soflia-studio', nonce: 'video-prueba', type, detail } }));
}
beforeEach(() => {
  vi.useFakeTimers(); vi.resetAllMocks(); location.hash = 'video-prueba';
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  document.body.innerHTML = '<div id="status"></div><div id="meeting"></div>';
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getDisplayMedia: vi.fn() } });
  sdk.client.init.mockResolvedValue(''); sdk.client.join.mockResolvedValue(''); sdk.client.leave.mockResolvedValue('');
  sdk.client.getMediaStream.mockReturnValue(sdk.stream); sdk.client.getAllUser.mockReturnValue([]);
  sdk.client.getSubsessionClient.mockReturnValue({ getCurrentSubsession: () => ({ subsessionId: '', subsessionName: '', userStatus: 'main session' }) });
  sdk.client.getCurrentUserInfo.mockReturnValue({ muted: true, bVideoOn: false });
  sdk.client.getRecordingClient.mockReturnValue({ getCloudRecordingStatus: () => 'Recording' });
  sdk.client.getLiveTranscriptionClient.mockReturnValue(sdk.transcription);
  sdk.transcription.getLiveTranscriptionStatus.mockReturnValue({isLiveTranscriptionEnabled:true,isHostDisableCaptions:false});
  sdk.transcription.startLiveTranscription.mockResolvedValue('');
  sdk.stream.startAudio.mockResolvedValue(''); sdk.stream.startVideo.mockResolvedValue('');
  sdk.stream.isStartShareScreenWithVideoElement.mockReturnValue(true);
  sdk.stream.getActiveShareUserId.mockReturnValue(0);
  sdk.stream.attachShareView.mockImplementation(async () => document.createElement('video-player'));
  sdk.stream.detachShareView.mockResolvedValue('');
  sdk.stream.getMicList.mockReturnValue([{deviceId:'usb',label:'USB'}]);sdk.stream.getSpeakerList.mockReturnValue([]);sdk.stream.getCameraList.mockReturnValue([]);sdk.stream.getActiveMicrophone.mockReturnValue('usb');sdk.stream.getActiveSpeaker.mockReturnValue('default');
  sdk.destroy.mockResolvedValue(undefined);
});
afterEach(async () => { command('leave'); await flush(); vi.restoreAllMocks(); vi.useRealTimers(); });
describe('ciclo de vida del adaptador Video SDK', () => {
  it('recibe la pantalla que ya estaba activa al entrar, sin esperar un evento nuevo', async () => {
    sdk.client.getAllUser.mockReturnValue([{ userId: 42, isHost: true, bVideoOn: false }]);
    sdk.stream.getActiveShareUserId.mockReturnValue(42);
    const post = vi.spyOn(window, 'postMessage');
    launch('participant'); await flush();

    const share = document.querySelector<HTMLElement>('.video-share')!;
    expect(sdk.stream.attachShareView).toHaveBeenCalledExactlyOnceWith(42);
    expect(share.hidden).toBe(false);
    expect(share.querySelector('video-player')).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith(expect.objectContaining({ type: 'visual', detail: { cameras: false, remoteShare: true, roomId: null, tiles: 0 } }), origin);

    const onShare = sdk.client.on.mock.calls.find(([name]) => name === 'active-share-change')![1];
    onShare({ state: 'Active', userId: 42 }); await flush();
    expect(sdk.stream.attachShareView).toHaveBeenCalledOnce();
    onShare({ state: 'Inactive', userId: 42 }); await flush();
    expect(sdk.stream.detachShareView).toHaveBeenCalledExactlyOnceWith(42);
    expect(share.hidden).toBe(true);
    expect(share).toBeEmptyDOMElement();
  });
  it('recupera la pantalla al completarse la lista de usuarios después de ingresar', async () => {
    sdk.stream.getActiveShareUserId.mockReturnValue(42);
    launch('participant'); await flush();
    expect(sdk.stream.attachShareView).not.toHaveBeenCalled();

    sdk.client.getAllUser.mockReturnValue([{ userId: 42, isHost: true, bVideoOn: false }]);
    const onUserAdded = sdk.client.on.mock.calls.find(([name]) => name === 'user-added')![1];
    onUserAdded(); await flush();
    expect(sdk.stream.attachShareView).toHaveBeenCalledExactlyOnceWith(42);
  });
  it('recupera la pantalla al reconectar y descarta la fuente de otra sala', async () => {
    sdk.client.getAllUser.mockReturnValue([{ userId: 42, bVideoOn: false, subsessionId: 'otra-sala' }, { userId: 43, bVideoOn: false }]);
    sdk.stream.getActiveShareUserId.mockReturnValue(42);
    launch('participant'); await flush();
    expect(sdk.stream.attachShareView).not.toHaveBeenCalled();

    sdk.stream.getActiveShareUserId.mockReturnValue(43);
    const onConnection = sdk.client.on.mock.calls.find(([name]) => name === 'connection-change')![1];
    onConnection({ state: 'Connected' }); await flush();
    expect(sdk.stream.attachShareView).toHaveBeenCalledExactlyOnceWith(43);

    sdk.stream.getActiveShareUserId.mockReturnValue(0);
    onConnection({ state: 'Connected' }); await flush();
    expect(sdk.stream.detachShareView).toHaveBeenCalledExactlyOnceWith(43);
    expect(document.querySelector<HTMLElement>('.video-share')!.hidden).toBe(true);
  });
  it('muestra la vista propia del participante primero, en espejo y sin esperar un evento de otra persona', async () => {
    let selfVideo = false;
    sdk.client.getCurrentUserInfo.mockImplementation(() => ({ userId: 7, muted: true, bVideoOn: selfVideo }));
    // La lista del SDK puede tardar en reflejar la cámara propia: manda el usuario actual.
    sdk.client.getAllUser.mockReturnValue([{ userId: 7, displayName: 'Ana', bVideoOn: false }, { userId: 42, displayName: 'Instructora', isHost: true, bVideoOn: true }]);
    sdk.stream.attachVideo.mockImplementation(async () => document.createElement('video-player'));
    sdk.stream.detachVideo.mockResolvedValue('');
    sdk.stream.startVideo.mockImplementation(async () => { selfVideo = true; return ''; });
    sdk.stream.stopVideo.mockImplementation(async () => { selfVideo = false; return ''; });
    const post = vi.spyOn(window, 'postMessage');
    const visual = () => post.mock.calls.map(([message]) => message as { type?: string; detail?: unknown }).filter(message => message.type === 'visual').pop()?.detail;
    const names = () => Array.from(document.querySelectorAll('.video-grid .video-tile-name')).map(item => item.textContent);
    launch('participant'); await flush(); await flush();
    expect(names()).toEqual(['Instructora']);
    expect(visual()).toEqual({ cameras: true, remoteShare: false, roomId: null, tiles: 1 });

    command('toggle-camera'); await flush(); await flush(); await flush();
    expect(sdk.stream.startVideo).toHaveBeenCalledWith({ mirrored: true });
    expect(sdk.stream.attachVideo).toHaveBeenCalledWith(7, 2);
    expect(names()).toEqual(['Ana (tú)', 'Instructora']);
    expect(visual()).toEqual({ cameras: true, remoteShare: false, roomId: null, tiles: 2 });

    command('toggle-camera'); await flush(); await flush(); await flush();
    expect(sdk.stream.detachVideo).toHaveBeenCalledWith(7);
    expect(names()).toEqual(['Instructora']);
  });
  it('cuenta la cámara propia aunque nadie más tenga cámara y muestra inicial si un video no carga', async () => {
    sdk.client.getCurrentUserInfo.mockReturnValue({ userId: 7, muted: true, bVideoOn: true });
    sdk.client.getAllUser.mockReturnValue([{ userId: 7, displayName: 'Ana', bVideoOn: true }, { userId: 42, displayName: 'Pedro', bVideoOn: true }]);
    sdk.stream.attachVideo.mockImplementation(async (userId: number) => userId === 7 ? document.createElement('video-player') : { type: 'INVALID_OPERATION', reason: 'prueba' });
    const post = vi.spyOn(window, 'postMessage');
    launch('participant'); await flush(); await flush();
    const tiles = Array.from(document.querySelectorAll<HTMLElement>('.video-grid .video-tile'));
    expect(tiles.map(tile => tile.dataset.userId)).toEqual(['7', '42']);
    expect(tiles[0].querySelector('video-player')).toBeInTheDocument();
    expect(tiles[1].querySelector('.video-tile-initial')).toHaveTextContent('P');
    expect(tiles[1]).toHaveTextContent('Pedro');
    const visual = post.mock.calls.map(([message]) => message as { type?: string; detail?: unknown }).filter(message => message.type === 'visual').pop()?.detail;
    expect(visual).toEqual({ cameras: true, remoteShare: false, roomId: null, tiles: 2 });
  });
  it('el instructor cuenta su propia cámara sin cambiar su vista ni informar fichas', async () => {
    sdk.client.getCurrentUserInfo.mockReturnValue({ userId: 7, muted: true, bVideoOn: true });
    sdk.client.getAllUser.mockReturnValue([{ userId: 7, displayName: 'Ana', bVideoOn: true }]);
    sdk.stream.attachVideo.mockImplementation(async () => document.createElement('video-player'));
    const post = vi.spyOn(window, 'postMessage');
    launch('instructor'); await flush(); await flush();
    const visual = post.mock.calls.map(([message]) => message as { type?: string; detail?: unknown }).filter(message => message.type === 'visual').pop()?.detail;
    expect(visual).toEqual({ cameras: true, remoteShare: false, roomId: null });
    command('toggle-camera'); await flush();
    expect(sdk.stream.stopVideo).toHaveBeenCalledOnce();
  });
  it('permite escuchar sin micrófono y recupera el altavoz si se deniega el micrófono', async () => {
    const post = vi.spyOn(window, 'postMessage');
    launch('participant'); await flush();
    command('listen'); command('listen'); await flush();
    expect(sdk.stream.startAudio).toHaveBeenCalledExactlyOnceWith({ speakerOnly: true });
    expect(post).toHaveBeenCalledWith(expect.objectContaining({ type: 'media', detail: { mic: false, camera: false } }), origin);
    expect(post).toHaveBeenCalledWith(expect.objectContaining({ type: 'call-controls', detail: expect.objectContaining({ listening: true }) }), origin);

    sdk.stream.startAudio.mockResolvedValueOnce({ type: 'USER_FORBIDDEN_MICROPHONE' });
    command('toggle-mic'); await flush();
    expect(sdk.stream.stopAudio).toHaveBeenCalledOnce();
    expect(sdk.stream.startAudio).toHaveBeenLastCalledWith({ speakerOnly: true });
    expect(post).toHaveBeenCalledWith(expect.objectContaining({ type: 'action-error' }), origin);
  });
  it('ofrece escuchar de nuevo si el navegador bloquea el audio automático', async () => {
    const post = vi.spyOn(window, 'postMessage');
    launch('participant'); await flush();
    expect(sdk.stream.startAudio).toHaveBeenCalledExactlyOnceWith({ speakerOnly: true });

    const onAudioBlocked = sdk.client.on.mock.calls.find(([name]) => name === 'auto-play-audio-failed')![1];
    onAudioBlocked();
    expect(post).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'call-controls', detail: expect.objectContaining({ listening: false }) }), origin);
    command('listen'); await flush();
    expect(sdk.stream.stopAudio).toHaveBeenCalledOnce();
    expect(sdk.stream.startAudio).toHaveBeenCalledTimes(2);
    expect(post).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'call-controls', detail: expect.objectContaining({ listening: true }) }), origin);
  });
  it('respeta una pausa existente sin reiniciar la grabación automáticamente', async () => {
    const recording = { getCloudRecordingStatus: vi.fn(() => 'Paused'), canStartRecording: vi.fn(() => true), startCloudRecording: vi.fn() };
    sdk.client.getRecordingClient.mockReturnValue(recording);
    sdk.client.getCurrentUserInfo.mockReturnValue({ muted: true, bVideoOn: false, isHost: true });
    launch(); await flush();
    await vi.advanceTimersByTimeAsync(7000);
    expect(recording.startCloudRecording).not.toHaveBeenCalled();
  });
  it('inicia la grabación requerida solo como anfitrión con capacidad confirmada', async () => {
    const recording = { getCloudRecordingStatus: vi.fn(() => 'Stopped'), canStartRecording: vi.fn(() => true), startCloudRecording: vi.fn(async () => '') };
    sdk.client.getRecordingClient.mockReturnValue(recording);
    sdk.client.getCurrentUserInfo.mockReturnValue({ muted: true, bVideoOn: false, isHost: true });
    launch(); await flush();
    await vi.advanceTimersByTimeAsync(7000);
    expect(recording.startCloudRecording).toHaveBeenCalledOnce();
  });
  it('conserva la autorización del proveedor al intentar recuperar la grabación', async () => {
    const recording = { getCloudRecordingStatus: vi.fn(() => 'Stopped'), canStartRecording: vi.fn(() => true), startCloudRecording: vi.fn() };
    sdk.client.getRecordingClient.mockReturnValue(recording);
    sdk.client.getCurrentUserInfo.mockReturnValue({ muted: true, bVideoOn: false, isHost: false });
    launch(); await flush();
    await vi.advanceTimersByTimeAsync(7000);
    expect(recording.startCloudRecording).not.toHaveBeenCalled();
  });
  it('publica el estado real de grabación y recibe los controles sin dibujar botones duplicados', async () => {
    const post = vi.spyOn(window, 'postMessage');
    launch(); await flush();
    expect(document.querySelector('#meeting button')).toBeNull();
    expect(post).toHaveBeenCalledWith(expect.objectContaining({ type: 'recording', detail: 'Recording' }), origin);
    command('set-view', 'screen');
    command('set-view', 'camera', window, 'https://otro.test');
    expect(document.getElementById('meeting')?.dataset.view).toBe('screen');
    command('start-share'); await flush();
    expect(sdk.stream.startShareScreen).toHaveBeenCalledOnce();
  });
  it.each([true, false])('comparte sin mostrar la propia captura, como Zoom y Meet (video SDK: %s)', async (usesVideo) => {
    const track = Object.assign(new EventTarget(), { readyState: 'live', stop: vi.fn() });
    const capture = { getVideoTracks: () => [track], getTracks: () => [track] } as unknown as MediaStream;
    vi.mocked(navigator.mediaDevices.getDisplayMedia).mockResolvedValue(capture);
    sdk.stream.isStartShareScreenWithVideoElement.mockReturnValue(usesVideo);
    sdk.stream.startShareScreen.mockImplementation(async () => { await navigator.mediaDevices.getDisplayMedia({ video: true }); });
    const post = vi.spyOn(window, 'postMessage');
    launch(); await flush();
    command('set-view', 'combined'); command('start-share'); await flush();
    expect(sdk.stream.startShareScreen.mock.calls[0][0].tagName).toBe(usesVideo ? 'VIDEO' : 'CANVAS');
    // Ningún video visible reproduce la captura: evita el espejo infinito y trabajo de render.
    const visibleCapture = [...document.querySelectorAll<HTMLVideoElement>('#meeting video')].filter(video => video.srcObject === capture && !video.classList.contains('sdk-share-preview'));
    expect(visibleCapture).toHaveLength(0);
    const notice = document.querySelector<HTMLElement>('.share-monitor-notice')!;
    expect(notice.hidden).toBe(false); expect(notice).toHaveTextContent('Estás compartiendo tu pantalla');
    expect(document.getElementById('meeting')).toHaveClass('has-local-share');
    expect(post).toHaveBeenCalledWith(expect.objectContaining({ type: 'sharing', detail: true }), origin);
    track.dispatchEvent(new Event('ended'));
    expect(notice.hidden).toBe(true);
    expect(document.getElementById('meeting')).not.toHaveClass('has-local-share');
    expect(post).toHaveBeenCalledWith(expect.objectContaining({ type: 'sharing', detail: false }), origin);
  });
  it('informa con su motivo un fallo al preparar salas y una visita rechazada, sin bloquear la llamada', async () => {
    const room = '00000000-0000-4000-8000-000000000301', request = '00000000-0000-4000-8000-000000000302';
    sdk.client.getCurrentUserInfo.mockReturnValue({ userId: 1, muted: true, bVideoOn: false, isHost: true });
    sdk.client.getSubsessionClient.mockReturnValue({
      getCurrentSubsession: () => ({ subsessionId: '', subsessionName: '', userStatus: 'main session' }),
      isSubsessionEnabled: () => true, getSubsessionList: () => [], getSubsessionStatus: () => 1, getUnassignedUserList: () => [],
      createSubsessions: vi.fn().mockResolvedValue({ type: 'INVALID_PARAMETERS', reason: 'exceed maximum size' }),
    });
    const post = vi.spyOn(window, 'postMessage');
    launch(); await flush();
    command('sync-rooms', [{ id: room, user_ids: [] }]); await flush();
    expect(post).toHaveBeenCalledWith(expect.objectContaining({ type: 'rooms-status', detail: { status: 'error', missing: 0, detail: 'Crear salas: INVALID_PARAMETERS: exceed maximum size' } }), origin);
    // La visita no prepara salas por su cuenta: con las salas cerradas responde de inmediato.
    command('visit-room', { room_id: room, request_id: request }); await flush();
    expect(post).toHaveBeenCalledWith(expect.objectContaining({ type: 'room-error', detail: { request_id: request, detail: 'Las salas de audio y video aún no están abiertas.', code: 'not-open' } }), origin);
    expect(post).not.toHaveBeenCalledWith(expect.objectContaining({ type: 'action-error' }), origin);
    // La cola sigue libre para otras acciones de medios.
    command('toggle-camera'); await flush();
    expect(sdk.stream.startVideo).toHaveBeenCalledOnce();
  });
  it('informa un plan de salas inválido como estado con motivo, no como error genérico', async () => {
    sdk.client.getCurrentUserInfo.mockReturnValue({ userId: 1, muted: true, bVideoOn: false, isHost: true });
    const post = vi.spyOn(window, 'postMessage');
    launch(); await flush();
    const person = '00000000-0000-4000-8000-000000000303';
    command('sync-rooms', [{ id: '00000000-0000-4000-8000-000000000301', user_ids: [person] }, { id: '00000000-0000-4000-8000-000000000302', user_ids: [person] }]); await flush();
    expect(post).toHaveBeenCalledWith(expect.objectContaining({ type: 'rooms-status', detail: { status: 'error', missing: 0, detail: 'El plan de salas recibido no es válido.' } }), origin);
    expect(post).not.toHaveBeenCalledWith(expect.objectContaining({ type: 'action-error' }), origin);
  });
  it.each([
    ['texto privado', {}],
    ['Verify JWT failed', {reason:'signature'}],
    ['This account does not exist or does not belong to you', {reason:'account'}],
  ] as const)('conserva el código y filtra el motivo tras Fail (%s)', async (reason, detail) => {
    sdk.client.join.mockImplementationOnce(async () => {
      sdk.client.on.mock.calls.find(([name]) => name === 'connection-change')![1]({state:'Fail'});
      throw {type:'JOIN_MEETING_FAILED',errorCode:200,reason};
    });
    const post=vi.spyOn(window,'postMessage');
    launch(); await flush();
    expect(post.mock.calls.find(([message])=>message.type==='error')?.[0].detail).toEqual({stage:'join',code:200,...detail});
    expect(sdk.destroy).toHaveBeenCalledOnce();
  });
  it('limita el diagnóstico al ingreso y restaura XMLHttpRequest al fallar', async () => {
    const original = window.XMLHttpRequest;
    sdk.client.join.mockImplementationOnce(async () => {
      const request = new XMLHttpRequest();
      request.open('POST', 'https://zoom.us/wc/lsdk');
      Object.defineProperties(request, {
        readyState: { value: 4 }, status: { value: 200 }, responseType: { value: 'json' },
        response: { value: { status: true, result: 'dato privado' } },
      });
      request.dispatchEvent(new Event('readystatechange'));
      throw { type: 'JOIN_MEETING_FAILED', errorCode: 200, reason: 'connection error' };
    });
    const post = vi.spyOn(window, 'postMessage');
    launch(); await flush();
    expect(window.XMLHttpRequest).toBe(original);
    expect(post.mock.calls.find(([message]) => message.type === 'error')?.[0].detail)
      .toEqual({ stage: 'join', code: 200, reason: 'connection', http: 200, accepted: true });
  });
  it('las salas no esperan a una acción de medios sin respuesta', async () => {
    const room = '00000000-0000-4000-8000-000000000301', request = '00000000-0000-4000-8000-000000000302';
    sdk.client.getSubsessionClient.mockReturnValue({ getCurrentSubsession: () => ({ subsessionId: '', subsessionName: '', userStatus: 'main session' }), isSubsessionEnabled: () => true, getSubsessionStatus: () => 1, getSubsessionList: () => [] });
    sdk.stream.startAudio.mockReturnValue(new Promise(() => {}));
    const post = vi.spyOn(window, 'postMessage');
    launch(); await flush();
    command('toggle-mic'); await flush();
    command('visit-room', { room_id: room, request_id: request }); await flush();
    expect(post).toHaveBeenCalledWith(expect.objectContaining({ type: 'room-error', detail: expect.objectContaining({ request_id: request }) }), origin);
  });
  it('mientras se cierran salas anteriores informa el motivo y vuelve a sincronizar de forma acotada', async () => {
    sdk.client.getCurrentUserInfo.mockReturnValue({ userId: 1, muted: true, bVideoOn: false, isHost: true });
    sdk.client.getSubsessionClient.mockReturnValue({
      getCurrentSubsession: () => ({ subsessionId: '', subsessionName: '', userStatus: 'main session' }),
      isSubsessionEnabled: () => true, getSubsessionList: () => [], getSubsessionStatus: () => 3, getUnassignedUserList: () => [],
    });
    const post = vi.spyOn(window, 'postMessage');
    const statuses = () => post.mock.calls.filter(([message]) => message.type === 'rooms-status');
    launch(); await flush();
    command('sync-rooms', [{ id: '00000000-0000-4000-8000-000000000301', user_ids: [] }]); await flush();
    expect(statuses()[0][0].detail).toEqual({ status: 'waiting', missing: 0, detail: 'Se están cerrando las salas anteriores.' });
    for (let attempt = 0; attempt < 15; attempt++) { await vi.advanceTimersByTimeAsync(1500); await flush(); }
    // Un intento inicial más diez reintentos: luego solo los eventos del SDK vuelven a sincronizar.
    expect(statuses()).toHaveLength(11);
  });
  it('recupera el reparto al recibir el rol de administrador después de agotar los reintentos', async () => {
    const self = { userId: 7, isHost: false, isManager: false, muted: true, bVideoOn: false };
    sdk.client.getCurrentUserInfo.mockReturnValue(self);
    const enabled = vi.fn(() => true);
    sdk.client.getSubsessionClient.mockReturnValue({
      getCurrentSubsession: () => ({ userStatus: 'main session' }),
      isSubsessionEnabled: enabled, getSubsessionList: () => [], getSubsessionStatus: () => 1,
    });
    launch(); await flush();
    command('sync-rooms', []); await flush();
    await vi.advanceTimersByTimeAsync(20000); await flush();
    const update = (change: object) => sdk.client.on.mock.calls.filter(([name]) => name === 'user-updated')
      .forEach(([, listener]) => listener([change]));
    self.isManager = true;
    update({ userId: 9, isHost: true }); update({ userId: 7, muted: false }); await flush();
    expect(enabled).not.toHaveBeenCalled();
    update({ userId: 7, isManager: true }); await flush();
    expect(enabled).toHaveBeenCalledOnce();
  });
  it('distingue subsesiones no disponibles de permisos insuficientes', async () => {
    sdk.client.getCurrentUserInfo.mockReturnValue({ userId: 1, muted: true, bVideoOn: false, isHost: true });
    sdk.client.getSubsessionClient.mockReturnValue({ getCurrentSubsession: () => ({ subsessionId: '', subsessionName: '', userStatus: 'main session' }), isSubsessionEnabled: () => false, getSubsessionList: () => [], getSubsessionStatus: () => 1 });
    const post = vi.spyOn(window, 'postMessage');
    const statuses = () => post.mock.calls.filter(([message]) => message.type === 'rooms-status').map(([message]) => message.detail);
    launch(); await flush();
    command('sync-rooms', [{ id: '00000000-0000-4000-8000-000000000301', user_ids: ['00000000-0000-4000-8000-000000000303'] }]); await flush();
    expect(statuses().slice(-1)[0]).toEqual({ status: 'unavailable', missing: 1, detail: expect.stringContaining('no tiene habilitadas las subsesiones') });
    // El estado de la cuenta y el rol pueden llegar después de conectar: se vuelve a comprobar de forma acotada.
    sdk.client.getCurrentUserInfo.mockReturnValue({ userId: 1, muted: true, bVideoOn: false, isHost: false });
    await vi.advanceTimersByTimeAsync(1500); await flush();
    expect(statuses().slice(-1)[0]).toEqual({ status: 'unavailable', missing: 1, detail: expect.stringContaining('anfitrión o administrador') });
  });
  it('distingue una cuenta sin salas y la ausencia del instructor al entrar como participante', async () => {
    const room = '00000000-0000-4000-8000-000000000301';
    const enabled = { value: false };
    sdk.client.getSubsessionClient.mockReturnValue({ getCurrentSubsession: () => ({ subsessionId: '', subsessionName: '', userStatus: 'main session' }), isSubsessionEnabled: () => enabled.value, getSubsessionStatus: () => 1, getSubsessionList: () => [] });
    const post = vi.spyOn(window, 'postMessage');
    const errors = () => post.mock.calls.filter(([message]) => message.type === 'room-error').map(([message]) => message.detail.code);
    launch('participant'); await flush();
    command('visit-room', { room_id: room, request_id: '00000000-0000-4000-8000-000000000302' }); await flush();
    enabled.value = true;
    command('visit-room', { room_id: room, request_id: '00000000-0000-4000-8000-000000000304' }); await flush();
    expect(errors()).toEqual(['disabled', 'no-host']);
  });
  it('conserva el código del SDK en el motivo de un fallo al preparar salas', async () => {
    sdk.client.getCurrentUserInfo.mockReturnValue({ userId: 1, muted: true, bVideoOn: false, isHost: true });
    sdk.client.getSubsessionClient.mockReturnValue({
      getCurrentSubsession: () => ({ subsessionId: '', subsessionName: '', userStatus: 'main session' }),
      isSubsessionEnabled: () => true, getSubsessionList: () => [], getSubsessionStatus: () => 1, getUnassignedUserList: () => [],
      createSubsessions: vi.fn().mockRejectedValue({ type: 'INVALID_OPERATION', reason: 'Breakout room feature is not enabled.', errorCode: 7500 }),
    });
    const post = vi.spyOn(window, 'postMessage');
    launch(); await flush();
    command('sync-rooms', [{ id: '00000000-0000-4000-8000-000000000301', user_ids: [] }]); await flush();
    expect(post).toHaveBeenCalledWith(expect.objectContaining({ type: 'rooms-status', detail: { status: 'error', missing: 0, detail: 'Crear salas: INVALID_OPERATION: Breakout room feature is not enabled. (7500)' } }), origin);
  });
  it('entra solo a la sala elegida cuando el SDK abre las salas o invita a unirse', async () => {
    const room = '00000000-0000-4000-8000-000000000301', request = '00000000-0000-4000-8000-000000000302';
    const state = { status: 1, current: { subsessionId: '', subsessionName: '', userStatus: 'main session' } };
    const joinSubsession = vi.fn(async () => { state.current = { subsessionId: 'video-1', subsessionName: `soflia-room-${room}`, userStatus: 'in room' }; return ''; });
    // Con el instructor (anfitrión) en la llamada, la espera es porque aún no abre las salas.
    sdk.client.getAllUser.mockReturnValue([{ userId: 9, displayName: 'Instructora', isHost: true }]);
    sdk.client.getSubsessionClient.mockReturnValue({
      isSubsessionEnabled: () => true, getCurrentSubsession: () => state.current, getSubsessionStatus: () => state.status,
      getSubsessionList: () => state.status === 2 ? [{ subsessionId: 'video-1', subsessionName: `soflia-room-${room}`, userList: [] }] : [],
      joinSubsession,
    });
    const post = vi.spyOn(window, 'postMessage');
    const fire = (name: string) => { for (const [event, listener] of sdk.client.on.mock.calls) if (event === name) (listener as () => void)(); };
    launch('participant'); await flush();
    command('visit-room', { room_id: room, request_id: request }); await flush();
    expect(post).toHaveBeenCalledWith(expect.objectContaining({ type: 'room-error', detail: { request_id: request, detail: 'Las salas de audio y video aún no están abiertas.', code: 'not-open' } }), origin);
    expect(joinSubsession).not.toHaveBeenCalled();
    state.status = 2; fire('subsession-invite-to-join'); await flush();
    expect(joinSubsession).toHaveBeenCalledExactlyOnceWith('video-1');
    // Ya dentro, otro evento no repite la entrada.
    fire('subsession-state-change'); await flush();
    expect(joinSubsession).toHaveBeenCalledOnce();
  });
  it('retira la vista activa cuando el proveedor rechaza la transmisión', async () => {
    const track = Object.assign(new EventTarget(), { readyState: 'live', stop: vi.fn() });
    vi.mocked(navigator.mediaDevices.getDisplayMedia).mockResolvedValue({ getVideoTracks: () => [track], getTracks: () => [track] } as unknown as MediaStream);
    sdk.stream.startShareScreen.mockImplementation(async () => {
      await navigator.mediaDevices.getDisplayMedia({ video: true });
      return { type: 'INSUFFICIENT_PRIVILEGES' };
    });
    const post = vi.spyOn(window, 'postMessage');
    launch(); await flush(); command('start-share'); await flush();
    expect(track.stop).toHaveBeenCalledOnce();
    expect(document.querySelector<HTMLElement>('.share-monitor-notice')!.hidden).toBe(true);
    expect(post).toHaveBeenCalledWith(expect.objectContaining({ type: 'action-error' }), origin);
  });
  it('usa assets de la versión oficial en el protocolo nativo y conserva los locales bajo HTTP(S)', () => {
    expect(videoAssetSource('soflia-zoom://meeting/index.html#prueba')).toBe('Global');
    expect(videoAssetSource('file:///app/zoom-runtime/index.html')).toBe('Global');
    expect(videoAssetSource('http://localhost:5173/packages/zoom-runtime/index.html')).toBe('http://localhost:5173/packages/zoom-runtime/lib');
    expect(videoAssetSource('https://soflia.ai/zoom-runtime/index.html')).toBe('https://soflia.ai/zoom-runtime/lib');
  });
  it('valida selección desde el padre sin capturar y aplica entrada al activar micrófono',async()=>{
    const post=vi.spyOn(window,'postMessage');launch();await flush();command('select-device',{kind:'microphone',id:'usb'});await flush();expect(sdk.stream.startAudio).not.toHaveBeenCalled();
    command('get-devices');await flush();expect(post.mock.calls.some(([message])=>message.type==='call-devices'&&message.detail.input==='usb')).toBe(true);
    command('toggle-mic');await flush();expect(sdk.stream.startAudio).toHaveBeenCalledWith({microphoneId:'usb'});
    command('select-device',{kind:'microphone',id:'retirado'});await flush();expect(sdk.stream.switchMicrophone).not.toHaveBeenCalled();expect(post.mock.calls.some(([message])=>message.type==='action-error')).toBe(true);
  });
  it('espera una unión pendiente antes de liberar el cliente, sin informar conexión tras salir', async () => {
    let resolve!: () => void;
    sdk.client.join.mockReturnValue(new Promise<void>(done => { resolve = done; }));
    const post = vi.spyOn(window, 'postMessage'); launch(); await flush(); command('leave'); await flush();
    expect(sdk.destroy).not.toHaveBeenCalled(); resolve(); await flush();
    expect(sdk.client.leave).toHaveBeenCalledOnce(); expect(sdk.destroy).toHaveBeenCalledOnce();
    expect(post.mock.calls.some(([message]) => message.type === 'connected')).toBe(false);
  });
  it('solo acepta comandos del origen del padre y libera una sola vez', async () => {
    launch(); await flush(); command('leave', undefined, window, 'https://otro.test'); await flush();
    expect(sdk.destroy).not.toHaveBeenCalled(); command('leave'); command('leave'); await flush();
    expect(sdk.destroy).toHaveBeenCalledOnce();
  });
  it('reconoce errores resueltos por el SDK y conserva apagada la cámara', async () => {
    const post = vi.spyOn(window, 'postMessage'); launch(); await flush();
    sdk.stream.startVideo.mockResolvedValue({ type: 'INSUFFICIENT_PRIVILEGES', reason: 'prueba' });
    command('toggle-camera'); await flush();
    expect(post).toHaveBeenCalledWith(expect.objectContaining({ type: 'media', detail: { mic: false, camera: false } }), origin);
    expect(post.mock.calls.some(([message]) => message.type === 'action-error')).toBe(true);
  });
  it('no emite connected cuando falla la inicialización', async () => {
    sdk.client.init.mockResolvedValue({ type: 'INVALID_OPERATION' }); const post = vi.spyOn(window, 'postMessage');
    launch(); await flush(); expect(sdk.client.join).not.toHaveBeenCalled(); expect(sdk.destroy).toHaveBeenCalledOnce();
    expect(post.mock.calls.some(([message]) => message.type === 'error')).toBe(true);
  });
  it('acepta micrófono/cámara desde el padre y captions solo tras confirmar disponibilidad',async()=>{
    const post=vi.spyOn(window,'postMessage');launch();await flush();
    command('toggle-mic');command('toggle-camera');await flush();
    expect(sdk.stream.startAudio).toHaveBeenCalledOnce();expect(sdk.stream.startVideo).toHaveBeenCalledOnce();
    command('captions',true);await flush();expect(sdk.transcription.startLiveTranscription).toHaveBeenCalledOnce();
    const onCaption=sdk.client.on.mock.calls.find(([name])=>name==='caption-message')![1];
    onCaption({text:'Texto real',displayName:'Docente'});expect(post).toHaveBeenCalledWith(expect.objectContaining({type:'caption',detail:{text:'Texto real',speaker:'Docente'}}),origin);
    command('captions',false);await flush();post.mockClear();onCaption({text:'Oculto',displayName:'Docente'});expect(post.mock.calls.some(([message])=>message.type==='caption')).toBe(false);
  });
  it('deniega captions restringidos por el anfitrión y no ejecuta comandos de otro origen',async()=>{
    const post=vi.spyOn(window,'postMessage');launch();await flush();sdk.transcription.getLiveTranscriptionStatus.mockReturnValue({isLiveTranscriptionEnabled:true,isHostDisableCaptions:true});
    command('toggle-camera',undefined,window,'https://otro.test');command('captions',true);await flush();
    expect(sdk.stream.startVideo).not.toHaveBeenCalled();expect(sdk.transcription.startLiveTranscription).not.toHaveBeenCalled();expect(post.mock.calls.some(([message])=>message.type==='action-error')).toBe(true);
  });
});
