import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const sdk = vi.hoisted(() => ({
  client: { init: vi.fn(), join: vi.fn(), leave: vi.fn(), on: vi.fn(), getMediaStream: vi.fn(), getAllUser: vi.fn(), getCurrentUserInfo: vi.fn(), getRecordingClient: vi.fn(), getLiveTranscriptionClient: vi.fn(), getSubsessionClient: vi.fn() },
  transcription: { startLiveTranscription: vi.fn(), getLiveTranscriptionStatus: vi.fn() },
  stream: { startAudio: vi.fn(), stopAudio: vi.fn(), muteAudio: vi.fn(), unmuteAudio: vi.fn(), startVideo: vi.fn(), stopVideo: vi.fn(), startShareScreen: vi.fn(), stopShareScreen: vi.fn(), getActiveShareUserId: vi.fn(), attachShareView: vi.fn(), detachShareView: vi.fn(), isStartShareScreenWithVideoElement: vi.fn(),getMicList:vi.fn(),getSpeakerList:vi.fn(),getCameraList:vi.fn(),getActiveMicrophone:vi.fn(),getActiveSpeaker:vi.fn(),getActiveCamera:vi.fn(),switchMicrophone:vi.fn(),switchSpeaker:vi.fn(),switchCamera:vi.fn() },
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
    expect(post).toHaveBeenCalledWith(expect.objectContaining({ type: 'visual', detail: { cameras: false, remoteShare: true, roomId: null } }), origin);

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
  it.each([true, false])('muestra la fuente aprobada desde el primer frame y la libera al terminar (video SDK: %s)', async (usesVideo) => {
    const track = Object.assign(new EventTarget(), { readyState: 'live', stop: vi.fn() });
    const capture = { getVideoTracks: () => [track], getTracks: () => [track] } as unknown as MediaStream;
    vi.mocked(navigator.mediaDevices.getDisplayMedia).mockResolvedValue(capture);
    sdk.stream.isStartShareScreenWithVideoElement.mockReturnValue(usesVideo);
    sdk.stream.startShareScreen.mockImplementation(async () => { await navigator.mediaDevices.getDisplayMedia({ video: true }); });
    const post = vi.spyOn(window, 'postMessage');
    launch(); await flush();
    command('set-view', 'combined'); command('start-share'); await flush();
    const preview = document.querySelector<HTMLVideoElement>('.share-preview')!;
    expect(sdk.stream.startShareScreen.mock.calls[0][0].tagName).toBe(usesVideo ? 'VIDEO' : 'CANVAS');
    expect(preview.srcObject).toBe(capture);
    expect(preview.muted).toBe(true);
    expect(preview.hidden).toBe(false);
    expect(document.getElementById('meeting')).toHaveClass('has-local-share');
    expect(post).toHaveBeenCalledWith(expect.objectContaining({ type: 'sharing', detail: true }), origin);
    track.dispatchEvent(new Event('ended'));
    expect(preview.hidden).toBe(true);
    expect(preview.srcObject).toBeNull();
    expect(document.getElementById('meeting')).not.toHaveClass('has-local-share');
    expect(post).toHaveBeenCalledWith(expect.objectContaining({ type: 'sharing', detail: false }), origin);
  });
  it('no previsualiza la pantalla completa compartida para evitar el espejo infinito', async () => {
    const track = Object.assign(new EventTarget(), { readyState: 'live', stop: vi.fn(), getSettings: () => ({ displaySurface: 'monitor' }) });
    const capture = { getVideoTracks: () => [track], getTracks: () => [track] } as unknown as MediaStream;
    vi.mocked(navigator.mediaDevices.getDisplayMedia).mockResolvedValue(capture);
    sdk.stream.startShareScreen.mockImplementation(async () => { await navigator.mediaDevices.getDisplayMedia({ video: true }); });
    launch(); await flush(); command('start-share'); await flush();
    const preview = document.querySelector<HTMLVideoElement>('.share-preview')!;
    expect(preview.hidden).toBe(true); expect(preview.srcObject).toBeNull();
    expect(document.querySelector<HTMLElement>('.share-monitor-notice')!.hidden).toBe(false);
    expect(document.getElementById('meeting')).toHaveClass('has-local-share');
    track.dispatchEvent(new Event('ended'));
    expect(document.querySelector<HTMLElement>('.share-monitor-notice')!.hidden).toBe(true);
  });
  it('la galería muestra a todas las personas de la sesión principal, también sin cámara', async () => {
    sdk.client.getAllUser.mockReturnValue([{ userId: 1, displayName: 'Instructora', isHost: true, bVideoOn: false }, { userId: 7, displayName: 'Ana', bVideoOn: false, muted: true }, { userId: 9, displayName: 'Otra sala', bVideoOn: false, subsessionId: 'sala' }]);
    launch('participant'); await flush();
    expect(document.querySelectorAll('.video-tile')).toHaveLength(0);
    command('set-view', 'gallery'); await flush();
    const names = [...document.querySelectorAll('.video-tile-name')].map(item => item.textContent);
    expect(names).toEqual(['Instructora', 'Ana · Silenciado']);
    expect(document.querySelectorAll('.video-tile-initial')).toHaveLength(2);
    expect(document.getElementById('meeting')!.dataset.view).toBe('gallery');
    command('set-view', 'combined'); await flush();
    expect(document.querySelectorAll('.video-tile')).toHaveLength(0);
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
    expect(document.querySelector<HTMLVideoElement>('.share-preview')?.srcObject).toBeNull();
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
