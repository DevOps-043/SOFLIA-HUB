import { describe,expect,it,vi,beforeEach,afterEach } from 'vitest';
import { acceptTutorConsent,askParticipantTutor,asksAboutStage,enableOrganizationAi,participantTutorContext,STAGE_DESCRIPTION_HEADER,TutorPolicyError } from '../../services/participant-tutor';
import { emptyStudioState } from '../../shared/live-studio-domain';
import { STUDIO_TUTOR_POLICY_REQUIRED, type StudioSnapshot } from '../../shared/live-studio.contract';
import type { WorkspaceSnapshot } from '../../shared/learning-workspace.contract';
import { learningLiveService } from '../../services/learning-live-service';
import * as studioService from '../../services/live-studio-service';
const generate=vi.hoisted(()=>vi.fn());
vi.mock('../../services/openai-chat/client',()=>({getOpenAI:async()=>({responses:{create:generate}})}));
const delta=(text:string)=>({type:'response.output_text.delta',delta:text});
const access={reference:{organization_slug:'acme',session_id:'session'},userId:'student'};
let permission:WorkspaceSnapshot;
beforeEach(()=>{
  vi.clearAllMocks();
  permission={user_id:'student',is_admin:false,session:{id:'session'},policy:{version:2,ai_enabled:true,telemetry_enabled:false,retention_days:30},consent:{policy_version:2,ai_enabled:true}} as WorkspaceSnapshot;
  vi.spyOn(learningLiveService,'workspace').mockImplementation(async()=>({success:true,snapshot:permission}));
});
afterEach(()=>{ delete (window as {learningLive?:unknown}).learningLive; });
const reason=async(promise:Promise<unknown>)=>{ try { await promise; } catch(error){ return error instanceof TutorPolicyError?error.reason:'other'; } return 'none'; };

describe('Soflia tutora de la sesión',()=>{
  it('proyecta tema, práctica, materiales y documentos visibles; nunca respuestas, quizzes ni URLs firmadas',()=>{
    const state=emptyStudioState();state.practices=[{id:'p',title:'Práctica',instructions:'Pasos'}];state.quizzes=[{id:'q',question:'Secreto',options:['a','b'],correct:1}];
    state.materials=[{id:'00000000-0000-4000-8000-000000000001',name:'Lectura.pdf',kind:'reading',asset_path:'private/a.pdf',mime:'application/pdf',bytes:10},{id:'00000000-0000-4000-8000-000000000002',name:'Clave.json',kind:'quiz',asset_path:'private/q.json',mime:'application/json',bytes:10}];
    const context=participantTutorContext({title:'Clase',user_id:'u',state,asset_urls:{private:'url'},published_documents:[{id:'d',title:'Guía pública',sections:[]}]} as unknown as StudioSnapshot,'p');
    expect(context).toEqual({title:'Clase',practice:{title:'Práctica',instructions:'Pasos'},activities:['Práctica'],materials:['Lectura.pdf'],documents:['Guía pública']});
    expect(JSON.stringify(context)).not.toMatch(/Secreto|private|correct|Clave/);
  });
  it('sin Learning disponible genera por el puente nativo, sin herramientas, con cancelación y límites',async()=>{
    generate.mockResolvedValue((async function*(){yield delta('Una ');yield{type:'response.created'};yield delta('pista');})());const chunks=vi.fn();const signal=new AbortController().signal;
    expect(await askParticipantTutor('Ayuda',[{role:'user',text:'Hola'},{role:'model',text:'¿En qué te ayudo?'}],{title:'Clase'},signal,chunks,access)).toBe('Una pista');
    const [body,options]=generate.mock.calls[0];
    expect(body).toMatchObject({model:'gpt-6-luna',stream:true,store:false,max_output_tokens:1500,input:[{role:'user',content:'Hola'},{role:'assistant',content:'¿En qué te ayudo?'},{role:'user',content:'Ayuda'}]});
    expect(body).not.toHaveProperty('tools');expect(body.instructions).toContain('"title":"Clase"');expect(options).toEqual({signal,maxRetries:0});
    expect(chunks).toHaveBeenLastCalledWith('Una pista');
  });
  it('responde con el contexto académico de Learning y solo recurre al puente si Learning no está disponible',async()=>{
    (window as {learningLive?:unknown}).learningLive={studio:vi.fn()};
    const operation=vi.spyOn(studioService,'studioOperation').mockResolvedValueOnce({success:true,tutor_answer:'Respuesta con materiales'});
    await expect(askParticipantTutor('¿Qué es?',[{role:'user',text:'Hola'},{role:'model',text:'Hola'}],{title:'Clase'},new AbortController().signal,vi.fn(),access,{practiceId:'00000000-0000-4000-8000-000000000003'})).resolves.toBe('Respuesta con materiales');
    expect(operation).toHaveBeenCalledWith(access.reference,{type:'soflia_private',question:'¿Qué es?',history:[{role:'user',text:'Hola'},{role:'model',text:'Hola'}],practice_id:'00000000-0000-4000-8000-000000000003'});
    expect(generate).not.toHaveBeenCalled();
    operation.mockResolvedValueOnce({success:false,code:'unavailable',error:'Caído'});
    generate.mockResolvedValue((async function*(){yield delta('Respaldo');})());
    await expect(askParticipantTutor('¿Qué es?',[],{title:'Clase'},new AbortController().signal,vi.fn(),access)).resolves.toBe('Respaldo');
    operation.mockResolvedValueOnce({success:false,code:'access_denied',error:STUDIO_TUTOR_POLICY_REQUIRED});
    expect(await reason(askParticipantTutor('¿Qué es?',[],{title:'Clase'},new AbortController().signal,vi.fn(),access))).toBe('consent_required');
  });
  it('describe la transmisión capturada y la añade como contexto no confiable a la pregunta',async()=>{
    (window as {learningLive?:unknown}).learningLive={studio:vi.fn()};
    const operation=vi.spyOn(studioService,'studioOperation').mockResolvedValueOnce({success:true,tutor_answer:'Es la lámina B1'});
    generate.mockResolvedValueOnce({output_text:'Lámina «B1: cinco criterios y dos vacíos».'});
    const phases:string[]=[];
    await askParticipantTutor('¿Qué estamos viendo?',[],{title:'Clase'},new AbortController().signal,vi.fn(),access,{frame:'data:image/jpeg;base64,AAAA',onPhase:phase=>phases.push(phase)});
    expect(generate.mock.calls[0][0].input[0].content[1]).toEqual({type:'input_image',image_url:'data:image/jpeg;base64,AAAA',detail:'auto'});
    expect(operation.mock.calls[0][1]).toMatchObject({question:`¿Qué estamos viendo?\n\n${STAGE_DESCRIPTION_HEADER}\nLámina «B1: cinco criterios y dos vacíos».`});
    expect(phases).toEqual(['verifying','viewing','thinking']);
    expect(asksAboutStage('¿qué dice esta lámina?')).toBe(true);expect(asksAboutStage('Dame una pista')).toBe(false);
  });
  it('distingue una verificación fallida de la política y reintenta una vez si Learning está ocupado',async()=>{
    vi.mocked(learningLiveService.workspace).mockResolvedValueOnce({success:false,code:'unavailable',error:'Ocupado'}).mockResolvedValueOnce({success:false,code:'unavailable',error:'Ocupado'});
    await expect(askParticipantTutor('Ayuda',[],{title:'Clase'},new AbortController().signal,vi.fn(),access)).rejects.toThrow('No pudimos verificar');
    expect(learningLiveService.workspace).toHaveBeenCalledTimes(2);expect(generate).not.toHaveBeenCalled();
    vi.mocked(learningLiveService.workspace).mockResolvedValueOnce({success:false,code:'unavailable',error:'Ocupado'});
    generate.mockResolvedValue((async function*(){yield delta('Listo');})());
    await expect(askParticipantTutor('Ayuda',[],{title:'Clase'},new AbortController().signal,vi.fn(),access)).resolves.toBe('Listo');
  });
  it('rechaza entrada larga y cancelación antes de solicitar IA',async()=>{
    const controller=new AbortController();controller.abort();await expect(askParticipantTutor('Ayuda',[],{title:'Clase'},controller.signal,vi.fn())).rejects.toThrow();
    await expect(askParticipantTutor('x'.repeat(2001),[],{title:'Clase'},new AbortController().signal,vi.fn())).rejects.toThrow('2000');expect(generate).not.toHaveBeenCalled();
  });
  it.each([
    ['sin acceso','unverified'],['otra identidad','identity'],['otra sesión','identity'],['IA deshabilitada','org_disabled'],['sin consentimiento','consent_required'],['consentimiento anterior','consent_required'],
  ] as const)('bloquea envío antes del proveedor: %s',async(name,expected)=>{
    if(name==='otra identidad') permission.user_id='other';
    if(name==='otra sesión') permission.session.id='other';
    if(name==='IA deshabilitada') permission.policy.ai_enabled=false;
    if(name==='sin consentimiento') permission.consent=null;
    if(name==='consentimiento anterior') permission.consent!.policy_version=1;
    expect(await reason(askParticipantTutor('Ayuda',[],{title:'Clase'},new AbortController().signal,vi.fn(),name==='sin acceso'?undefined:access))).toBe(expected);
    expect(generate).not.toHaveBeenCalled();
  });
  it('registra el consentimiento solo por acción explícita y la política solo con la configuración vigente',async()=>{
    await acceptTutorConsent(access);
    expect(learningLiveService.workspace).toHaveBeenLastCalledWith(access.reference,{type:'command',id:expect.any(String),command:{type:'consent',policy_version:2,ai_enabled:true,telemetry_enabled:false}});
    await enableOrganizationAi(access,{version:2,ai_enabled:false,telemetry_enabled:true,retention_days:14});
    expect(learningLiveService.workspace).toHaveBeenLastCalledWith(access.reference,{type:'command',id:expect.any(String),command:{type:'policy',ai_enabled:true,telemetry_enabled:true,retention_days:14}});
    permission.policy.ai_enabled=false;
    expect(await reason(acceptTutorConsent(access))).toBe('org_disabled');
  });
});
