import { StrictMode } from 'react';
import { keepConfirmedSessionStatus } from '../../shared/studio-session-status';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { StudioLifecycleNotice } from '../../components/learning-live/StudioLifecycleNotice';
import { studioConnectionLabel } from '../../components/learning-live/studio-connection-label';
import { ConnectedStudio } from '../../components/learning-live/ConnectedStudio';
import { emptyStudioState } from '../../shared/live-studio-domain';
import type { StudioSnapshot } from '../../shared/live-studio.contract';

const mocks=vi.hoisted(()=>({runtime:{} as Record<string,unknown>,operation:vi.fn(),stop:vi.fn(),refresh:vi.fn(),command:vi.fn(),clear:vi.fn().mockResolvedValue(undefined)}));
vi.mock('../../services/live-studio-service',()=>({studioOperation:mocks.operation}));
vi.mock('../../services/studio-capture',()=>({studioCapture:{clear:mocks.clear}}));
vi.mock('../../components/learning-live/instructor/useStudioSession',()=>({useStudioSession:()=>mocks.runtime}));
vi.mock('../../components/learning-live/instructor/useStudioMedia',()=>({useStudioMedia:()=>({stop:mocks.stop,error:'',pending:false})}));
vi.mock('../../components/learning-live/instructor/InstructorStudio',async()=>{
  const {useStudioMediaRuntime}=await import('../../components/learning-live/instructor/StudioMediaContext');
  return {InstructorStudio:function TestInstructor(){const media=useStudioMediaRuntime();return <><button onClick={media?.connectZoom}>Conectar QA</button>{media?.zoomStage}</>;}};
});
vi.mock('../../components/learning-live/instructor/StudioZoomFrame',async()=>{
  const {forwardRef,useImperativeHandle,useEffect}=await import('react');
  return {StudioZoomFrame:forwardRef(function TestFrame({onStatus}:{onStatus:(connected:boolean)=>void},ref){useImperativeHandle(ref,()=>({command:mocks.command,setProgramAudio:async()=>true}));useEffect(()=>()=>mocks.command('leave'),[]);return <button onClick={()=>onStatus(true)}>SDK conectado</button>;})};
});
const reference={organization_slug:'qa-escuela',session_id:'51000000-0000-4000-8000-000000000009'};
let snapshot:StudioSnapshot;
const join={provider:'zoom-video',sessionName:'qa_aula',token:'token_sintetico',userName:'Instructor QA',password:'qa123',recording_required:true};
beforeEach(()=>{
  Object.defineProperty(HTMLDialogElement.prototype,'showModal',{configurable:true,value:function(this:HTMLDialogElement){this.setAttribute('open','');}});
  Object.defineProperty(HTMLDialogElement.prototype,'close',{configurable:true,value:function(this:HTMLDialogElement){this.removeAttribute('open');}});
  vi.clearAllMocks();mocks.operation.mockResolvedValue({success:true,zoom:join});
  snapshot={session_id:reference.session_id,user_id:'51000000-0000-4000-8000-000000000004',can_manage:true,title:'Actividad de aula sintética',server_time:new Date().toISOString(),session_status:'scheduled',state:emptyStudioState(),asset_urls:{}};
  mocks.runtime={snapshot,busy:false,error:'',refresh:mocks.refresh,send:vi.fn(),reconnect:vi.fn()};
});
afterEach(cleanup);
const workspace=()=> <ConnectedStudio reference={reference} onClose={vi.fn()} onBack={vi.fn()}/>;
async function authorize(){fireEvent.click(await screen.findByText('Conectar QA'));fireEvent.click(await screen.findByRole('button',{name:'Aceptar y conectar'}));}
it('distingue conexión local, confirmación en Academy y estados terminales',()=>{
  const refresh=vi.fn();const view=render(<StudioLifecycleNotice status="scheduled" connected busy={false} refresh={refresh}/>);
  expect(screen.getByRole('status')).toHaveTextContent('Academy todavía no confirma');
  fireEvent.click(screen.getByRole('button',{name:'Actualizar confirmación'}));expect(refresh).toHaveBeenCalledOnce();
  expect(studioConnectionLabel(true,false,'scheduled')).toBe('Video conectado');
  view.rerender(<StudioLifecycleNotice status="live" connected busy={false} refresh={refresh}/>);
  expect(screen.getByRole('status')).toHaveTextContent('Inicio confirmado en Academy');
  expect(studioConnectionLabel(true,false,'live')).toBe('Sesión en vivo');
  view.rerender(<StudioLifecycleNotice status="ended" connected={false} busy={false} refresh={refresh}/>);
  expect(screen.getByRole('status')).toHaveTextContent('La sesión finalizó');
});
it('no inventa un inicio cuando la API antigua no entrega estado o el SDK aún no conecta',()=>{
  const view=render(<StudioLifecycleNotice status={undefined} connected busy={false} refresh={vi.fn()}/>);
  expect(screen.getByText(/Academy todavía no confirma/)).toBeInTheDocument();
  view.rerender(<StudioLifecycleNotice status="scheduled" connected={false} busy={false} refresh={vi.fn()}/>);
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
  expect(studioConnectionLabel(false,true,'scheduled')).toBe('Conectando sesión…');
});
it('el SDK conectado mantiene confirmación pendiente hasta actualizar live desde Academy',async()=>{
  const view=render(workspace());await authorize();
  fireEvent.click(await screen.findByRole('button',{name:'SDK conectado'}));
  expect(screen.getByRole('status')).toHaveTextContent('Academy todavía no confirma');
  mocks.runtime={...mocks.runtime,snapshot:{...snapshot,session_status:'live'}};view.rerender(workspace());
  expect(screen.getByRole('status')).toHaveTextContent('Inicio confirmado en Academy');
});
it.each(['ended','cancelled'] as const)('un cierre %s libera el iframe y evita nuevas conexiones',async status=>{
  const view=render(workspace());await authorize();
  fireEvent.click(await screen.findByRole('button',{name:'SDK conectado'}));
  mocks.runtime={...mocks.runtime,snapshot:{...snapshot,session_status:status}};view.rerender(workspace());
  await waitFor(()=>expect(screen.queryByRole('button',{name:'SDK conectado'})).not.toBeInTheDocument());
  expect(mocks.command).toHaveBeenCalledWith('leave');expect(mocks.stop).toHaveBeenCalled();
  expect(screen.queryByRole('button',{name:'Conectar QA'})).not.toBeInTheDocument();
  expect(screen.getByRole('button',{name:'Volver a mis sesiones'})).toBeInTheDocument();
});
it('descarta una autorización tardía si Academy cerró durante la solicitud',async()=>{
  let finish:(value:unknown)=>void=()=>{};mocks.operation.mockReturnValue(new Promise(resolve=>{finish=resolve;}));
  const view=render(workspace());await authorize();
  mocks.runtime={...mocks.runtime,snapshot:{...snapshot,session_status:'ended'}};view.rerender(workspace());
  await act(async()=>{finish({success:true,zoom:join});});
  expect(screen.queryByRole('button',{name:'SDK conectado'})).not.toBeInTheDocument();
});
it('un fallo al autorizar no muestra conexión o confirmación exitosa',async()=>{
  mocks.operation.mockResolvedValue({success:false,code:'unavailable',error:'No se pudo conectar.'});
  render(workspace());await authorize();expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar.');
  expect(screen.queryByRole('button',{name:'SDK conectado'})).not.toBeInTheDocument();
  expect(screen.queryByText(/Inicio confirmado/)).not.toBeInTheDocument();
});

it('ingresa una sola vez como alumno en vivo, incluso con StrictMode', async () => {
  mocks.runtime = { ...mocks.runtime, snapshot: { ...snapshot, can_manage: false, session_status: 'live' } };
  const view = render(<StrictMode>{workspace()}</StrictMode>);
  expect(await screen.findByRole('button', { name: 'SDK conectado' })).toBeInTheDocument();
  view.rerender(<StrictMode>{workspace()}</StrictMode>);
  expect(mocks.operation).toHaveBeenCalledExactlyOnceWith(reference, { type: 'zoom' });
  expect(screen.queryByRole('button', { name: 'Conectar transmisión' })).not.toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
it('espera a que Academy confirme Video SDK en vivo antes de abrir el iframe', async () => {
  mocks.runtime = { ...mocks.runtime, snapshot: { ...snapshot, can_manage: false } };
  const view = render(workspace());
  await waitFor(() => expect(mocks.operation).toHaveBeenCalledOnce());
  expect(await screen.findByText('Esperando el inicio de la clase')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'SDK conectado' })).not.toBeInTheDocument();
  mocks.runtime = { ...mocks.runtime, snapshot: { ...snapshot, can_manage: false, session_status: 'live' } };
  view.rerender(workspace());
  expect(await screen.findByRole('button', { name: 'SDK conectado' })).toBeInTheDocument();
  expect(mocks.operation).toHaveBeenCalledTimes(2);
});
it('reintenta un ingreso de alumno fallido a través del aviso', async () => {
  mocks.runtime = { ...mocks.runtime, snapshot: { ...snapshot, can_manage: false, session_status: 'live' } };
  mocks.operation.mockResolvedValueOnce({ success: false, code: 'unavailable', error: 'Conexión interrumpida.' });
  render(workspace());
  expect(await screen.findByRole('alert')).toHaveTextContent('Conexión interrumpida.');
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
  expect(await screen.findByRole('button', { name: 'SDK conectado' })).toBeInTheDocument();
  expect(mocks.operation).toHaveBeenCalledTimes(2);
});

it('una respuesta tardía no revierte live ni reabre un estado terminal del mismo actor',()=>{
  const live={...snapshot,session_status:'live' as const};
  expect(keepConfirmedSessionStatus(live,snapshot).session_status).toBe('live');
  const closed={...snapshot,session_status:'ended' as const};
  expect(keepConfirmedSessionStatus(closed,live).session_status).toBe('ended');
  expect(keepConfirmedSessionStatus(closed,{...live,session_status:undefined}).session_status).toBe('ended');
  expect(keepConfirmedSessionStatus(closed,{...snapshot,user_id:'otra-cuenta'}).session_status).toBe('scheduled');
  expect(keepConfirmedSessionStatus(closed,{...snapshot,session_id:'otra-sesion'}).session_status).toBe('scheduled');
});
