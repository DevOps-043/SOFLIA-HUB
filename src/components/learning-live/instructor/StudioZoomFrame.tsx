import { useLayoutEffect, useRef, useState, forwardRef, useImperativeHandle } from 'react';
import type { ZoomJoin } from '../../../shared/live-studio.contract';
import { studioRoomAudioCodeSchema,studioRoomsStatusSchema,type StudioRoomAudioCode,type StudioRoomsStatus } from '../../../shared/studio-call';
import {StudioProgramAudioSender} from '../../../services/studio-program-audio';
import { studioCallControlsSchema, studioCaptionSchema, studioCallDevicesSchema, type StudioCallDevices, type StudioCallCommand, type StudioCallControls, type StudioCaption } from '../../../shared/studio-call';
import { studioCallVisualSchema, studioRecordingStatusSchema, type StudioCallVisual, type StudioRecordingStatus } from '../../../shared/studio-call';
import { studioAudioNoticeSchema, studioCallRosterSchema, studioReceivedSignalSchema, type StudioAudioNotice, type StudioCallRoster, type StudioReceivedSignal } from '../../../shared/studio-call';
import { studioShareStatsSchema, type StudioShareStats, type StudioVideoQuality } from '../../../shared/studio-call';
import { studioFrameUrl } from './studio-frame-url';

/** Una visita puede incluir unirse y salir de subsesiones (12 s por llamada del SDK); el panel no la abandona antes. */
const ROOM_VISIT_TIMEOUT_MS = 45000;
function zoomFailureHint(reason: unknown, code: unknown, result: {http?:number; accepted?:boolean; providerCode?:number}) {
  if (reason === 'connection') {
    if (result.http === 0) return 'No se recibió respuesta HTTP del servicio de ingreso de Zoom.';
    if (result.http && Number.isInteger(result.http) && result.http >= 400) return 'El servicio de ingreso de Zoom respondió HTTP ' + result.http + '.';
    if (result.accepted === true) return 'Zoom aceptó el acceso inicial, pero falló la conexión posterior. Prueba con otra red.';
    if (result.accepted === false) return 'Zoom rechazó la solicitud de ingreso' + (Number.isSafeInteger(result.providerCode) ? ' (' + result.providerCode + ')' : '') + '.';
  }
  if (code === 3004) return 'Zoom rechazó la contraseña de esta sesión.';
  if (code === 4004) return 'La sesión ya terminó en Zoom.';
  if (code === 3010) return 'El rol de acceso que emitió Learning no es válido.';
  switch (reason) {
    case 'signature': return 'Zoom no validó la firma de acceso de Learning.';
    case 'expired': return 'El acceso de Learning venció o aún no es válido.';
    case 'account': return 'Zoom no reconoce la cuenta asociada al acceso.';
    case 'topic': return 'Zoom rechazó el identificador de la sesión.';
    case 'connection': return 'Zoom informó un error de conexión.';
    default: return 'Reintenta conectar la sesión.';
  }
}
export type StudioZoomHandle = { command: (type: StudioCallCommand, detail?: unknown) => void; visitRoom:(id:string|null)=>Promise<boolean>;setProgramAudio:(stream:MediaStream|null)=>Promise<boolean> };
export const StudioZoomFrame = forwardRef<StudioZoomHandle, { join: ZoomJoin; onStatus: (connected: boolean, error?: string, compatibleRetry?: boolean) => void; onMedia: (media: { mic: boolean; camera: boolean }) => void; onShare: (sharing: boolean) => void; onControls?: (controls: StudioCallControls) => void; onCaption?: (caption: StudioCaption) => void; onDevices?: (devices: StudioCallDevices) => void; onRooms?:(state:StudioRoomsStatus)=>void; onVisual?: (state: StudioCallVisual) => void; onRecording?: (status: StudioRecordingStatus) => void; onSignal?: (signal: StudioReceivedSignal) => void; onRoster?: (roster: StudioCallRoster) => void; onAudioNotice?: (notice: StudioAudioNotice) => void; onSignalError?: () => void; onShareStats?: (stats: StudioShareStats) => void; onRoomError?: (detail: string, code: StudioRoomAudioCode) => void; quality?: StudioVideoQuality; participant?: boolean }>(function StudioZoomFrame({ join, onStatus, onMedia, onShare, onControls, onCaption, onDevices, onRooms, onVisual, onRecording, onSignal, onRoster, onAudioNotice, onSignalError, onShareStats, onRoomError, quality = 'compatible', participant = false }, handle) {
  const frame = useRef<HTMLIFrameElement>(null);
  const connected = useRef(false);
  const [nonce] = useState(() => crypto.randomUUID());
  const callbacks = useRef({ onStatus, onMedia, onShare, onControls, onCaption, onDevices, onVisual, onRecording, onSignal, onRoster, onAudioNotice, onSignalError, onShareStats }); callbacks.current = { onStatus, onMedia, onShare, onControls, onCaption, onDevices, onVisual, onRecording, onSignal, onRoster, onAudioNotice, onSignalError, onShareStats };
  const roomRequests=useRef(new Map<string,{resolve:(ok:boolean)=>void;timer:number}>());
  const roomsCallback=useRef(onRooms);roomsCallback.current=onRooms;
  const roomErrorCallback=useRef(onRoomError);roomErrorCallback.current=onRoomError;
  const credentials = useRef(join);
  const targetOrigin = window.learningLive?.sdkFrameUrl ? 'soflia-zoom://meeting' : location.protocol === 'file:' ? '*' : location.origin;
  const url = window.learningLive?.sdkFrameUrl ? `${studioFrameUrl(window.learningLive.sdkFrameUrl, quality)}#${nonce}` : import.meta.env.DEV ? `/packages/zoom-runtime/index.html#${nonce}` : `./zoom-runtime/index.html#${nonce}`;
  const audioSender=useRef<StudioProgramAudioSender|null>(null);
  if(!audioSender.current)audioSender.current=new StudioProgramAudioSender((type,detail)=>frame.current?.contentWindow?.postMessage({source:'soflia-studio',nonce,type,detail},targetOrigin),()=>callbacks.current.onStatus(connected.current,"El audio del programa se interrumpió. Detén compartir y vuelve a prepararlo."));
  useImperativeHandle(handle, () => ({ setProgramAudio:stream=>audioSender.current!.set(stream), command: (type, detail) => frame.current?.contentWindow?.postMessage({ source: 'soflia-studio', nonce, type, detail }, targetOrigin), visitRoom:(id)=>new Promise<boolean>(resolve=>{
    const request=crypto.randomUUID();
    const timer=window.setTimeout(()=>{roomRequests.current.delete(request);roomErrorCallback.current?.('La llamada no respondió a tiempo.','error');resolve(false);},ROOM_VISIT_TIMEOUT_MS);
    roomRequests.current.set(request,{resolve,timer});
    frame.current?.contentWindow?.postMessage({source:'soflia-studio',nonce,type:'visit-room',detail:{room_id:id,request_id:request}},targetOrigin);
  }) }), [nonce, targetOrigin]);
  useLayoutEffect(() => {
    const frameWindow = frame.current?.contentWindow;
    const pendingRooms=roomRequests.current,audio=audioSender.current;
    let ready = false, expired = false;
    function expire() {
      expired = true;
      callbacks.current.onStatus(false, ready
        ? 'Zoom no confirmó el ingreso en 40 segundos. Reintenta conectar la sesión.'
        : 'No se pudo cargar la conexión audiovisual. Reintenta entrar a la sesión.');
    }
    let timeout = window.setTimeout(expire, 20000);
    function receive(event: MessageEvent) {
      if (expired || event.source !== frame.current?.contentWindow || event.origin !== (targetOrigin === '*' ? 'null' : targetOrigin)) return;
      const message = event.data;
      if (!message || message.source !== 'soflia-zoom' || message.nonce !== nonce) return;
      if (message.type === 'ready') {
        if (ready) return;
        ready = true;
        window.clearTimeout(timeout);
        timeout = window.setTimeout(expire, 40000);
        frameWindow?.postMessage({ source: 'soflia-studio', nonce, type: 'join', detail: credentials.current, presentation: participant ? 'participant' : 'instructor' }, targetOrigin);
      }
      else if(message.type==='program-audio-answer'&&typeof message.detail?.id==='string')audioSender.current?.accept(message.detail.id,message.detail.answer);
      else if(message.type==='rooms-status'){const result=studioRoomsStatusSchema.safeParse(message.detail);if(result.success)roomsCallback.current?.(result.data);}
      else if(message.type==='room-error'&&typeof message.detail?.request_id==='string'){
        const request=roomRequests.current.get(message.detail.request_id);
        if(request){window.clearTimeout(request.timer);roomRequests.current.delete(message.detail.request_id);roomErrorCallback.current?.(typeof message.detail.detail==='string'?message.detail.detail.slice(0,240):'',studioRoomAudioCodeSchema.catch('error').parse(message.detail.code));request.resolve(false);}
      }
      else if(message.type==='room-joined'&&typeof message.detail?.request_id==='string'){
        const request=roomRequests.current.get(message.detail.request_id);
        if(request){window.clearTimeout(request.timer);roomRequests.current.delete(message.detail.request_id);request.resolve(true);}
      }
      else if (message.type === 'connected') { window.clearTimeout(timeout); connected.current=true; callbacks.current.onStatus(true); }
      else if (message.type === 'disconnected' || message.type === 'error') {
        window.clearTimeout(timeout);
        expired = true;
        const wasConnected = connected.current;
        connected.current = false;
        const { stage, code } = message.detail ?? {};
        const step = stage === 'init' ? 'preparar el SDK' : stage === 'media' ? 'iniciar los medios' : 'entrar a la sesión';
        const reason = Number.isSafeInteger(code) ? ' (código ' + code + ')' : '';
        if (message.type === 'disconnected' && wasConnected) callbacks.current.onStatus(false);
        else {
          const hint = zoomFailureHint(message.detail?.reason, code, message.detail ?? {});
          const canRetry = quality === 'high' && stage === 'join' && message.detail?.reason === 'connection' && message.detail.accepted !== false;
          callbacks.current.onStatus(false, 'Zoom falló al ' + step + reason + '. ' + hint, canRetry);
        }
      }
      else if (message.type === 'action-error') callbacks.current.onStatus(connected.current, 'No se pudo completar la acción. Usa los controles de la llamada para revisar el estado de la sesión.');
      else if (message.type === 'call-controls') { const parsed = studioCallControlsSchema.safeParse(message.detail); if (parsed.success) callbacks.current.onControls?.(parsed.data); }
      else if (message.type === 'call-devices') { const parsed=studioCallDevicesSchema.safeParse(message.detail); if(parsed.success)callbacks.current.onDevices?.(parsed.data); }
      else if (message.type === 'caption') { const parsed = studioCaptionSchema.safeParse(message.detail); if (parsed.success) callbacks.current.onCaption?.(parsed.data); }
      else if (message.type === 'visual') { const parsed = studioCallVisualSchema.safeParse(message.detail); if (parsed.success) callbacks.current.onVisual?.(parsed.data); }
      else if (message.type === 'recording') { const parsed = studioRecordingStatusSchema.safeParse(message.detail); if (parsed.success) callbacks.current.onRecording?.(parsed.data); }
      else if (message.type === 'media' && typeof message.detail?.mic === 'boolean' && typeof message.detail?.camera === 'boolean') callbacks.current.onMedia(message.detail);
      else if (message.type === 'recording-error') callbacks.current.onStatus(connected.current,'No se confirmó el inicio de la grabación. Revisa la configuración de la cuenta de Soflia.');
      else if (message.type === 'sharing' && typeof message.detail === 'boolean') callbacks.current.onShare(message.detail);
      else if (message.type === 'call-signal') { const parsed = studioReceivedSignalSchema.safeParse(message.detail); if (parsed.success) callbacks.current.onSignal?.(parsed.data); }
      else if (message.type === 'call-roster') { const parsed = studioCallRosterSchema.safeParse(message.detail); if (parsed.success) callbacks.current.onRoster?.(parsed.data); }
      else if (message.type === 'audio-notice') { const parsed = studioAudioNoticeSchema.safeParse(message.detail); if (parsed.success) callbacks.current.onAudioNotice?.(parsed.data); }
      else if (message.type === 'signal-error') callbacks.current.onSignalError?.();
      else if (message.type === 'share-stats') { const parsed = studioShareStatsSchema.safeParse(message.detail); if (parsed.success) callbacks.current.onShareStats?.(parsed.data); }
    }
    window.addEventListener('message', receive);
    return () => {
      connected.current=false;
      audio?.close();
      for(const request of pendingRooms.values()){window.clearTimeout(request.timer);request.resolve(false);}
      pendingRooms.clear();
      window.clearTimeout(timeout);
      window.removeEventListener('message', receive);
      // En StrictMode la primera limpieza ocurre antes de que el iframe solicite el ingreso.
      if (ready) frameWindow?.postMessage({ source: 'soflia-studio', nonce, type: 'leave' }, targetOrigin);
    };
  }, [nonce, targetOrigin, participant, quality]);
  return <iframe ref={frame} className="studio-zoom-frame" title="Sesión audiovisual integrada" src={url} sandbox="allow-scripts allow-same-origin allow-forms" allow="camera; microphone; display-capture; autoplay; fullscreen" />;
});
