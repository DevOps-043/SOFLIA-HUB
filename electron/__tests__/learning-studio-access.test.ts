import { describe, expect, it, vi } from 'vitest';
import { requestLearningStudio } from '../learning-studio-access';
import { emptyStudioState } from '../../src/shared/live-studio-domain';
import { STUDIO_RECORDING_NOTICE_HEADER, STUDIO_RECORDING_NOTICE_VERSION, studioRequestSchema,studioResponseSchema, type StudioSnapshot } from '../../src/shared/live-studio.contract';

const user = '00000000-0000-4000-8000-000000000001', session = '00000000-0000-4000-8000-000000000031';
const input = { organization_slug: 'acme', session_id: session, operation: { type: 'snapshot' } };
const deps = { baseUrl: 'https://learning.test', getIdentity: async () => ({ userId: user, accessToken: 'privado' }) };
const snapshot = { user_id: user, session_id: session, title: 'Clase', server_time: '2026-10-12T20:00:00.000Z', can_manage: true, state: emptyStudioState(), asset_urls: {} };
describe('frontera HTTP del estudio', () => {
  it('negocia el acuse privado y rechaza filtrarlo a un participante',async()=>{
    const preparation_delivery={status:'ready',prepared_at:'2026-12-11T20:00:00.000Z',source_revision:1,preparation_revision:7};
    const state={...snapshot.state,engine_preparation:{minutes:15,blocks:[{id:'inicio',purpose:'Inicio',minutes:15,explanation:'Contexto',activity:'Caso',criteria:['Claridad'],practice_ids:[]}],speaker_notes:[]}};
    const fetcher=vi.fn().mockImplementationOnce(async()=>new Response(JSON.stringify({snapshot:{...snapshot,state,preparation_delivery}})))
      .mockImplementationOnce(async()=>new Response(JSON.stringify({snapshot:{...snapshot,can_manage:false,preparation_delivery}})));
    expect(await requestLearningStudio(input,{...deps,fetcher})).toMatchObject({success:true,snapshot:{preparation_delivery}});
    expect(fetcher.mock.calls[0][1].headers['X-Soflia-Studio-Preparation-Receipt']).toBe('1');
    expect(await requestLearningStudio(input,{...deps,fetcher})).toMatchObject({success:false,code:'unavailable'});
    const inconsistent=vi.fn(async()=>new Response(JSON.stringify({snapshot:{...snapshot,preparation_delivery}})));
    expect(await requestLearningStudio(input,{...deps,fetcher:inconsistent})).toMatchObject({success:false,code:'unavailable'});
  });
  it('negocia tutoría sin cambiar el cuerpo del snapshot de clientes anteriores',async()=>{
    const fetcher=vi.fn().mockResolvedValue(new Response(JSON.stringify({snapshot})));
    expect(await requestLearningStudio(input,{...deps,fetcher})).toMatchObject({success:true,snapshot});
    const options=fetcher.mock.calls[0][1];
    expect(options.headers['X-Soflia-Studio-Tutor']).toBe('1');
    expect(JSON.parse(options.body)).toEqual(input);
  });
  it('acepta una respuesta privada solo en su operación y conserva la identidad main',async()=>{
    const operation={type:'soflia_private',question:'¿Qué actividad está publicada?',history:[]};
    const fetcher=vi.fn().mockImplementation(async()=>new Response(JSON.stringify({tutor_answer:'Consulta las instrucciones publicadas.'})));
    expect(await requestLearningStudio({...input,operation},{...deps,fetcher})).toMatchObject({success:true,tutor_answer:'Consulta las instrucciones publicadas.'});
    expect(await requestLearningStudio(input,{...deps,fetcher})).toMatchObject({success:false,code:'unavailable'});
    const getIdentity=vi.fn().mockResolvedValueOnce({userId:user,accessToken:'privado'}).mockResolvedValueOnce({userId:'00000000-0000-4000-8000-000000000002',accessToken:'otro'});
    expect(await requestLearningStudio({...input,operation},{...deps,getIdentity,fetcher})).toMatchObject({success:false,code:'not_ready'});
  });
  it('negocia participación y distingue límite 429 sin exponer el mensaje arbitrario del servidor',async()=>{
    const fetcher=vi.fn().mockResolvedValue(new Response(JSON.stringify({error:'detalle privado'}),{status:429}));
    expect(await requestLearningStudio(input,{...deps,fetcher})).toMatchObject({success:false,code:'rate_limited'});
    expect(JSON.parse(fetcher.mock.calls[0][1].body)).not.toHaveProperty('participation_version');
    expect(fetcher.mock.calls[0][1].headers['X-Soflia-Studio-Participation']).toBe('1');
    expect(fetcher.mock.calls[0][1].headers['X-Soflia-Studio-Rooms']).toBe('1');
    expect(fetcher.mock.calls[0][1].headers['X-Soflia-Studio-Tutor-Settings']).toBe('1');
    expect(fetcher.mock.calls[0][1].headers['X-Soflia-Studio-Clock-Alarm']).toBe('1');
    expect(fetcher.mock.calls[0][1].headers['X-Soflia-Studio-Quiz']).toBe('1');
    // Calificación de la clase: Learning envía `my_rating` y acepta `rate` solo con esta cabecera.
    expect(fetcher.mock.calls[0][1].headers['X-Soflia-Studio-Rating']).toBe('1');
  });
  it('acepta la calificación solo como respuesta de `rate` y conserva my_rating del participante',async()=>{
    const rating={rating:4,comment:null,updated_at:'2026-12-13T12:00:00.000Z'};
    const rate={...input,operation:{type:'rate',rating:4}};
    const fetcher=vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({rating})))
      .mockResolvedValueOnce(new Response(JSON.stringify({rating})))
      .mockResolvedValueOnce(new Response(JSON.stringify({snapshot:{...snapshot,can_manage:false,my_rating:rating}})));
    expect(await requestLearningStudio(rate,{...deps,fetcher})).toEqual({success:true,rating});
    expect(JSON.parse(fetcher.mock.calls[0][1].body).operation).toEqual({type:'rate',rating:4});
    expect(await requestLearningStudio(input,{...deps,fetcher})).toMatchObject({success:false,code:'unavailable'});
    expect(await requestLearningStudio(input,{...deps,fetcher})).toMatchObject({success:true,snapshot:{my_rating:rating}});
    expect(await requestLearningStudio({...input,operation:{type:'rate',rating:6}},{...deps,fetcher})).toMatchObject({success:false,code:'access_denied'});
    expect(fetcher).toHaveBeenCalledTimes(3);
  });
  it('negocia preparación y documentos y descarta preparación privada para un participante', async () => {
    const preparation = {
      minutes: 15,
      blocks: [{ id: 'inicio', purpose: 'Presentación', minutes: 15, explanation: 'Contexto', activity: 'Caso', criteria: ['Claridad'], practice_ids: [] }],
      speaker_notes: [],
    };
    const state = { ...snapshot.state, engine_preparation: preparation };
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ snapshot: { ...snapshot, state, published_documents: [] } })))
      .mockResolvedValueOnce(new Response(JSON.stringify({ snapshot: { ...snapshot, state, can_manage: false } })));
    expect(await requestLearningStudio(input, { ...deps, fetcher })).toMatchObject({
      success: true, snapshot: { state: { engine_preparation: preparation } },
    });
    expect(fetcher.mock.calls[0][1].headers).toMatchObject({
      'X-Soflia-Studio-Preparation': '1', 'X-Soflia-Studio-Documents': '1',
    });
    const denied = await requestLearningStudio(input, { ...deps, fetcher });
    expect(denied).toMatchObject({ success: false });
    expect(denied).not.toHaveProperty('snapshot');
  });
  it('abre el instructor con API anterior estricta sin enviar el campo nuevo en JSON',async()=>{
    const legacyRequest=studioRequestSchema.omit({participation_version:true});
    expect(legacyRequest.safeParse({...input,participation_version:1}).success).toBe(false);
    const legacyState:Record<string,unknown>=structuredClone(snapshot.state);
    delete legacyState.reaction_events;delete legacyState.participation;
    const moderation:Record<string,unknown>={...snapshot.state.moderation};delete moderation.message_interval_seconds;
    const legacySnapshot={...snapshot,state:{...legacyState,moderation}};
    const fetcher=vi.fn().mockImplementation(async(_url,options)=>legacyRequest.safeParse(JSON.parse(options.body)).success?new Response(JSON.stringify({snapshot:legacySnapshot})):new Response(JSON.stringify({error:'Datos inválidos'}),{status:400}));
    const result=await requestLearningStudio({...input,participation_version:1},{...deps,fetcher});
    expect(result).toMatchObject({success:true,snapshot:{can_manage:true,user_id:user}});
    if(result.success)expect(result.snapshot).not.toHaveProperty('participation_version');
    expect(fetcher).toHaveBeenCalledOnce();
  });
  it('conserva capacidad confirmada por servidor nuevo y no intenta degradar un 403',async()=>{
    const fetcher=vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({snapshot:{...snapshot,participation_version:1}}))).mockResolvedValueOnce(new Response('{}',{status:403}));
    expect(await requestLearningStudio(input,{...deps,fetcher})).toMatchObject({success:true,snapshot:{participation_version:1}});
    expect(await requestLearningStudio(input,{...deps,fetcher})).toMatchObject({success:false,code:'access_denied'});expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it.each([
    ['Falta configurar Meeting SDK en Learning', 'configuración para habilitar el ingreso'],
    ['Zoom no autorizó al anfitrión; revisa el permiso ZAK', 'permisos de la conexión audiovisual'],
    ['Esta sesión aún no tiene reunión Zoom', 'aún no está preparada en Learning'],
  ])('traduce el diagnóstico audiovisual %s sin exponer el proveedor', async (error, expected) => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ error }), { status: 503 }));
    const result = await requestLearningStudio({ ...input, operation: { type: 'zoom' } }, { ...deps, fetcher });
    expect(result).toMatchObject({ success: false, code: 'unavailable', error: expect.stringContaining(expected) });
    if (!result.success) expect(result.error).not.toMatch(/Zoom|SDK|ZAK/);
  });
  it.each([
    ['Soflia debe verificar privacidad y retención de la grabación del proveedor antes de habilitar webinars.', 'Actualiza Learning'],
    ['El evento no está preparado para grabarse automáticamente en Soflia.', 'habilite la grabación automática'],
    ['Configura ZOOM_CLIENT_SECRET para activar Zoom', 'configuración de la cuenta anfitriona'],
    ['No se pudo acceder al módulo In Live. Verifica su configuración.', 'no pudo consultar los datos'],
  ])('traduce el 503 conocido del ingreso sin copiar el texto del servidor', async (error, expected) => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ error }), { status: 503 }));
    const result = await requestLearningStudio({ ...input, operation: { type: 'zoom' } }, { ...deps, fetcher });
    expect(result).toMatchObject({ success: false, code: 'unavailable', error: expect.stringContaining(expected) });
    if (!result.success) expect(result.error).not.toContain(error);
  });
  it('envía la aceptación por cabecera y conserva el cuerpo que acepta Learning anterior', async () => {
    const fetcher = vi.fn().mockImplementation(async () => new Response('{}'));
    await requestLearningStudio({ ...input, operation: { type: 'zoom' } }, { ...deps, fetcher });
    await requestLearningStudio({ ...input, operation: { type: 'zoom', recording_notice_version: STUDIO_RECORDING_NOTICE_VERSION } }, { ...deps, fetcher });
    const withoutNotice = fetcher.mock.calls[0][1];
    const withNotice = fetcher.mock.calls[1][1];
    expect(withoutNotice.headers).not.toHaveProperty(STUDIO_RECORDING_NOTICE_HEADER);
    expect(withNotice.headers[STUDIO_RECORDING_NOTICE_HEADER]).toBe(String(STUDIO_RECORDING_NOTICE_VERSION));
    expect(JSON.parse(withNotice.body).operation).toEqual({ type: 'zoom' });
  });
  it('mantiene el aviso genérico para un 503 con detalle desconocido del ingreso', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: 'detalle interno del proveedor' }), { status: 503 }));
    expect(await requestLearningStudio({ ...input, operation: { type: 'zoom' } }, { ...deps, fetcher })).toEqual({
      success: false, code: 'unavailable', error: 'No se pudo conectar el estudio. Revisa la configuración de Learning.',
    });
  });
  it.each([
    [503, 'Falta configurar Meeting SDK en SofLIA Academy', 'La conexión audiovisual aún no está configurada en Learning'],
    [503, 'Configura ZOOM_VIDEO_SDK_KEY en Learning para habilitar Video SDK.', 'configuración de Video SDK en Learning'],
    [503, 'La cuenta Video SDK no coincide con la del aula.', 'otra cuenta de Video SDK'],
    [502, 'Video SDK rechazó la operación. Revisa credenciales, permisos y grabación cloud de la cuenta.', 'rechazó la conexión'],
    [502, 'No fue posible autenticar la cuenta de Zoom', 'no pudo autenticarse'],
    [500, 'No se pudo completar la operación In Live', 'error interno'],
  ])('traduce el motivo real de Learning al conectar (%s: %s)', async (status, error, expected) => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ error }), { status }));
    const result = await requestLearningStudio({ ...input, operation: { type: 'zoom' } }, { ...deps, fetcher });
    expect(result).toMatchObject({ success: false, code: 'unavailable', error: expect.stringContaining(expected) });
  });
  it('explica fallos de Learning al leer el estudio sin exponer detalles desconocidos', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'No se pudo acceder al módulo In Live. Verifica su configuración.' }), { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'detalle interno' }), { status: 503 }));
    expect(await requestLearningStudio(input, { ...deps, fetcher })).toMatchObject({ error: 'Learning no pudo consultar los datos del estudio. Vuelve a intentar en un momento.' });
    expect(await requestLearningStudio(input, { ...deps, fetcher })).toMatchObject({ error: 'No se pudo conectar el estudio. Revisa la configuración de Learning.' });
  });
  it('distingue una respuesta audiovisual incompatible de un fallo de transporte', async () => {
    const request = { ...input, operation: { type: 'zoom' } };
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ zoom: { token: 'credencial privada' } })))
      .mockRejectedValueOnce(new TypeError('detalle privado de transporte'));
    expect(await requestLearningStudio(request, { ...deps, fetcher })).toEqual({
      success: false, code: 'unavailable', error: 'El Hub recibió una respuesta de Learning que no pudo validar para conectar el audio y video.',
    });
    expect(await requestLearningStudio(request, { ...deps, fetcher })).toEqual({
      success: false, code: 'unavailable', error: 'No se pudo contactar a Learning para conectar el audio y video.',
    });
  });
  it('identifica el vencimiento del límite a partir de la señal de la solicitud', async () => {
    const timeout = AbortSignal.abort(new DOMException('Tiempo agotado', 'TimeoutError'));
    const timer = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(timeout);
    const fetcher = vi.fn<typeof fetch>(async (_url, options) => {
      options?.signal?.throwIfAborted();
      return new Response('{}');
    });
    try {
      expect(await requestLearningStudio({ ...input, operation: { type: 'zoom' } }, { ...deps, fetcher })).toEqual({
        success: false, code: 'unavailable', error: 'Learning no completó la solicitud de audio y video en 25 segundos.',
      });
      expect(timer).toHaveBeenCalledWith(25000);
    } finally {
      timer.mockRestore();
    }
  });
  it.each(['constructor', '__proto__', 'toString'])('no acepta propiedades heredadas como diagnóstico %s', async (error) => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ error }), { status: 503 }));
    expect(await requestLearningStudio(input, { ...deps, fetcher })).toEqual({ success: false, code: 'unavailable', error: 'No se pudo conectar el estudio. Revisa la configuración de Learning.' });
  });
  it('rechaza payload inválido y origen no confiable antes de consultar', async () => {
    const fetcher = vi.fn();
    expect(await requestLearningStudio({ ...input, role: 'host' }, { ...deps, fetcher })).toMatchObject({ success: false });
    expect(await requestLearningStudio(input, { ...deps, baseUrl: 'https://attacker.test/?token=x', fetcher })).toMatchObject({ success: false });
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('envía bearer solo al origen configurado y comprueba actor de retorno', async () => {
    studioResponseSchema.parse({ snapshot });
    const fetcher = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ snapshot }))).mockResolvedValueOnce(new Response(JSON.stringify({ snapshot: { ...snapshot, user_id: session } })));
    expect(await requestLearningStudio(input, { ...deps, fetcher })).toMatchObject({ success: true });
    expect(fetcher).toHaveBeenCalledWith('https://learning.test/api/auth/live/studio', expect.objectContaining({ redirect: 'error', headers: expect.objectContaining({ Authorization: 'Bearer privado' }) }));
    expect(await requestLearningStudio(input, { ...deps, fetcher })).toMatchObject({ success: false });
  });
  it('distingue conflictos y rechaza cambiar de cuenta durante la petición', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(new Response('{}', { status: 409 })).mockResolvedValueOnce(new Response(JSON.stringify({ snapshot })));
    expect(await requestLearningStudio(input, { ...deps, fetcher })).toMatchObject({ code: 'conflict' });
    const getIdentity = vi.fn().mockResolvedValueOnce({ userId: user, accessToken: 'privado' }).mockResolvedValueOnce(null);
    expect(await requestLearningStudio(input, { ...deps, fetcher, getIdentity })).toMatchObject({ code: 'not_ready' });
  });
  it('distingue el filtro web sin publicar de una sesión vencida y un permiso denegado', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'UNAUTHENTICATED' }), { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'La sesión de Soflia Hub no es válida' }), { status: 401 }))
      .mockResolvedValueOnce(new Response('{}', { status: 403 }))
      .mockResolvedValueOnce(new Response('{}', { status: 404 }))
      .mockResolvedValueOnce(new Response('{}', { status: 405 }));
    expect(await requestLearningStudio(input, { ...deps, fetcher })).toEqual({ success: false, code: 'unavailable', error: 'El estudio de Learning todavía no está habilitado para Soflia Hub.' });
    expect(await requestLearningStudio(input, { ...deps, fetcher })).toEqual({ success: false, code: 'not_ready', reason: 'session_rejected', error: 'Learning no pudo validar tu sesión. Vuelve a iniciar sesión en Hub.' });
    expect(await requestLearningStudio(input, { ...deps, fetcher })).toMatchObject({ code: 'access_denied' });
    for (let index = 0; index < 2; index++) expect(await requestLearningStudio(input, { ...deps, fetcher })).toMatchObject({ code: 'unavailable' });
  });
  it('acota el cuerpo de error y no expone mensajes internos de Learning', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({error:'UNAUTHENTICATED',extra:'x'.repeat(5000)}),{status:401}))
      .mockResolvedValueOnce(new Response(JSON.stringify({error:'dato privado del servidor'}),{status:403}));
    expect(await requestLearningStudio(input,{...deps,fetcher})).toMatchObject({code:'not_ready'});
    expect(await requestLearningStudio(input,{...deps,fetcher})).toMatchObject({error:'Learning no autorizó esta operación.'});
  });
  it('revoca el aula si el handler informa que la sesión desapareció', async () => {
    const fetcher=vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({snapshot}))).mockResolvedValueOnce(new Response(JSON.stringify({error:'Sesión no encontrada'}),{status:404}));
    expect(await requestLearningStudio(input,{...deps,fetcher})).toMatchObject({success:true});
    expect(await requestLearningStudio(input,{...deps,fetcher})).toEqual({success:false,code:'access_denied',error:'Esta sesión ya no está disponible en tu organización.'});
  });
});


it('negocia el estado académico sin cambiar el cuerpo ni aceptarlo como permiso de escritura',async()=>{
  const fetcher=vi.fn<typeof fetch>(async()=>new Response(JSON.stringify({snapshot:{...snapshot,session_status:'live'}})));
  const result=await requestLearningStudio(input,{...deps,fetcher});
  expect(result).toMatchObject({success:true,snapshot:{session_status:'live'}});
  expect(new Headers(fetcher.mock.calls[0]?.[1]?.headers).get('X-Soflia-Studio-Lifecycle')).toBe('1');
  expect(JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body))).toEqual(input);
  expect(await requestLearningStudio({...input,operation:{type:'set_status',status:'live'}},{...deps,fetcher})).toMatchObject({success:false,code:'access_denied'});
});

describe('privacidad de snapshots en transporte main',()=>{
  it.each(['correct','unpublished','answer','submission','document'])('rechaza contenido reservado %s aunque el HTTP sea exitoso',async kind=>{
    const state: StudioSnapshot['state']={...emptyStudioState(),active_quiz_id:session};
    if(kind==='correct')state.quizzes=[{id:session,question:'Pregunta',options:['A','B'],correct:0}];
    if(kind==='unpublished')state.quizzes=[{id:user,question:'NO_PUBLICADO',options:['A','B']}];
    if(kind==='answer')state.answers=[{quiz_id:session,user_id:session,answer:1}];
    if(kind==='submission')state.submissions=[{practice_id:session,user_id:session,content:'RESERVADO',created_at:snapshot.server_time}];
    const payload={snapshot:{...snapshot,can_manage:false,state,...(kind==='document'?{published_documents:[{id:'guia',kind:'facilitator_guide',title:'Guía reservada',sections:[{heading:'Respuesta',body:'RESERVADO'}]}]}:{})}};
    const result=await requestLearningStudio(input,{...deps,fetcher:async()=>new Response(JSON.stringify(payload))});
    expect(result).toMatchObject({success:false,code:'unavailable'});expect(result).not.toHaveProperty('snapshot');
  });
  it('descarta el snapshot si cambia la cuenta mientras llega la respuesta',async()=>{
    const getIdentity=vi.fn().mockResolvedValueOnce({userId:user,accessToken:'sintetico'}).mockResolvedValueOnce({userId:session,accessToken:'otro_sintetico'});
    expect(await requestLearningStudio(input,{...deps,getIdentity,fetcher:async()=>new Response(JSON.stringify({snapshot}))})).toMatchObject({success:false,code:'not_ready'});
  });
});
