import { STUDIO_QUIZ_HEADER, STUDIO_RECORDING_NOTICE_HEADER, STUDIO_RECORDING_NOTICE_REQUIRED, STUDIO_CLOCK_ALARM_HEADER, STUDIO_RATING_HEADER, STUDIO_TUTOR_DISABLED, STUDIO_TUTOR_HEADER, STUDIO_TUTOR_PENDING, STUDIO_TUTOR_SETTINGS_HEADER, STUDIO_TUTOR_POLICY_REQUIRED, STUDIO_TUTOR_ROOM_CHANGED, STUDIO_TUTOR_UNAVAILABLE, studioRequestSchema, studioResponseSchema } from '../src/shared/live-studio.contract';
import { learningSessionRejected, type HubStudioResult } from '../src/shared/learning-live-session';
import { learningLiveEndpoint, readLearningResponse } from './learning-live-http';
import { createLogger } from './utils/logger';

const log = createLogger('learning-studio');
const joinFailures = {
  identidad: 'No se pudo comprobar tu sesión del Hub para conectar el audio y video.',
  solicitud: 'No se pudo contactar a Learning para conectar el audio y video.',
  respuesta: 'El Hub recibió una respuesta de Learning que no pudo validar para conectar el audio y video.',
  espera: 'Learning no completó la solicitud de audio y video en 25 segundos.',
};
const integrationUnavailable = 'El estudio de Learning todavía no está habilitado para Soflia Hub.';
const videoSdkSetup = 'El administrador de Soflia debe completar la configuración de Video SDK en Learning para conectar el aula.';
const videoSdkAccountChanged = 'La sesión se preparó con otra cuenta de Video SDK. El administrador de Soflia debe volver a preparar su conexión audiovisual.';
const zoomAccountAuth = 'Learning no pudo autenticarse con la cuenta audiovisual de Soflia. El administrador debe revisar sus credenciales.';
const learningInternal = 'Learning tuvo un error interno al preparar la conexión. Vuelve a intentar; si continúa, el administrador debe revisar los registros de Learning.';
/** Texto de diagnóstico para el registro local: sin saltos, controles ni longitud excesiva. */
function diagnostic(value: unknown) {
  if (typeof value !== 'string') return undefined;
  const printable = Array.from(value, (character) => { const code = character.charCodeAt(0); return code < 32 || code === 127 ? ' ' : character; }).join('');
  return printable.replace(/\s+/g, ' ').trim().slice(0, 200);
}
const knownJoinUnavailableErrors: Record<string, string> = {
  'Soflia debe verificar privacidad y retención de la grabación del proveedor antes de habilitar webinars.': 'Actualiza Learning para habilitar la aceptación del aviso de grabación desde el Hub.',
  'Verifica privacidad, retención y grabación cloud de la cuenta Video SDK antes de activarla.': 'El administrador de Soflia debe verificar la privacidad, retención y grabación en la nube para activar el aula.',
  'La cuenta de la organización no tiene capacidad de grabación para este evento. No se requiere licencia individual del instructor.': 'La cuenta anfitriona de Soflia no tiene habilitada la grabación en la nube o la capacidad necesaria para este evento.',
  'El evento no está preparado para grabarse automáticamente en Soflia.': 'Esta sesión requiere que el administrador de Soflia habilite la grabación automática en la nube para el evento.',
  'La reunión no tiene credenciales disponibles': 'El administrador de Soflia debe revisar la conexión de esta sesión con la cuenta anfitriona.',
  'La cuenta central no tiene correo verificado para el webinar.': 'La cuenta anfitriona de Soflia necesita un correo verificado para conectar el webinar.',
  'Configura ZOOM_CLIENT_ID para activar Zoom': 'El administrador de Soflia debe completar la configuración de la cuenta anfitriona en Learning.',
  'Configura ZOOM_CLIENT_SECRET para activar Zoom': 'El administrador de Soflia debe completar la configuración de la cuenta anfitriona en Learning.',
  'Configura ZOOM_ACCOUNT_ID para activar Zoom': 'El administrador de Soflia debe completar la configuración de la cuenta anfitriona en Learning.',
  'Zoom alcanzó su límite de solicitudes. Espera antes de volver a intentar la operación.': 'El servicio audiovisual alcanzó su límite de solicitudes. Espera un momento antes de conectar de nuevo.',
  'No se pudo acceder al módulo In Live. Verifica su configuración.': 'Learning no pudo consultar los datos necesarios para conectar esta sesión. El administrador de Soflia debe revisar el servicio.',
  'No se pudo verificar la organización': 'Learning no pudo consultar la organización de esta sesión. El administrador de Soflia debe revisar el servicio.',
  // Mensajes vigentes de Learning/Academy para el ingreso audiovisual (verificados en su código).
  'Falta configurar Meeting SDK en SofLIA Academy': 'La conexión audiovisual aún no está configurada en Learning. El administrador de Soflia debe completar la configuración para habilitar el ingreso.',
  'El par JWT de Video SDK está incompleto.': videoSdkSetup,
  'El proveedor audiovisual configurado no es válido.': videoSdkSetup,
  'La cuenta Video SDK no coincide con la del aula.': videoSdkAccountChanged,
  'La cuenta Video SDK del aula cambió.': videoSdkAccountChanged,
  'No se encontraron los datos requeridos': 'Learning no encontró la conexión audiovisual preparada para esta sesión. El administrador de Soflia debe revisar su programación.',
  'No hay anfitrión disponible.': 'No hay una cuenta anfitriona disponible para esta sesión. El administrador de Soflia debe revisar la programación.',
  'No fue posible autenticar la cuenta de Zoom': zoomAccountAuth,
  'Zoom no devolvió un token administrativo válido': zoomAccountAuth,
  'Zoom no devolvió un acceso válido a la sesión': 'El servicio audiovisual no devolvió un acceso válido a la sesión. Vuelve a intentar en un momento.',
  'Video SDK rechazó la operación. Revisa credenciales, permisos y grabación cloud de la cuenta.': 'El servicio audiovisual rechazó la conexión. El administrador de Soflia debe revisar credenciales, permisos y grabación en la nube de la cuenta.',
  'No se pudo consultar el aula Video SDK.': learningInternal,
  'No se pudo registrar la confirmación de Video SDK.': learningInternal,
  'No se pudo completar la operación In Live': learningInternal,
};
/** Fallos de Learning en lectura y comandos del estudio (no en el ingreso audiovisual). */
const knownStudioUnavailableErrors: Record<string, string> = {
  'No se pudo acceder al módulo In Live. Verifica su configuración.': 'Learning no pudo consultar los datos del estudio. Vuelve a intentar en un momento.',
  'No se pudo completar la operación In Live': 'Learning tuvo un error interno en el estudio. Vuelve a intentar en un momento.',
  'No se pudo guardar el estado de la sesión': 'Learning no pudo guardar el cambio en la sesión. Vuelve a intentar.',
};
const knownErrors: Record<string, string> = {
  'La sesión ya tiene trabajo de participantes. Conserva el paquete vigente.': 'La sesión ya tiene trabajo de participantes. Conserva el paquete vigente.',
  [STUDIO_TUTOR_POLICY_REQUIRED]: STUDIO_TUTOR_POLICY_REQUIRED,
  [STUDIO_TUTOR_DISABLED]: STUDIO_TUTOR_DISABLED,
  [STUDIO_TUTOR_ROOM_CHANGED]: STUDIO_TUTOR_ROOM_CHANGED,
  [STUDIO_TUTOR_UNAVAILABLE]: STUDIO_TUTOR_UNAVAILABLE,
  [STUDIO_TUTOR_PENDING]: STUDIO_TUTOR_PENDING,
  [STUDIO_RECORDING_NOTICE_REQUIRED]: 'Acepta el aviso de privacidad de la grabación en el Hub para conectar la sesión.',
  'Falta configurar Meeting SDK en Learning': 'La conexión audiovisual aún no está configurada en Learning. El administrador de Soflia debe completar la configuración para habilitar el ingreso.',
  'Zoom no autorizó al anfitrión; revisa el permiso ZAK': 'No se autorizó el ingreso del anfitrión. El administrador de Soflia debe revisar los permisos de la conexión audiovisual.',
  'Esta sesión aún no tiene reunión Zoom': 'La conexión audiovisual de esta sesión aún no está preparada en Learning.',
  'Tu chat está en modo lectura': 'Tu chat está en modo lectura',
  'No hay participantes conectados para distribuir': 'No hay participantes conectados para distribuir',
  'El contenido pertenece a otro curso': 'El contenido pertenece a otro curso',
  'La sesión está cerrada': 'La sesión está cerrada',
};

export async function requestLearningStudio(input: unknown, deps: { baseUrl: string; getIdentity: () => Promise<{ userId: string; accessToken: string } | null>; fetcher?: typeof fetch }): Promise<HubStudioResult> {
  const parsed = studioRequestSchema.safeParse(input);
  const endpoint = learningLiveEndpoint(deps.baseUrl, 'studio');
  if (!parsed.success || !endpoint) return { success: false, code: 'access_denied', error: 'Solicitud del estudio inválida.' };
  // Las API anteriores validan el JSON con strict(); las cabeceras conservan su contrato.
  const operation = parsed.data.operation;
  const joining = operation.type === 'zoom';
  const recordingNotice = joining ? operation.recording_notice_version : undefined;
  const request={organization_slug:parsed.data.organization_slug,session_id:parsed.data.session_id,operation:joining ? { type: 'zoom' } : operation};
  const body = JSON.stringify(request);
  if (Buffer.byteLength(body) > 32768) return { success: false, code: 'access_denied', error: 'El contenido supera el límite de la sesión.' };
  let phase: keyof typeof joinFailures = 'identidad';
  let signal: AbortSignal | undefined;
  let status: number | undefined;
  try {
    const identity = await deps.getIdentity();
    if (!identity) return { success: false, code: 'not_ready', error: 'Inicia sesión para abrir el estudio.' };
    phase = 'solicitud';
    signal = AbortSignal.timeout(25000);
    const headers = {
      'Content-Type': 'application/json',
      'X-Soflia-Studio-Participation': '1',
      'X-Soflia-Studio-Preparation': '1',
      'X-Soflia-Studio-Preparation-Receipt': '1',
      'X-Soflia-Studio-Documents': '1',
      'X-Soflia-Studio-Lifecycle': '1',
      'X-Soflia-Studio-Rooms': '1',
      [STUDIO_TUTOR_HEADER]: '1',
      // Recibe `moderation.soflia`; Learning lo retira para clientes que no negocian la cabecera.
      [STUDIO_TUTOR_SETTINGS_HEADER]: '1',
      [STUDIO_CLOCK_ALARM_HEADER]: '1',
      [STUDIO_QUIZ_HEADER]: '1',
      // Recibe `my_rating` en el snapshot y habilita la operación `rate` del participante.
      [STUDIO_RATING_HEADER]: '1',
      Authorization: `Bearer ${identity.accessToken}`,
      ...(recordingNotice === undefined ? {} : { [STUDIO_RECORDING_NOTICE_HEADER]: String(recordingNotice) }),
    };
    const response = await (deps.fetcher || fetch)(endpoint, { method: 'POST', redirect: 'error', cache: 'no-store', signal, headers, body });
    status = response.status;
    if (!response.ok) {
      let error = response.status === 409 ? 'El estado cambió. Se actualizará el panel; revisa la acción antes de reintentar.' : response.status === 404 || response.status === 405 ? integrationUnavailable : response.status === 429 ? 'Espera un momento antes de continuar.' : response.status >= 500 ? 'No se pudo conectar el estudio. Revisa la configuración de Learning.' : 'Learning no autorizó esta operación.';
      const detail = await readLearningResponse(response, 4096).catch(() => null) as { error?: unknown } | null;
      // El motivo de Learning queda en el registro local para diagnosticar; la interfaz solo muestra textos conocidos.
      if (status >= 500) log.warn({ fase: 'http', status, operacion: operation.type, detalle: diagnostic(detail?.error) }, joining ? 'Falló la autorización audiovisual de Learning' : 'Learning no completó una operación del estudio');
      if (response.status === 401) {
        // El filtro de cookies web puede rechazar una ruta aún sin habilitar para bearer.
        if (detail?.error === 'UNAUTHENTICATED') return { success: false, code: 'unavailable', error: integrationUnavailable };
        return learningSessionRejected;
      }
      if (response.status === 404 && detail?.error === 'Sesión no encontrada') return { success: false, code: 'access_denied', error: 'Esta sesión ya no está disponible en tu organización.' };
      if (typeof detail?.error === 'string') {
        if (joining && status >= 500 && Object.prototype.hasOwnProperty.call(knownJoinUnavailableErrors, detail.error)) error = knownJoinUnavailableErrors[detail.error];
        else if (joining && status >= 500 && /^Configura [A-Z0-9_]{3,64} (en Learning para habilitar Video SDK|para activar Zoom)\.?$/.test(detail.error)) error = videoSdkSetup;
        else if (status >= 500 && Object.prototype.hasOwnProperty.call(knownStudioUnavailableErrors, detail.error)) error = knownStudioUnavailableErrors[detail.error];
        else if (Object.prototype.hasOwnProperty.call(knownErrors, detail.error)) error = knownErrors[detail.error];
      }
      return { success: false, code: response.status === 429 ? 'rate_limited' : response.status === 409 ? 'conflict' : response.status >= 500 || [404, 405, 429].includes(response.status) ? 'unavailable' : 'access_denied', error };
    }
    phase = 'respuesta';
    const result = studioResponseSchema.parse(await readLearningResponse(response, 2 * 1024 * 1024));
    if ((result.snapshot?.state.engine_preparation || result.snapshot?.preparation_delivery) && !result.snapshot?.can_manage) throw new Error('Preparación privada incompatible');
    if (result.snapshot?.preparation_delivery?.status === 'ready' && !result.snapshot.state.engine_preparation) throw new Error('Acuse de preparación incompatible');
    if (result.tutor_answer && operation.type !== 'soflia_private') throw new Error('Respuesta de SofLIA incompatible');
    if (result.rating && operation.type !== 'rate') throw new Error('Calificación incompatible');
    if (result.snapshot && (result.snapshot.session_id !== parsed.data.session_id || result.snapshot.user_id !== identity.userId)) throw new Error('Actor incompatible');
    if(result.recording_snapshot && (result.recording_snapshot.session_id!==parsed.data.session_id || result.recording_snapshot.user_id!==identity.userId))throw new Error('Archivo incompatible');
    if(result.playback){
      if(result.playback.session_id!==parsed.data.session_id || result.playback.user_id!==identity.userId || parsed.data.operation.type!=='recordings' || parsed.data.operation.operation.type!=='play' || result.playback.run_id!==parsed.data.operation.operation.run_id)throw new Error('Reproducción incompatible');
      for(const segment of result.playback.segments){const target=new URL(segment.url);if(target.protocol!=='https:'||!target.hostname.endsWith('.supabase.co')||!target.pathname.startsWith('/storage/v1/object/sign/live-recordings/')||target.username||target.password||target.port)throw new Error('Vídeo incompatible');}
    }
    phase = 'identidad';
    if ((await deps.getIdentity())?.userId !== identity.userId) return { success: false, code: 'not_ready', error: 'La cuenta cambió durante la operación.' };
    if (result.upload) {
      const target = new URL(result.upload.url);
      if (target.protocol !== 'https:' || !target.hostname.endsWith('.supabase.co') || !target.pathname.startsWith('/storage/v1/object/upload/sign/live-studio-assets/') || target.username || target.password) throw new Error('Subida incompatible');
    }
    return { success: true, ...result };
  } catch {
    if (!joining) return { success: false, code: 'unavailable', error: 'No se pudo completar la operación del estudio.' };
    const failure = phase !== 'identidad' && signal?.aborted ? 'espera' : phase;
    log.warn({ fase: failure, status }, 'Falló la autorización audiovisual de Learning');
    return { success: false, code: 'unavailable', error: joinFailures[failure] };
  }
}
