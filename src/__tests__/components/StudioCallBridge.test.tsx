import { act,render,screen } from '@testing-library/react';
import { afterEach,describe,expect,it,vi } from 'vitest';
import { StudioZoomFrame } from '../../components/learning-live/instructor/StudioZoomFrame';

afterEach(()=>{delete window.learningLive;});
describe('frontera audiovisual del aula',()=>{
  it('valida origen, ventana, nonce y tamaño antes de mostrar captions o capacidades',()=>{
    const onControls=vi.fn(),onCaption=vi.fn(),onDevices=vi.fn();
    const view=render(<StudioZoomFrame join={{meetingNumber:'123456789',signature:'firma',userName:'Alumno',password:'',recording_required:true,recording_recovery_allowed:false}} onStatus={vi.fn()} onMedia={vi.fn()} onShare={vi.fn()} onControls={onControls} onCaption={onCaption} onDevices={onDevices} participant/>);
    const frame=screen.getByTitle('Sesión audiovisual integrada') as HTMLIFrameElement;
    vi.spyOn(frame.contentWindow!,'postMessage').mockImplementation(()=>{});
    const nonce=frame.src.split('#')[1];
    function emit(type:string,detail:unknown,origin=location.origin,source:MessageEventSource|null=frame.contentWindow,token=nonce){act(()=>window.dispatchEvent(new MessageEvent('message',{origin,source,data:{source:'soflia-zoom',nonce:token,type,detail}})));}
    emit('caption',{text:'Privado',speaker:'A'},'https://otro.test');emit('caption',{text:'Privado',speaker:'A'},location.origin,window);emit('caption',{text:'Privado',speaker:'A'},location.origin,frame.contentWindow,'incorrecto');emit('caption',{text:'x'.repeat(2001),speaker:'A'});
    expect(onCaption).not.toHaveBeenCalled();
    emit('call-controls',{camera:true,captions:true,captionsEnabled:false,admin:true});expect(onControls).not.toHaveBeenCalled();
    emit('call-devices',{microphones:[{id:'x'.repeat(513),label:'USB'}],speakers:[],cameras:[],input:'default',output:'default',camera:'default'});expect(onDevices).not.toHaveBeenCalled();
    const devices={microphones:[{id:'mic',label:'USB'}],speakers:[],cameras:[],input:'default',output:'default',camera:'default'};emit('call-devices',devices);expect(onDevices).toHaveBeenCalledWith(devices);
    emit('caption',{text:'Subtítulo real',speaker:'Docente'});emit('call-controls',{camera:true,captions:true,captionsEnabled:true});
    expect(onCaption).toHaveBeenCalledWith({text:'Subtítulo real',speaker:'Docente'});expect(onControls).toHaveBeenCalledWith({camera:true,captions:true,captionsEnabled:true});view.unmount();
  });
});


it('un fallo de grabación o de controles no inventa una conexión antes del evento connected',()=>{
  const onStatus=vi.fn();
  const view=render(<StudioZoomFrame join={{provider:'zoom-video',sessionName:'qa_aula',token:'sintetico',userName:'QA',password:'qa123',recording_required:true}} onStatus={onStatus} onMedia={vi.fn()} onShare={vi.fn()}/>);
  const frame=screen.getByTitle('Sesión audiovisual integrada') as HTMLIFrameElement;
  vi.spyOn(frame.contentWindow!,'postMessage').mockImplementation(()=>{});
  const nonce=frame.src.split('#')[1];
  const emit=(type:string)=>act(()=>window.dispatchEvent(new MessageEvent('message',{origin:location.origin,source:frame.contentWindow,data:{source:'soflia-zoom',nonce,type}})));
  emit('recording-error');emit('action-error');
  expect(onStatus.mock.calls.every(([connected])=>connected===false)).toBe(true);
  emit('connected');expect(onStatus).toHaveBeenLastCalledWith(true);
  emit('recording-error');expect(onStatus).toHaveBeenLastCalledWith(true,expect.any(String));
  emit('disconnected');emit('action-error');expect(onStatus).toHaveBeenLastCalledWith(false);
  view.unmount();
});

it('mantiene el motivo del rechazo aunque después se destruya el cliente',()=>{
  const onStatus=vi.fn();
  const view=render(<StudioZoomFrame join={{provider:'zoom-video',sessionName:'qa_aula',token:'sintetico',userName:'QA',password:'qa123',recording_required:true}} onStatus={onStatus} onMedia={vi.fn()} onShare={vi.fn()}/>);
  const frame=screen.getByTitle('Sesión audiovisual integrada') as HTMLIFrameElement;
  const nonce=frame.src.split('#')[1];
  for(const type of ['error','disconnected'])act(()=>window.dispatchEvent(new MessageEvent('message',{origin:location.origin,source:frame.contentWindow,data:{source:'soflia-zoom',nonce,type,detail:{stage:'join',code:200}}})));
  expect(onStatus).toHaveBeenCalledExactlyOnceWith(false,expect.stringContaining('código 200'),false);
  view.unmount();
});

it.each(['sin respuesta','conectado'] as const)('limita el ingreso tras ready en modo estricto (%s)',estado=>{
  vi.useFakeTimers();
  const postMessage=vi.fn();
  const target={postMessage} as unknown as Window;
  const getter=vi.spyOn(HTMLIFrameElement.prototype,'contentWindow','get').mockReturnValue(target);
  const onStatus=vi.fn();
  const view=render(<StudioZoomFrame join={{provider:'zoom-video',sessionName:'qa',token:'sintetico',userName:'QA',password:'qa123',recording_required:true}} onStatus={onStatus} onMedia={vi.fn()} onShare={vi.fn()}/>,{reactStrictMode:true});
  try {
    const nonce=(screen.getByTitle('Sesión audiovisual integrada') as HTMLIFrameElement).src.split('#')[1];
    const emit=(type:string)=>act(()=>window.dispatchEvent(new MessageEvent('message',{origin:location.origin,source:target,data:{source:'soflia-zoom',nonce,type}})));
    if(estado==='conectado')expect(postMessage.mock.calls.some(([data])=>data.type==='leave')).toBe(false);
    emit('ready');
    if(estado==='conectado'){emit('ready');emit('connected');}
    act(()=>vi.advanceTimersByTime(60000));
    if(estado==='sin respuesta'){
      expect(onStatus).toHaveBeenCalledWith(false,expect.stringContaining('Zoom'));
      emit('connected');
    }else expect(onStatus).toHaveBeenCalledWith(true);
    expect(onStatus).toHaveBeenCalledOnce();
    expect(postMessage.mock.calls.filter(([data])=>data.type==='join')).toHaveLength(1);
  }finally{view.unmount();getter.mockRestore();vi.useRealTimers();}
});

it.each([
  [{http:0},'No se recibió respuesta HTTP',true],
  [{http:503},'HTTP 503',true],
  [{http:200,accepted:false,providerCode:123},'rechazó la solicitud de ingreso (123)',false],
  [{http:200,accepted:true},'falló la conexión posterior',true],
] as const)('distingue el fallo de transporte y la respuesta de Zoom %j',(result,hint,retry)=>{
  const onStatus=vi.fn();
  const view=render(<StudioZoomFrame quality="high" join={{provider:'zoom-video',sessionName:'qa_aula',token:'sintetico',userName:'QA',password:'qa123',recording_required:true}} onStatus={onStatus} onMedia={vi.fn()} onShare={vi.fn()}/>);
  const frame=screen.getByTitle('Sesión audiovisual integrada') as HTMLIFrameElement;
  const nonce=frame.src.split('#')[1];
  act(()=>window.dispatchEvent(new MessageEvent('message',{origin:location.origin,source:frame.contentWindow,data:{source:'soflia-zoom',nonce,type:'error',detail:{stage:'join',code:200,reason:'connection',...result}}})));
  expect(onStatus).toHaveBeenCalledExactlyOnceWith(false,expect.stringContaining(hint),retry);
  view.unmount();
});
