import { keepConfirmedSessionStatus } from '../../../shared/studio-session-status';
import { useCallback, useEffect, useRef, useState } from 'react';
import { isLearningSessionRejected, learningSessionRejected, type LearningLiveSessionReference } from '../../../shared/learning-live-session';
import { useAuth } from '../../../contexts/AuthContext';
import { STUDIO_TUTOR_UNAVAILABLE, type StudioCommand, type StudioSnapshot } from '../../../shared/live-studio.contract';
import { onStudioInvalidation, studioCommand, studioOperation, uploadStudioFile } from '../../../services/live-studio-service';
import { StudioAssetUrls } from '../../../services/studio-asset-urls';

/** Lectura de respaldo mientras Realtime no confirma la suscripción. */
export const STUDIO_FALLBACK_INSTRUCTOR_MS = 3000;
export const STUDIO_FALLBACK_PARTICIPANT_MS = 3000;
export const STUDIO_SAFETY_REFRESH_MS = 20000;
export const STUDIO_RESUBSCRIBE_MS = 30000;

export function useStudioSession(reference: LearningLiveSessionReference) {
  const { recoverSofiaSession } = useAuth();
  const slug = reference.organization_slug, session = reference.session_id;
  const scope = slug + ':' + session;
  const [scopedSnapshot, setScopedSnapshot] = useState<{ scope: string; value: StudioSnapshot } | null>(null);
  const snapshot = scopedSnapshot?.scope === scope ? scopedSnapshot.value : null;
  const setSnapshot = useCallback((value: StudioSnapshot | null) => {
    setScopedSnapshot(value ? { scope, value } : null);
  }, [scope]);
  const [error, setError] = useState('');
  const [readError,setReadError]=useState('');
  const [busy, setBusy] = useState(false);
  const [realtime, setRealtime] = useState('Conectando Realtime');
  const current = useRef<StudioSnapshot | null>(null);
  const epoch = useRef(0);
  const requestOrder = useRef(0);
  const acceptedOrder = useRef(0);
  // La revisión de contenido no cambia al revocar permisos. Ordenar también las respuestas.
  // Solo una lectura del aula acredita una revocación: un comando o SofLIA rechazados (400/403 de dominio,
  // o un Learning que aún no conoce la operación) no son pérdida de acceso y nunca vacían el aula.
  const accept = useCallback((order: number, result: Awaited<ReturnType<typeof studioOperation>>, authoritative = true) => {
    const denied = authoritative && !result.success && ['not_ready', 'access_denied'].includes(result.code);
    const downgraded = result.success && result.snapshot && current.current?.can_manage && !result.snapshot.can_manage;
    // Una revocación observada invalida todas las respuestas ya solicitadas, sea cual sea su orden.
    if (denied || downgraded) {
      acceptedOrder.current = ++requestOrder.current;
      if (denied) { current.current = null; assets.current.clear(); setSnapshot(null); }
      return true;
    }
    if (order < acceptedOrder.current) return false;
    acceptedOrder.current = order;
    return true;
  }, [setSnapshot]);
  const commandPending = useRef(false);
  const reading = useRef(false);
  const dirty = useRef(false);
  const watching = useRef(false);
  const reconnecting=useRef(false);
  const assets = useRef(new StudioAssetUrls());
  const refresh = useCallback(async () => {
    if (reading.current) { dirty.current = true; return; }
    reading.current = true;
    const generation = epoch.current;
    const query = () => studioOperation({ organization_slug: slug, session_id: session }, { type: 'snapshot' });
    let attemptedRecovery = false;
    try {
      do {
        dirty.current = false;
        let order = ++requestOrder.current;
        let result = await query();
        if (generation !== epoch.current || !accept(order, result)) return;
        if (!attemptedRecovery && isLearningSessionRejected(result)) {
          attemptedRecovery = true;
          if (await recoverSofiaSession() && generation === epoch.current) {
            order = ++requestOrder.current;
            result = await query();
            if (generation !== epoch.current || !accept(order, result)) return;
          }
          if (generation !== epoch.current) return;
        }
        if (!result.success || !result.snapshot) {
          setReadError(result.success ? 'Learning no devolvió el estado del estudio.' : result.error);
          return;
        }
        setReadError('');
        setError(previous => previous === learningSessionRejected.error ? '' : previous);
        if (!current.current || result.snapshot.user_id !== current.current.user_id || result.snapshot.can_manage !== current.current.can_manage || result.snapshot.state.revision >= current.current.state.revision) { current.current = assets.current.normalize(keepConfirmedSessionStatus(current.current, result.snapshot), Date.now()); setSnapshot(current.current); }
      } while (dirty.current);
    } finally { if (generation === epoch.current) reading.current = false; }
  }, [slug, session, accept, setSnapshot, recoverSofiaSession]);
  const subscribe = useCallback(async () => {
    if(watching.current)return;
    if(!current.current){setRealtime('Realtime no disponible');return;}
    watching.current=true;
    const generation=epoch.current;
    try {
      setRealtime('Conectando Realtime');
      const result=await window.learningLive?.watchStudio?.({organization_slug:slug,session_id:session});
      if(generation===epoch.current&&!result?.success)setRealtime('Realtime no disponible');
      // Una suscripción que nunca confirma no debe mostrarse como «conectando» indefinidamente.
      else window.setTimeout(()=>{if(generation===epoch.current)setRealtime(previous=>previous==='Conectando Realtime'?'Realtime no disponible':previous);},15000);
    } catch { if(generation===epoch.current)setRealtime('Realtime no disponible'); }
    finally { if(generation===epoch.current)watching.current=false; }
  },[slug,session]);
  const send = useCallback(async (command: StudioCommand, id?: string) => {
    if (!current.current || commandPending.current) return false;
    const generation = epoch.current;
    commandPending.current = true; setBusy(true); setError('');
    try {
      const order = ++requestOrder.current;
      const result = await studioCommand({ organization_slug: slug, session_id: session }, current.current.state.revision, command, id);
      // Un rechazo vuelve a leer el aula; esa lectura decide si el acceso realmente se perdió.
      if (generation !== epoch.current || !accept(order, result, false)) return false;
      if (!result.success || !result.snapshot) {
        if (result.success || result.code !== 'conflict' || command.type !== 'presence') setError(result.success ? 'Learning no confirmó la acción.' : result.error);
        await refresh(); return false;
      }
      if (!current.current || result.snapshot.user_id !== current.current.user_id || result.snapshot.can_manage !== current.current.can_manage || result.snapshot.state.revision >= current.current.state.revision) { current.current = assets.current.normalize(keepConfirmedSessionStatus(current.current, result.snapshot), Date.now()); setSnapshot(current.current); }
      return true;
    } finally { if (generation === epoch.current) { commandPending.current = false; setBusy(false); } }
  }, [slug, session, refresh, accept, setSnapshot]);
  const askTutor = useCallback(async (postId: string) => {
    const generation = epoch.current;
    const userId = current.current?.user_id;
    if (!userId) return STUDIO_TUTOR_UNAVAILABLE;
    const order = ++requestOrder.current;
    const result = await studioOperation({ organization_slug: slug, session_id: session }, { type: 'soflia_public', post_id: postId });
    if (generation !== epoch.current || current.current?.user_id !== userId) return STUDIO_TUTOR_UNAVAILABLE;
    // SofLIA deshabilitada, sin consentimiento o un Learning anterior responden 4xx: solo es un aviso del chat.
    if (!result.success) return result.error || STUDIO_TUTOR_UNAVAILABLE;
    if (!accept(order, result, false)) return STUDIO_TUTOR_UNAVAILABLE;
    const updated = result.snapshot;
    if (!updated || updated.user_id !== userId ||
      !updated.tutor_replies?.some(reply => reply.post_id === postId && reply.user_id === userId)) {
      await refresh();
      return STUDIO_TUTOR_UNAVAILABLE;
    }
    if (updated.can_manage !== current.current.can_manage || updated.state.revision >= current.current.state.revision) {
      current.current = assets.current.normalize(keepConfirmedSessionStatus(current.current, updated), Date.now());
      setSnapshot(current.current);
    }
  }, [slug, session, refresh, accept, setSnapshot]);
  const reconnect=useCallback(async()=>{
    if(reconnecting.current||watching.current)return;
    reconnecting.current=true;const generation=epoch.current;setError('');
    try{
      await refresh();if(generation!==epoch.current)return;
      await subscribe();if(generation!==epoch.current||!current.current)return;
      const room_id=current.current.state.members.find(member=>member.user_id===current.current?.user_id)?.room_id??null;
      await send({type:'presence',room_id});
    } finally{if(generation===epoch.current)reconnecting.current=false;}
  },[refresh,subscribe,send]);
  useEffect(() => {
    epoch.current++; current.current = null; reading.current = false; commandPending.current = false; watching.current=false; reconnecting.current=false; assets.current.clear();
    const generation = epoch.current;
    let disposed = false;
    const stop = onStudioInvalidation(session, (status) => {
      if (disposed) return;
      if (status !== 'changed') setRealtime(status === 'connected' ? 'Realtime conectado' : 'Realtime desconectado');
      if (status !== 'disconnected') void refresh();
    });
    void refresh().then(async () => {
      if (disposed) return;
      await subscribe();
      if(disposed)return;
      await send({ type: 'presence', room_id: null });
    });
    // Lease de presencia; no sondeo de chat. Se serializa con acciones del usuario.
    const heartbeat = window.setInterval(() => {
      if (!disposed && current.current && !commandPending.current) {
        const room_id = current.current.state.members.find((member) => member.user_id === current.current?.user_id)?.room_id ?? null;
        void send({ type: 'presence', room_id });
      }
    }, 30000);
    return () => { disposed = true; epoch.current = generation + 1; stop(); window.clearInterval(heartbeat); void window.learningLive?.unwatchStudio?.(); };
  }, [slug, session, refresh, send, subscribe]);
  const realtimeConnected = realtime === 'Realtime conectado';
  const realtimeConnecting = realtime === 'Conectando Realtime', hasSnapshot = !!snapshot;
  useEffect(() => {
    if (realtimeConnected || realtimeConnecting || !hasSnapshot) return;
    // Sin botón de reconexión: reintenta la suscripción en segundo plano mientras la lectura periódica cubre el hueco.
    const timer = window.setInterval(() => { if (!document.hidden) void subscribe(); }, STUDIO_RESUBSCRIBE_MS);
    return () => window.clearInterval(timer);
  }, [realtimeConnected, realtimeConnecting, hasSnapshot, subscribe]);
  const loaded = !!snapshot, manages = !!snapshot?.can_manage;
  const closed = snapshot?.session_status === 'ended' || snapshot?.session_status === 'cancelled';
  useEffect(() => {
    if (!loaded || closed) return;
    // Sin invalidaciones en vivo, chat y actividades no pueden esperar al latido de 30 s.
    // Con Realtime conectado se conserva una lectura espaciada por si el canal deja de entregar cambios.
    const interval = realtimeConnected ? STUDIO_SAFETY_REFRESH_MS : manages ? STUDIO_FALLBACK_INSTRUCTOR_MS : STUDIO_FALLBACK_PARTICIPANT_MS;
    const timer = window.setInterval(() => { if (!document.hidden) void refresh(); }, interval);
    return () => window.clearInterval(timer);
  }, [realtimeConnected, loaded, closed, manages, refresh]);
  return { snapshot, error:readError||error, busy, realtime, send, askTutor, reconnect, refresh: () => { setError(''); return refresh(); }, upload: (file: File) => uploadStudioFile(reference, file) };
}
