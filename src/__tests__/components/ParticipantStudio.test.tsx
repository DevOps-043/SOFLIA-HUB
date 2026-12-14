import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach,beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ParticipantStudio } from '../../components/learning-live/ParticipantStudio';
import { StudioRuntimeContext, type StudioRuntime } from '../../components/learning-live/instructor/StudioRuntimeContext';
import { StudioMediaContext, type StudioMediaRuntime } from '../../components/learning-live/instructor/StudioMediaContext';
import { emptyStudioState } from '../../shared/live-studio-domain';
import type { StudioSnapshot } from '../../shared/live-studio.contract';
import { askParticipantTutor } from '../../services/participant-tutor';
vi.mock('../../services/participant-tutor',async()=>({...await vi.importActual('../../services/participant-tutor'),askParticipantTutor:vi.fn()}));
const send=vi.fn(),mute=vi.fn(),camera=vi.fn(),captions=vi.fn(),connect=vi.fn();
let snapshot:StudioSnapshot,media:StudioMediaRuntime;
beforeAll(()=>{HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};if(!window.PointerEvent)window.PointerEvent=class extends MouseEvent{readonly pointerId:number;constructor(type:string,init:PointerEventInit={}){super(type,init);this.pointerId=init.pointerId??1;}} as typeof PointerEvent;});
beforeEach(()=>{
  vi.clearAllMocks(); send.mockResolvedValue(true);vi.mocked(askParticipantTutor).mockResolvedValue('Piensa en una tarea repetitiva.');
  const state=emptyStudioState();
  state.practices=[{id:'practice',title:'Diseña tu primer flujo',instructions:'Define los pasos de una tarea.'}];
  state.quizzes=[{id:'quiz',question:'¿Qué tarea elegirías?',options:['Repetitiva','Aleatoria'],correct:0}];state.active_quiz_id='quiz';
  state.rooms=[{id:'room',name:'Sala 03',user_ids:['student']},{id:'other',name:'Sala ajena',user_ids:['another']}];
  state.members=[{user_id:'student',name:'Alumno',instructor:false,room_id:null,seen_at:new Date().toISOString()}];
  snapshot={participation_version:1,session_id:'session',user_id:'student',can_manage:false,title:'Mi clase',server_time:new Date().toISOString(),state,asset_urls:{}};
  media={zoomConnected:false,zoomPending:false,zoomStage:null,zoomMic:false,zoomCamera:false,connectZoom:connect,muteZoom:mute,toggleZoomCamera:camera,setCaptions:captions,pending:false,mic:null,camera:null,devices:[],callControls:{camera:true,captions:true,captionsEnabled:false}} as unknown as StudioMediaRuntime;
});
function open(){const runtime={snapshot,send,busy:false} as unknown as StudioRuntime;return render(<StudioRuntimeContext.Provider value={runtime}><StudioMediaContext.Provider value={media}><ParticipantStudio onBack={vi.fn()} onClose={vi.fn()}/></StudioMediaContext.Provider></StudioRuntimeContext.Provider>);}
afterEach(()=>vi.useRealTimers());
describe('aula del participante',()=>{
  it('limita paneles al reducir la ventana y libera sus observadores al salir',()=>{
    const observers:{notify:()=>void;disconnected:boolean}[]=[];
    vi.stubGlobal('ResizeObserver',class {entry:{notify:()=>void;disconnected:boolean};constructor(callback:()=>void){this.entry={notify:callback,disconnected:false};observers.push(this.entry);}observe(){}disconnect(){this.entry.disconnected=true;}});
    try{
      const panel=open(),layout=screen.getByRole('region',{name:'Aula del participante'}).querySelector('.participant-layout')!;
      const area=screen.getByRole('main',{name:'Contenido de la sesión'});let width=1200,height=700;
      layout.getBoundingClientRect=()=>({width,height} as DOMRect);area.getBoundingClientRect=()=>({width:800,height} as DOMRect);
      act(()=>observers.forEach(observer=>observer.notify()));
      const chat=screen.getByRole('separator',{name:'Cambiar ancho del chat y transmisión'}),activities=screen.getByRole('separator',{name:'Cambiar altura de actividades y transmisión'});
      fireEvent.keyDown(chat,{key:'End'});fireEvent.keyDown(activities,{key:'End'});expect(chat).toHaveAttribute('aria-valuenow','868');expect(activities).toHaveAttribute('aria-valuenow','498');
      width=600;height=400;act(()=>observers.forEach(observer=>observer.notify()));expect(chat).toHaveAttribute('aria-valuenow','268');expect(activities).toHaveAttribute('aria-valuenow','198');
      panel.unmount();expect(observers.every(observer=>observer.disconnected)).toBe(true);
    }finally{vi.unstubAllGlobals();}
  });
  it('ajusta chat y actividades sin desmontar video, borradores o práctica abierta',()=>{
    media.zoomConnected=true;media.zoomStage=<video data-testid="class-video"/>;open();
    const video=screen.getByTestId('class-video');fireEvent.change(screen.getByRole('textbox',{name:'Tu mensaje al grupo'}),{target:{value:'Mi borrador'}});
    fireEvent.click(screen.getByRole('button',{name:'Abrir actividad'}));fireEvent.change(screen.getByRole('textbox',{name:'Tu entrega'}),{target:{value:'Mi solución'}});
    const chat=screen.getByRole('separator',{name:'Cambiar ancho del chat y transmisión'}),activities=screen.getByRole('separator',{name:'Cambiar altura de actividades y transmisión'});
    fireEvent.keyDown(chat,{key:'ArrowLeft'});expect(chat).toHaveAttribute('aria-valuenow','356');fireEvent.keyDown(activities,{key:'ArrowUp'});expect(Number(activities.getAttribute('aria-valuenow'))).toBeGreaterThan(240);
    expect(screen.getByTestId('class-video')).toBe(video);expect(screen.getByRole('textbox',{name:'Tu mensaje al grupo'})).toHaveValue('Mi borrador');expect(screen.getByRole('textbox',{name:'Tu entrega'})).toHaveValue('Mi solución');expect(connect).not.toHaveBeenCalled();
    fireEvent.doubleClick(chat);expect(chat).toHaveAttribute('aria-valuenow','340');
  });
  it('abre el aula anterior sin mostrar reacciones que el servidor aún no soporta',()=>{
    delete snapshot.participation_version;open();
    expect(screen.getByRole('region',{name:'Aula del participante'})).toBeInTheDocument();expect(screen.queryByRole('button',{name:'Reacciones'})).not.toBeInTheDocument();expect(screen.getByRole('button',{name:'Activar micrófono'})).toBeEnabled();expect(connect).not.toHaveBeenCalled();
  });
  it('muestra reacciones de su sala sobre video y las retira sin publicar en el chat',()=>{
    vi.useFakeTimers();snapshot.state.reaction_events=[{id:'reaction',user_id:'peer',author:'Compañero',emoji:'🎉',room_id:null,created_at:snapshot.server_time},{id:'other',user_id:'peer2',author:'Otro equipo',emoji:'❤️',room_id:'room',created_at:snapshot.server_time}];
    open();const stage=screen.getByRole('region',{name:'Escenario de la clase'});expect(within(stage).getByText('🎉')).toBeInTheDocument();expect(within(stage).queryByText('Otro equipo')).not.toBeInTheDocument();expect(screen.getByRole('log',{name:'Mensajes de la sesión'})).not.toHaveTextContent('🎉');
    act(()=>vi.advanceTimersByTime(5000));expect(within(stage).queryByText('🎉')).not.toBeInTheDocument();expect(send).not.toHaveBeenCalled();
  });
  it('muestra la espera sin otro paso de ingreso', () => {
    snapshot.session_status = 'scheduled';
    open();
    const stage = screen.getByRole('region', { name: 'Escenario de la clase' });
    expect(within(stage).getByRole('status')).toHaveTextContent('Esperando el inicio de la clase');
    expect(screen.queryByRole('button', { name: /Unirme a la sesión|Conectar transmisión/ })).not.toBeInTheDocument();
    expect(mute).not.toHaveBeenCalled();
    expect(camera).not.toHaveBeenCalled();
  });
  it('mantiene el receptor montado mientras espera y distingue una pantalla compartida del material', () => {
    snapshot.state.scenes = [{ id: 'slide', name: 'Material de preparación', kind: 'slide', title: 'Prepara tu actividad', description: 'Lee antes de comenzar.' }];
    snapshot.state.active_scene_id = 'slide';
    const panel = () => <StudioRuntimeContext.Provider value={{ snapshot, send, busy: false } as unknown as StudioRuntime}>
      <StudioMediaContext.Provider value={media}><ParticipantStudio onBack={vi.fn()} onClose={vi.fn()} /></StudioMediaContext.Provider>
    </StudioRuntimeContext.Provider>;
    const { rerender } = render(panel());
    const stage = screen.getByRole('region', { name: 'Escenario de la clase' });
    expect(within(stage).getByText('Material de la sesión')).toBeVisible();
    expect(within(stage).queryByRole('button', { name: 'Conectar transmisión' })).not.toBeInTheDocument();

    const zoomStage = <div data-testid="receptor-aula" />;
    media = { ...media, zoomPending: true, zoomStage };
    rerender(panel());
    expect(within(stage).getByRole('status')).toHaveTextContent('Conectando con la transmisión…');
    const receiver = within(stage).getByTestId('receptor-aula');

    media = { ...media, zoomPending: false, zoomConnected: true, callVisual: { cameras: false, remoteShare: true, roomId: null } };
    rerender(panel());
    expect(within(stage).getByText('Pantalla compartida')).toBeVisible();
    expect(within(stage).queryByText('Prepara tu actividad')).not.toBeInTheDocument();
    expect(within(stage).getByTestId('receptor-aula')).toBe(receiver);

    media = { ...media, callVisual: { cameras: false, remoteShare: false, roomId: null } };
    rerender(panel());
    expect(within(stage).queryByText('Pantalla compartida')).not.toBeInTheDocument();
    expect(within(stage).getByText('Prepara tu actividad')).toBeVisible();
    expect(within(stage).getByTestId('receptor-aula')).toBe(receiver);
  });
  it('conserva la lámina vigente sobre las cámaras y cede el escenario a la pantalla compartida', () => {
    snapshot.state.scenes = [
      { id: 'slide-1', name: 'Lámina 1', kind: 'slide', title: 'Primera lámina', description: '' },
      { id: 'slide-2', name: 'Lámina 2', kind: 'slide', title: 'Segunda lámina', description: '' },
    ];
    snapshot.state.active_scene_id = 'slide-2';
    // Solo la cámara propia del participante está encendida: la lámina conserva el escenario y su vista va en la tira.
    media = { ...media, zoomConnected: true, zoomStage: <div data-testid="receptor-aula" />, callVisual: { cameras: true, remoteShare: false, roomId: null, tiles: 1 } };
    const panel = () => <StudioRuntimeContext.Provider value={{ snapshot, send, busy: false } as unknown as StudioRuntime}>
      <StudioMediaContext.Provider value={media}><ParticipantStudio onBack={vi.fn()} onClose={vi.fn()} /></StudioMediaContext.Provider>
    </StudioRuntimeContext.Provider>;
    const { rerender } = render(panel());
    const stage = screen.getByRole('region', { name: 'Escenario de la clase' });
    expect(stage).toHaveAttribute('data-tutor-stage');
    const call = within(stage).getByTestId('receptor-aula').parentElement!;
    // Con cámaras encendidas la lámina sigue en el escenario y las cámaras quedan en una ventana pequeña.
    expect(within(stage).getByText('Segunda lámina')).toBeVisible();
    expect(within(stage).getByText('Material de la sesión')).toBeVisible();
    expect(within(stage).queryByText('Primera lámina')).not.toBeInTheDocument();
    expect(call).toHaveAttribute('data-pip');
    expect(call).not.toHaveAttribute('hidden');
    expect(call.style.getPropertyValue('--pip-tiles')).toBe('1');

    // La tira crece con cada cámara (la propia incluida) y se limita a tres fichas.
    media = { ...media, callVisual: { cameras: true, remoteShare: false, roomId: null, tiles: 5 } };
    rerender(panel());
    expect(within(stage).getByText('Segunda lámina')).toBeVisible();
    expect(call.style.getPropertyValue('--pip-tiles')).toBe('3');

    media = { ...media, callVisual: { cameras: true, remoteShare: true, roomId: null } };
    rerender(panel());
    expect(within(stage).getByText('Pantalla compartida')).toBeVisible();
    expect(within(stage).queryByText('Segunda lámina')).not.toBeInTheDocument();
    expect(call).not.toHaveAttribute('data-pip');
    expect(call.style.getPropertyValue('--pip-tiles')).toBe('');

    snapshot.state.active_scene_id = null;
    media = { ...media, callVisual: { cameras: true, remoteShare: false, roomId: null } };
    rerender(panel());
    expect(within(stage).queryByText('Material de la sesión')).not.toBeInTheDocument();
    expect(within(stage).queryByText('Esperando al instructor')).not.toBeInTheDocument();
    expect(call).not.toHaveAttribute('data-pip');
  });
  it('ofrece escuchar desde el escenario sin activar el micrófono', () => {
    media.zoomConnected = true;
    media.zoomStage = <div>Transmisión de prueba</div>;
    media.callControls = { camera: true, captions: false, captionsEnabled: false, listening: false };
    media.listenZoom = vi.fn();
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Escuchar la clase' }));
    expect(media.listenZoom).toHaveBeenCalledOnce();
    expect(mute).not.toHaveBeenCalled();
  });
  it('contrae y expande sin apagar los dispositivos ni salir de la llamada',()=>{
    media.zoomConnected=true;media.zoomMic=true;media.zoomCamera=true;open();
    fireEvent.click(screen.getByRole('button',{name:'Mover o contraer controles'}));expect(screen.queryByRole('button',{name:'Silenciar micrófono'})).not.toBeInTheDocument();
    const handle=screen.getByRole('button',{name:'Mostrar controles de participación'});expect(handle).toHaveAttribute('aria-expanded','false');fireEvent.click(handle);
    expect(screen.getByRole('button',{name:'Silenciar micrófono'})).toHaveAttribute('aria-pressed','true');expect(mute).not.toHaveBeenCalled();expect(camera).not.toHaveBeenCalled();expect(connect).not.toHaveBeenCalled();
  });
  it('arrastra dentro del área, ignora el clic final y ajusta la posición al reducir tamaño',()=>{
    open();const handle=screen.getByRole('button',{name:'Mover o contraer controles'}),floating=handle.closest('.participant-floating-controls') as HTMLDivElement;
    const area=screen.getByRole('main',{name:'Contenido de la sesión'});let width=800,height=600;
    area.getBoundingClientRect=()=>({left:100,top:50,width,height} as DOMRect);
    floating.getBoundingClientRect=()=>({left:100+(parseFloat(floating.style.left)||200),top:50+(parseFloat(floating.style.top)||500),width:Math.min(430,width),height:44} as DOMRect);
    handle.setPointerCapture=vi.fn();handle.hasPointerCapture=()=>true;handle.releasePointerCapture=vi.fn();
    fireEvent.pointerDown(handle,{pointerId:7,button:0,clientX:300,clientY:550});fireEvent.pointerMove(handle,{pointerId:7,clientX:900,clientY:900});fireEvent.pointerUp(handle,{pointerId:7});fireEvent.click(handle);
    expect(floating).toHaveStyle({left:'370px',top:'556px'});expect(handle).toHaveAttribute('aria-expanded','true');expect(handle.releasePointerCapture).toHaveBeenCalledWith(7);
    fireEvent.keyDown(handle,{key:'ArrowLeft'});expect(floating).toHaveStyle({left:'354px'});
    width=300;height=250;fireEvent(window,new Event('resize'));expect(floating).toHaveStyle({left:'0px',top:'206px'});
    fireEvent.keyDown(handle,{key:'Escape'});expect(handle).toHaveAttribute('aria-expanded','false');
  });
  it('cancela un arrastre sin seguir moviendo la barra',()=>{
    open();const handle=screen.getByRole('button',{name:'Mover o contraer controles'}),floating=handle.closest('.participant-floating-controls') as HTMLDivElement;
    floating.getBoundingClientRect=()=>({left:100,top:100,width:300,height:44} as DOMRect);floating.parentElement!.getBoundingClientRect=()=>({left:0,top:0,width:800,height:600} as DOMRect);
    fireEvent.pointerDown(handle,{pointerId:4,button:0,clientX:100,clientY:100});fireEvent.pointerCancel(handle,{pointerId:4});fireEvent.pointerMove(handle,{pointerId:4,clientX:400,clientY:400});expect(floating.style.left).toBe('');
    fireEvent.click(handle);expect(handle).toHaveAttribute('aria-expanded','false');
  });
  it('configura dispositivos del SDK durante la llamada sin cambiar capturas locales',()=>{
    media.zoomConnected=true;media.zoomStage=<div>Video conectado</div>;media.callDevices={microphones:[{id:'usb',label:'Mic USB'}],speakers:[],cameras:[],input:'default',output:'default',camera:'default'};media.selectCallDevice=vi.fn();media.refreshCallDevices=vi.fn();media.selectInput=vi.fn();
    open();fireEvent.click(screen.getByRole('button',{name:'Configurar audio'}));const dialog=screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('combobox',{name:'Micrófono · entrada'}));fireEvent.click(screen.getByRole('option',{name:'Mic USB'}));
    expect(media.selectCallDevice).toHaveBeenCalledWith({kind:'microphone',id:'usb'});expect(media.selectInput).not.toHaveBeenCalled();expect(media.refreshCallDevices).toHaveBeenCalledOnce();
  });
  it('muestra un solo acceso a salas y no activa medios al entrar',()=>{
    open();expect(screen.getAllByRole('button',{name:'Salas'})).toHaveLength(1);
    expect(screen.queryByRole('region',{name:'Estadísticas de participación'})).not.toBeInTheDocument();
    expect(screen.queryByRole('button',{name:'Moderar chat'})).not.toBeInTheDocument();
    expect(connect).not.toHaveBeenCalled();expect(mute).not.toHaveBeenCalled();expect(camera).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button',{name:'Activar micrófono'}));expect(mute).not.toHaveBeenCalled();expect(screen.getByRole('status')).toHaveTextContent('cuando se conecte la transmisión');
  });
  it('solo permite visitar salas asignadas y confirma el cambio académico',async()=>{
    open();fireEvent.click(screen.getByRole('button',{name:'Salas'}));
    const dialog=screen.getByRole('dialog');expect(dialog).toHaveTextContent('Sala 03');expect(dialog).not.toHaveTextContent('Sala ajena');
    fireEvent.click(within(dialog).getByRole('button',{name:'Entrar'}));
    await waitFor(()=>expect(send).toHaveBeenCalledWith({type:'presence',room_id:'room'}));
    await waitFor(()=>expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
  it('conserva borrador de entrega tras fallo y al cerrar la actividad',async()=>{
    send.mockResolvedValue(false);open();fireEvent.click(screen.getByRole('button',{name:'Abrir actividad'}));
    fireEvent.change(screen.getByRole('textbox',{name:'Tu entrega'}),{target:{value:'Mi solución'}});fireEvent.click(screen.getByRole('button',{name:'Guardar entrega'}));
    await waitFor(()=>expect(screen.getByRole('status')).toHaveTextContent('No se guardó'));
    fireEvent.click(screen.getByRole('button',{name:'Cerrar actividad'}));fireEvent.click(screen.getByRole('button',{name:'Abrir actividad'}));
    expect(screen.getByRole('textbox',{name:'Tu entrega'})).toHaveValue('Mi solución');
  });
  it('recupera entrega propia del servidor y permite sustituirla por un borrador vacío',()=>{
    snapshot.state.submissions=[{practice_id:'practice',user_id:'student',content:'Entrega guardada',created_at:new Date().toISOString()}];
    open();fireEvent.click(screen.getByRole('button',{name:'Abrir actividad'}));
    expect(screen.getByRole('textbox',{name:'Tu entrega'})).toHaveValue('Entrega guardada');
    fireEvent.change(screen.getByRole('textbox',{name:'Tu entrega'}),{target:{value:''}});
    fireEvent.click(screen.getByRole('button',{name:'Cerrar actividad'}));fireEvent.click(screen.getByRole('button',{name:'Abrir actividad'}));
    expect(screen.getByRole('textbox',{name:'Tu entrega'})).toHaveValue('');expect(screen.getByRole('button',{name:'Guardar entrega'})).toBeDisabled();
  });
  it('retoma un quiz mixto y envía solo la abierta pendiente', async () => {
    snapshot.state.quizzes = [{ id: 'quiz', title: 'Repaso', questions: [
      { id: 'q1', kind: 'choice', question: 'Elige', options: ['Uno', 'Dos'], correct: 0 },
      { id: 'q2', kind: 'open', question: 'Explica' },
    ] }];
    snapshot.state.answers = [{ quiz_id: 'quiz', question_id: 'q1', user_id: 'student', answer: 0 }];
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Abrir quiz' }));
    expect(screen.getByRole('button', { name: /AUno/ })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Explica'), { target: { value: ' Mi idea ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar respuesta' }));
    await waitFor(() => expect(send).toHaveBeenCalledWith({ type: 'answer_quiz', quiz_id: 'quiz', question_id: 'q2', answer: 'Mi idea' }));
  });
  it('envía el quiz a la sala actual y levanta la mano por la llamada sin escribir en el chat',async()=>{
    snapshot.state.members[0].room_id='room';
    let raised=false;const raiseHand=vi.fn((value:boolean)=>{raised=value;return true;});
    media.calls={get handRaised(){return raised;},raiseHand,clearAudioNotice:vi.fn(),audioNotice:null} as unknown as StudioMediaRuntime['calls'];
    const view=open();
    fireEvent.click(screen.getByRole('tab',{name:'Actividades y materiales'}));
    fireEvent.click(screen.getByRole('button',{name:'Abrir quiz'}));fireEvent.click(screen.getByRole('button',{name:'ARepetitiva'}));
    await waitFor(()=>expect(send).toHaveBeenCalledWith({type:'answer_quiz',quiz_id:'quiz',answer:0}));
    fireEvent.click(screen.getByRole('button',{name:'Cerrar actividad'}));fireEvent.click(screen.getByRole('button',{name:'Levantar la mano'}));
    expect(raiseHand).toHaveBeenCalledWith(true);expect(screen.getByRole('status')).toHaveTextContent('El instructor ve tu mano levantada');
    expect(send).not.toHaveBeenCalledWith(expect.objectContaining({type:'post'}));
    view.rerender(<StudioRuntimeContext.Provider value={{snapshot,send,busy:false} as unknown as StudioRuntime}><StudioMediaContext.Provider value={{...media}}><ParticipantStudio onBack={vi.fn()} onClose={vi.fn()}/></StudioMediaContext.Provider></StudioRuntimeContext.Provider>);
    fireEvent.click(screen.getByRole('button',{name:'Bajar la mano'}));expect(raiseHand).toHaveBeenLastCalledWith(false);
  });
  it('explica que la mano requiere la transmisión y la conserva habilitada aunque el chat esté cerrado',()=>{
    snapshot.state.moderation.locked=true;open();
    const hand=screen.getByRole('button',{name:'Levantar la mano'});expect(hand).toBeEnabled();expect(screen.getByRole('button',{name:'Reacciones'})).toBeEnabled();
    fireEvent.click(hand);expect(screen.getByRole('status')).toHaveTextContent('cuando se conecte la transmisión');expect(send).not.toHaveBeenCalled();
  });
  it('muestra las solicitudes de audio del instructor y permite activar el micrófono',()=>{
    media.zoomConnected=true;const clear=vi.fn();
    media.calls={handRaised:false,raiseHand:vi.fn(),clearAudioNotice:clear,audioNotice:'unmute-request'} as unknown as StudioMediaRuntime['calls'];
    open();const prompt=screen.getByRole('status');expect(prompt).toHaveTextContent('El instructor te pide activar tu micrófono');
    fireEvent.click(within(prompt).getByRole('button',{name:'Activar micrófono'}));expect(mute).toHaveBeenCalledOnce();expect(clear).toHaveBeenCalled();
  });
  it('bloquea la mano solo cuando el acceso del participante está bloqueado',()=>{
    snapshot.state.moderation.restrictions.student='blocked';open();expect(screen.getByRole('button',{name:'Levantar la mano'})).toBeDisabled();
  });
  it('conecta controles del SDK y no confunde la cámara con captura local',()=>{
    media.zoomConnected=true;open();fireEvent.click(screen.getByRole('button',{name:'Activar micrófono'}));fireEvent.click(screen.getByRole('button',{name:'Activar cámara'}));fireEvent.click(screen.getByRole('button',{name:'Activar subtítulos automáticos'}));
    expect(mute).toHaveBeenCalledOnce();expect(camera).toHaveBeenCalledOnce();expect(captions).toHaveBeenCalledWith(true);
  });
  it('informa captions no disponibles y rechazo de fullscreen',async()=>{
    media.zoomConnected=true;media.callControls!.captions=false;open();
    fireEvent.click(screen.getByRole('button',{name:'Activar subtítulos automáticos'}));expect(captions).not.toHaveBeenCalled();expect(screen.getByRole('status')).toHaveTextContent('no están habilitados');
    fireEvent.click(screen.getByRole('button',{name:'Ver presentación en pantalla completa'}));
    await waitFor(()=>expect(screen.getByRole('status')).toHaveTextContent('No se pudo abrir pantalla completa'));
  });
  it('solicita pantalla completa para el escenario con sus controles y captions',async()=>{
    open();const element=screen.getByRole('region',{name:'Escenario de la clase'});const request=vi.fn().mockResolvedValue(undefined);element.requestFullscreen=request;
    fireEvent.click(screen.getByRole('button',{name:'Ver presentación en pantalla completa'}));await waitFor(()=>expect(request).toHaveBeenCalledOnce());
    expect(within(element).getByRole('button',{name:'Activar subtítulos automáticos'})).toBeInTheDocument();
  });
  it('mantiene el borrador público separado y Soflia no publica en el grupo',async()=>{
    open();fireEvent.change(screen.getByRole('textbox',{name:'Tu mensaje al grupo'}),{target:{value:'Borrador público'}});
    fireEvent.click(screen.getByRole('tab',{name:'Soflia'}));fireEvent.change(screen.getByRole('textbox',{name:'Tu pregunta a Soflia'}),{target:{value:'Ayúdame a comprender'}});
    fireEvent.click(screen.getByRole('button',{name:'Enviar pregunta a Soflia'}));
    expect(await screen.findByText('Piensa en una tarea repetitiva.')).toBeInTheDocument();expect(send).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('tab',{name:'Chat del grupo'}));expect(screen.getByRole('textbox',{name:'Tu mensaje al grupo'})).toHaveValue('Borrador público');
  });
  it('aborta la ayuda al salir y descarta una respuesta tardía',async()=>{
    let complete:(value:string)=>void=()=>{};
    vi.mocked(askParticipantTutor).mockImplementation(()=>new Promise(resolve=>{complete=resolve;}));
    const view=open();fireEvent.click(screen.getByRole('tab',{name:'Soflia'}));fireEvent.change(screen.getByRole('textbox',{name:'Tu pregunta a Soflia'}),{target:{value:'Pista'}});fireEvent.click(screen.getByRole('button',{name:'Enviar pregunta a Soflia'}));
    const signal=vi.mocked(askParticipantTutor).mock.calls[0][3];view.unmount();expect(signal.aborted).toBe(true);await act(async()=>{complete('Tarde');});
  });
});
describe('galería de participantes del alumno',()=>{
  it('alterna la galería de la llamada sin desmontar el receptor',()=>{
    const setCallView=vi.fn();media.zoomConnected=true;media.zoomStage=<div data-testid="receptor"/>;media.setCallView=setCallView;media.callVisual={cameras:true,remoteShare:true,roomId:null};
    open();const stage=screen.getByRole('region',{name:'Escenario de la clase'});const receiver=within(stage).getByTestId('receptor');
    expect(setCallView).toHaveBeenLastCalledWith('combined');expect(within(stage).getByText('Pantalla compartida')).toBeInTheDocument();
    fireEvent.click(within(stage).getByRole('button',{name:'Ver a los participantes'}));
    expect(setCallView).toHaveBeenLastCalledWith('gallery');expect(within(stage).getByText('Participantes')).toBeInTheDocument();
    fireEvent.click(within(stage).getByRole('button',{name:'Volver a la clase'}));
    expect(setCallView).toHaveBeenLastCalledWith('combined');expect(within(stage).getByTestId('receptor')).toBe(receiver);
  });
  it('explica que la galería requiere la transmisión conectada',()=>{
    open();fireEvent.click(screen.getByRole('button',{name:'Ver a los participantes'}));
    expect(screen.getByRole('status')).toHaveTextContent('cuando se conecte la transmisión');
  });
});
describe('calidad de la pantalla compartida',()=>{
  it('muestra la resolución y cadencia recibidas junto a la pantalla compartida',()=>{
    media.zoomConnected=true;media.zoomStage=<div/>;media.callVisual={cameras:false,remoteShare:true,roomId:null};media.shareStats={encoding:false,width:1920,height:1080,fps:24.6,isolated:true};
    open();expect(screen.getByText('Pantalla compartida · 1920×1080 · 25 fps')).toBeInTheDocument();
  });
  it('conserva el turno rechazado por política y ofrece aceptar la política sin borrar la pregunta',async()=>{
    const { TutorPolicyError }=await vi.importActual<typeof import('../../services/participant-tutor')>('../../services/participant-tutor');
    vi.mocked(askParticipantTutor).mockRejectedValueOnce(new TutorPolicyError('Para usar a Soflia acepta la política de IA vigente (versión 2).','consent_required',{version:2,ai_enabled:true,telemetry_enabled:false,retention_days:30}));
    open();fireEvent.click(screen.getByRole('tab',{name:'Soflia'}));
    fireEvent.change(screen.getByRole('textbox',{name:'Tu pregunta a Soflia'}),{target:{value:'hola'}});fireEvent.click(screen.getByRole('button',{name:'Enviar pregunta a Soflia'}));
    const log=screen.getByRole('log',{name:'Conversación individual con Soflia'});
    await waitFor(()=>expect(within(log).getByRole('alert')).toHaveTextContent('acepta la política de IA vigente'));
    expect(within(log).getByText('hola')).toBeInTheDocument();expect(screen.getByRole('textbox',{name:'Tu pregunta a Soflia'})).toHaveValue('');
    expect(screen.queryByRole('heading',{name:'¿En qué te ayudo con la clase?'})).not.toBeInTheDocument();
    expect(within(log).getByRole('button',{name:'Aceptar política de IA y continuar'})).toBeInTheDocument();
    fireEvent.click(within(log).getByRole('button',{name:'Editar pregunta'}));expect(screen.getByRole('textbox',{name:'Tu pregunta a Soflia'})).toHaveValue('hola');
  });
  it('ofrece copiar y guardar en notas cada respuesta de Soflia',async()=>{
    open();fireEvent.click(screen.getByRole('tab',{name:'Soflia'}));
    expect(screen.getByText(/no se publica en el chat del grupo y el instructor solo ve temas anónimos y agregados para mejorar la clase/)).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox',{name:'Tu pregunta a Soflia'}),{target:{value:'Ayúdame'}});fireEvent.click(screen.getByRole('button',{name:'Enviar pregunta a Soflia'}));
    const answer=await screen.findByRole('article',{name:'Respuesta de Soflia'});
    expect(within(answer).getByRole('button',{name:'Copiar'})).toBeInTheDocument();
    fireEvent.click(within(answer).getByRole('button',{name:'Guardar en notas'}));
    expect(within(answer).getByRole('textbox',{name:'Título'})).toHaveValue('Ayúdame');
    expect(within(answer).getByRole('textbox',{name:'Etiquetas de la nota'})).toBeInTheDocument();
    // Sin referencia de Learning el formulario rápido explica por qué no puede guardar.
    expect(await within(answer).findByRole('alert')).toHaveTextContent('Abre una sesión para usar tus notas.');
    expect(within(answer).getByRole('button',{name:'Guardar nota'})).toBeDisabled();
    fireEvent.click(within(answer).getByRole('button',{name:'Cancelar'}));
    expect(within(answer).queryByRole('textbox',{name:'Título'})).not.toBeInTheDocument();
  });
  it('abre actividades en una ventana amplia conservando el borrador de la práctica',()=>{
    open();fireEvent.click(screen.getByRole('button',{name:'Abrir actividad'}));
    fireEvent.change(screen.getByRole('textbox',{name:'Tu entrega'}),{target:{value:'Borrador amplio'}});
    fireEvent.click(screen.getByRole('button',{name:/Abrir en ventana/}));
    const dialog=screen.getByRole('dialog',{name:'Actividades y materiales'});
    expect(within(dialog).getByRole('textbox',{name:'Tu entrega'})).toHaveValue('Borrador amplio');
    expect(screen.getByRole('button',{name:'Volver al panel'})).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button',{name:'Cerrar ventana de actividades'}));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();expect(screen.getByRole('textbox',{name:'Tu entrega'})).toHaveValue('Borrador amplio');
  });
  it('muestra el temporizador destacado y suena al terminar solo si el instructor lo habilitó',()=>{
    const start=vi.fn(),close=vi.fn().mockResolvedValue(undefined);
    class FakeAudio { currentTime=0;destination={};createOscillator(){return {type:'',frequency:{setValueAtTime:vi.fn()},connect:(node:unknown)=>node,start,stop:vi.fn()};}createGain(){return {gain:{setValueAtTime:vi.fn(),exponentialRampToValueAtTime:vi.fn()},connect:(node:unknown)=>node};}close=close; }
    vi.stubGlobal('AudioContext',FakeAudio);
    try{
      const now=new Date();snapshot.server_time=now.toISOString();
      snapshot.state.clock={mode:'timer',seconds:0,running:true,alarm:false,updated_at:now.toISOString()};
      const first=open();expect(screen.getByRole('timer',{name:'Tiempo terminado'})).toHaveTextContent('¡Tiempo terminado!');expect(start).not.toHaveBeenCalled();first.unmount();
      snapshot.state.clock={mode:'timer',seconds:0,running:true,alarm:true,updated_at:new Date(now.getTime()+1).toISOString()};
      open();expect(start).toHaveBeenCalled();
    }finally{vi.unstubAllGlobals();}
  });
});
