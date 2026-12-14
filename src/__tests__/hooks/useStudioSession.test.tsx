import { act,renderHook,waitFor } from '@testing-library/react';
import { afterEach,beforeEach,describe,expect,it,vi } from 'vitest';
import { useStudioSession } from '../../components/learning-live/instructor/useStudioSession';
import { emptyStudioState } from '../../shared/live-studio-domain';
import type { StudioSnapshot } from '../../shared/live-studio.contract';
import { learningSessionRejected } from '../../shared/learning-live-session';

const auth = vi.hoisted(() => ({ recoverSofiaSession: vi.fn(async () => false) }));
vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => auth }));

const ref={organization_slug:'prueba',session_id:'00000000-0000-4000-8000-000000000031'};
const studio=vi.fn(),watch=vi.fn(),unwatch=vi.fn();let invalidate:(notice:unknown)=>void;
let snapshot:StudioSnapshot;
beforeEach(()=>{
  vi.clearAllMocks();snapshot={session_id:ref.session_id,user_id:'00000000-0000-4000-8000-000000000013',can_manage:false,title:'Prueba',server_time:new Date().toISOString(),state:emptyStudioState(),asset_urls:{}};
  studio.mockImplementation(async(reference)=>({success:true,snapshot:{...snapshot,session_id:reference.session_id}}));watch.mockResolvedValue({success:true});
  window.learningLive={studio,watchStudio:watch,unwatchStudio:unwatch,onStudioEvent:callback=>{invalidate=callback;return vi.fn();},workspace:vi.fn(),open:vi.fn(),getPending:async()=>null,onRequested:()=>()=>{}};
});
afterEach(()=>{delete window.learningLive;});

describe('suscripción y recuperación del estudio',()=>{
  it('descarta el acceso anterior y vuelve a consultar el aula tras renovar SOFIA', async () => {
    const { result } = renderHook(() => useStudioSession(ref));
    await waitFor(() => expect(result.current.snapshot?.session_id).toBe(ref.session_id));
    await waitFor(() => expect(result.current.busy).toBe(false));
    studio.mockClear();
    studio.mockResolvedValueOnce(learningSessionRejected);
    let finish!: (recovered: boolean) => void;
    auth.recoverSofiaSession.mockReturnValueOnce(new Promise<boolean>(resolve => { finish = resolve; }));
    let reading!: Promise<void>;
    act(() => { reading = result.current.refresh(); });
    await waitFor(() => expect(auth.recoverSofiaSession).toHaveBeenCalledOnce());
    expect(result.current.snapshot).toBeNull();
    await act(async () => { finish(true); await reading; });
    expect(result.current.snapshot?.session_id).toBe(ref.session_id);
    expect(studio.mock.calls).toEqual([[ref, { type: 'snapshot' }], [ref, { type: 'snapshot' }]]);
  });
  it('mantiene el acceso cerrado si Learning rechaza también la credencial renovada', async () => {
    studio.mockResolvedValueOnce(learningSessionRejected).mockResolvedValueOnce(learningSessionRejected);
    auth.recoverSofiaSession.mockResolvedValueOnce(true);
    const { result } = renderHook(() => useStudioSession(ref));
    await waitFor(() => expect(result.current.error).toBe(learningSessionRejected.error));
    expect(studio).toHaveBeenCalledTimes(2);
    expect(auth.recoverSofiaSession).toHaveBeenCalledOnce();
    expect(watch).not.toHaveBeenCalled();
  });
  it('conserva el identificador del mensaje cuando reintenta un comando sin respuesta',async()=>{
    const {result}=renderHook(()=>useStudioSession(ref));
    await waitFor(()=>expect(watch).toHaveBeenCalledOnce());
    await waitFor(()=>expect(result.current.busy).toBe(false));
    studio.mockClear();
    studio.mockResolvedValueOnce({success:false,code:'unavailable',error:'Respuesta perdida'});
    const messageId: string='00000000-0000-4000-8000-000000000071';
    const command={type:'post' as const,content:'@SofLIA explica la actividad',question:true,room_id:null};
    await act(async()=>{expect(await result.current.send(command,messageId)).toBe(true);});
    expect(studio).toHaveBeenCalledTimes(2);
    for(const [reference,operation] of studio.mock.calls){
      expect(reference).toEqual(ref);
      expect(operation).toMatchObject({type:'command',id:messageId,command});
    }
  });
  it('reanuda suscripción y presencia si la primera lectura falla y después se reintenta',async()=>{
    studio.mockResolvedValueOnce({success:false,code:'unavailable',error:'Primera carga sin red'});
    const {result}=renderHook(()=>useStudioSession(ref));await waitFor(()=>expect(result.current.error).toBe('Primera carga sin red'));expect(watch).not.toHaveBeenCalled();
    await act(async()=>result.current.reconnect());expect(watch).toHaveBeenCalledOnce();expect(studio.mock.calls.some(([,operation])=>operation.type==='command'&&operation.command.type==='presence')).toBe(true);expect(result.current.error).toBe('');
  });
  it('recupera el snapshot tras invalidación y limpia un fallo transitorio de lectura',async()=>{
    const {result}=renderHook(()=>useStudioSession(ref));await waitFor(()=>expect(watch).toHaveBeenCalledOnce());
    await waitFor(()=>expect(result.current.busy).toBe(false));
    studio.mockResolvedValueOnce({success:false,code:'unavailable',error:'Sin red'});
    await act(async()=>invalidate({session_id:ref.session_id,status:'changed'}));expect(result.current.error).toBe('Sin red');
    snapshot={...snapshot,state:{...snapshot.state,revision:1,messages:[{id:'00000000-0000-4000-8000-000000000071',user_id:snapshot.user_id,author:'Alumno',instructor:false,content:'Nuevo',question:false,room_id:null,created_at:new Date().toISOString()}]}};
    await act(async()=>invalidate({session_id:ref.session_id,status:'connected'}));await waitFor(()=>expect(result.current.snapshot?.state.messages[0].content).toBe('Nuevo'));expect(result.current.error).toBe('');expect(result.current.realtime).toBe('Realtime conectado');
  });
  it('permite reintentar la suscripción fallida sin crear intentos simultáneos',async()=>{
    watch.mockResolvedValueOnce({success:false});const {result}=renderHook(()=>useStudioSession(ref));await waitFor(()=>expect(result.current.realtime).toBe('Realtime no disponible'));
    await act(async()=>{await Promise.all([result.current.reconnect(),result.current.reconnect()]);});expect(watch).toHaveBeenCalledTimes(2);
  });
  it('no permite que una suscripción anterior pendiente cierre la nueva sesión',async()=>{
    let complete!:(value:{success:boolean})=>void;watch.mockReturnValueOnce(new Promise(resolve=>{complete=resolve;}));
    const {rerender}=renderHook(({reference})=>useStudioSession(reference),{initialProps:{reference:ref}});await waitFor(()=>expect(watch).toHaveBeenCalledOnce());
    rerender({reference:{...ref,session_id:'00000000-0000-4000-8000-000000000032'}});await waitFor(()=>expect(watch).toHaveBeenCalledTimes(2));expect(unwatch).toHaveBeenCalledOnce();
    await act(async()=>complete({success:false}));expect(unwatch).toHaveBeenCalledOnce();
  });
  it('ignora invalidaciones de otra sesión y libera la suscripción al salir',async()=>{
    const {unmount}=renderHook(()=>useStudioSession(ref));await waitFor(()=>expect(watch).toHaveBeenCalledOnce());await waitFor(()=>expect(studio.mock.calls.some(([,op])=>op.type==='command')).toBe(true));
    studio.mockClear();await act(async()=>invalidate({session_id:'otra',status:'changed'}));expect(studio).not.toHaveBeenCalled();unmount();expect(unwatch).toHaveBeenCalledOnce();
  });
});

describe('revocación y respuestas tardías',()=>{
  it.each(['access_denied','not_ready'])('no restaura una respuesta de instructor después de %s',async code=>{
    snapshot={...snapshot,can_manage:true};
    const {result}=renderHook(()=>useStudioSession(ref));
    await waitFor(()=>expect(watch).toHaveBeenCalledOnce());
    await waitFor(()=>expect(result.current.busy).toBe(false));
    let finish!:(value:unknown)=>void;
    studio.mockReturnValueOnce(new Promise(resolve=>{finish=resolve;}));
    let sending!:Promise<boolean>;
    act(()=>{sending=result.current.send({type:'moderation',locked:true,reactions:true});});
    studio.mockResolvedValueOnce({success:false,code,error:'Acceso revocado'});
    await act(async()=>result.current.refresh());
    expect(result.current.snapshot).toBeNull();
    await act(async()=>{finish({success:true,snapshot});await sending;});
    expect(result.current.snapshot).toBeNull();
  });
  it('no restaura permisos de instructor desde una respuesta anterior a la degradación',async()=>{
    snapshot={...snapshot,can_manage:true};
    const {result}=renderHook(()=>useStudioSession(ref));
    await waitFor(()=>expect(watch).toHaveBeenCalledOnce());await waitFor(()=>expect(result.current.busy).toBe(false));
    const previous=snapshot;let finish!:(value:unknown)=>void;
    studio.mockReturnValueOnce(new Promise(resolve=>{finish=resolve;}));
    let sending!:Promise<boolean>;act(()=>{sending=result.current.send({type:'moderation',locked:true,reactions:true});});
    snapshot={...snapshot,can_manage:false};
    await act(async()=>result.current.refresh());expect(result.current.snapshot?.can_manage).toBe(false);
    await act(async()=>{finish({success:true,snapshot:previous});await sending;});
    expect(result.current.snapshot?.can_manage).toBe(false);
  });
});

it('oculta la sesión anterior de inmediato al cambiar la referencia y descarta su respuesta tardía',async()=>{
  const {result,rerender}=renderHook(({reference})=>useStudioSession(reference),{initialProps:{reference:ref}});
  await waitFor(()=>expect(watch).toHaveBeenCalledOnce());await waitFor(()=>expect(result.current.busy).toBe(false));
  let finish!:(value:unknown)=>void;studio.mockReturnValueOnce(new Promise(resolve=>{finish=resolve;}));
  let reading!:Promise<void>;act(()=>{reading=result.current.refresh();});
  studio.mockReturnValueOnce(new Promise(()=>{}));
  rerender({reference:{...ref,session_id:'00000000-0000-4000-8000-000000000032'}});
  expect(result.current.snapshot).toBeNull();
  await act(async()=>{finish({success:true,snapshot});await reading;});expect(result.current.snapshot).toBeNull();
});

it('una denegación observada invalida todas las solicitudes que ya estaban en vuelo',async()=>{
 snapshot={...snapshot,can_manage:true};
 const {result}=renderHook(()=>useStudioSession(ref));await waitFor(()=>expect(watch).toHaveBeenCalledOnce());await waitFor(()=>expect(result.current.busy).toBe(false));
 let finishRead!:(value:unknown)=>void;studio.mockReturnValueOnce(new Promise(resolve=>{finishRead=resolve;}));
 let reading!:Promise<void>;act(()=>{reading=result.current.refresh();});
 await act(async()=>result.current.send({type:'moderation',locked:true,reactions:true}));expect(result.current.snapshot?.can_manage).toBe(true);
 await act(async()=>{finishRead({success:false,code:'access_denied',error:'Revocado'});await reading;});
 expect(result.current.snapshot).toBeNull();
});
describe('respaldo sin Realtime',()=>{
  it('consulta periódicamente mientras Realtime no confirma y la espacia al conectarse',async()=>{
    vi.useFakeTimers({shouldAdvanceTime:true});
    try{
      const {result}=renderHook(()=>useStudioSession(ref));
      await waitFor(()=>expect(watch).toHaveBeenCalledOnce());await waitFor(()=>expect(result.current.busy).toBe(false));
      const reads=()=>studio.mock.calls.filter(([,operation])=>operation.type==='snapshot').length;
      const before=reads();
      await act(async()=>{await vi.advanceTimersByTimeAsync(5100);});
      expect(reads()).toBeGreaterThan(before);
      await act(async()=>invalidate({session_id:ref.session_id,status:'connected'}));
      const connected=reads();
      await act(async()=>{await vi.advanceTimersByTimeAsync(11000);});
      expect(reads()).toBe(connected);
      await act(async()=>{await vi.advanceTimersByTimeAsync(9500);});
      expect(reads()).toBe(connected+1);
    }finally{vi.useRealTimers();}
  });
  it('no deja el chat en «conectando» si Realtime nunca confirma la suscripción',async()=>{
    vi.useFakeTimers({shouldAdvanceTime:true});
    try{
      const {result}=renderHook(()=>useStudioSession(ref));
      await waitFor(()=>expect(watch).toHaveBeenCalledOnce());expect(result.current.realtime).toBe('Conectando Realtime');
      await act(async()=>{await vi.advanceTimersByTimeAsync(15100);});
      expect(result.current.realtime).toBe('Realtime no disponible');
    }finally{vi.useRealTimers();}
  });
});
describe('recuperación de Realtime sin botón',()=>{
  it('reintenta la suscripción en segundo plano cuando el canal no está disponible',async()=>{
    vi.useFakeTimers({shouldAdvanceTime:true});
    try{
      watch.mockResolvedValueOnce({success:false});
      const {result}=renderHook(()=>useStudioSession(ref));
      await waitFor(()=>expect(result.current.realtime).toBe('Realtime no disponible'));
      await act(async()=>{await vi.advanceTimersByTimeAsync(30100);});
      expect(watch).toHaveBeenCalledTimes(2);
    }finally{vi.useRealTimers();}
  });
});
describe('SofLIA y comandos rechazados no cierran el aula',()=>{
  const post='00000000-0000-4000-8000-000000000050';
  async function ready(){
    const view=renderHook(()=>useStudioSession(ref));
    await waitFor(()=>expect(watch).toHaveBeenCalledOnce());await waitFor(()=>expect(view.result.current.busy).toBe(false));
    return view;
  }
  // SofLIA deshabilitada (403), un Learning que aún no conoce `soflia_public` (400) o una respuesta incompatible.
  it.each([
    {code:'access_denied',error:'SofLIA no está habilitada en este chat.'},
    {code:'access_denied',error:'Learning no autorizó esta operación.'},
    {code:'not_ready',error:'La cuenta cambió durante la operación.'},
    {code:'unavailable',error:'No se pudo completar la operación del estudio.'},
  ])('una mención a SofLIA rechazada ($code) solo devuelve el aviso del chat',async({code,error})=>{
    const {result}=await ready();
    studio.mockResolvedValueOnce({success:false,code,error});
    let answer:string|undefined;
    await act(async()=>{answer=await result.current.askTutor(post);});
    expect(answer).toBe(error);
    expect(studio).toHaveBeenCalledWith(ref,{type:'soflia_public',post_id:post});
    expect(result.current.snapshot?.session_id).toBe(ref.session_id);
  });
  it('un comando rechazado no vacía el aula si la lectura posterior confirma el acceso',async()=>{
    const {result}=await ready();
    studio.mockResolvedValueOnce({success:false,code:'access_denied',error:'Tu chat está en modo lectura'});
    let ok:boolean|undefined;
    await act(async()=>{ok=await result.current.send({type:'post',content:'@SofLIA ¿qué es un sprint?',question:true,room_id:null});});
    expect(ok).toBe(false);
    expect(result.current.snapshot?.session_id).toBe(ref.session_id);
    expect(result.current.error).toBe('Tu chat está en modo lectura');
  });
  it('si la lectura posterior confirma la revocación, el aula sí se cierra',async()=>{
    const {result}=await ready();
    studio.mockResolvedValueOnce({success:false,code:'access_denied',error:'Revocado'}).mockResolvedValueOnce({success:false,code:'access_denied',error:'Revocado'});
    await act(async()=>{await result.current.send({type:'post',content:'Hola',question:false,room_id:null});});
    expect(result.current.snapshot).toBeNull();
  });
});
