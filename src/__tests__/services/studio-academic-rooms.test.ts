import {describe,it,expect,vi} from 'vitest';
import {academicRooms,ROOMS_CLOSING,ROOMS_DISABLED,ROOMS_NOT_HOST,ROOMS_RESTARTING} from '../../../packages/zoom-runtime/academic-rooms';
import {peopleInVideoRoom,roomVideoContext,roomVideoPage} from '../../../packages/zoom-runtime/room-video-context';
import {start} from '../../../packages/zoom-runtime/video-runtime';
import {ZoomVideo} from '../../../packages/zoom-runtime/video-client';

vi.mock('../../../packages/zoom-runtime/video-client',()=>({
  ZoomVideo:{createClient:vi.fn(),destroyClient:vi.fn()}, VideoQuality:{Video_360P:1},
}));
const id=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
function fixture(host=true,manager=false){
  let rooms:Array<{subsessionId:string;subsessionName:string;userList:Array<{userId:number;userKey:string;isInSubsession:boolean}>}>=[];
  let status=1;
  let current={subsessionId:'',userStatus:'main session'};
  const api={isSubsessionEnabled:()=>true,getSubsessionList:()=>rooms,getSubsessionStatus:()=>status,getCurrentSubsession:()=>current,
    getUnassignedUserList:()=>[{userId:7,userKey:id(2),displayName:'Nombre repetido'}],
    // Como el SDK real (`rooms.push`): las salas nuevas se suman a las existentes y no se borran.
    createSubsessions:vi.fn(async(names:string[])=>{const added=names.map((name,index)=>({subsessionId:String(rooms.length+index),subsessionName:name,userList:[]}));rooms=[...rooms,...added];return added;}),
    assignUserToSubsession:vi.fn(async()=>''),moveUserToSubsession:vi.fn(async()=>''),moveBackToMainSession:vi.fn(async()=>''),
    // Como el SDK real: cerrar resuelve en «cerrando» (3); «cerrada» (4) llega después por el cliente anfitrión.
    openSubsessions:vi.fn(async()=>{status=2;return '';}),closeAllSubsessions:vi.fn(async()=>{status=3;return '';}),
    joinSubsession:vi.fn(async(subsessionId:string)=>{current={subsessionId,userStatus:'in room'};return '';}),
    leaveSubsession:vi.fn(async()=>{current={subsessionId:'',userStatus:'main session'};return '';}),
  };
  const client={getSubsessionClient:()=>api,getCurrentUserInfo:()=>({isHost:host,isManager:manager}),getAllUser:()=>[{userId:8,userKey:id(3),displayName:'Nombre repetido'}]};
  const controller=academicRooms(client as never);
  return {controller,api,client,finishClosing:()=>{status=4;}};
}
describe('salas académicas y audiovisuales',()=>{
  it('actualiza la galería al apagar la cámara y retira el video durante un cambio de sala',async()=>{
    const root=document.createElement('div'), status=document.createElement('div');
    root.id='meeting';status.id='status';document.body.append(status,root);
    vi.stubGlobal('navigator',{mediaDevices:{getDisplayMedia:vi.fn()}});
    const post=vi.spyOn(window,'postMessage').mockImplementation(()=>{});
    const listeners=new Map<string,(detail?:unknown)=>void>();
    const player=document.createElement('video-player');
    const stream={attachVideo:vi.fn().mockResolvedValue(player),detachVideo:vi.fn().mockResolvedValue([]),isStartShareScreenWithVideoElement:()=>true};
    const self={userId:1,displayName:'Lucía',bVideoOn:false,subsessionId:'video-a'};
    const peer={userId:2,displayName:'Rosa',bVideoOn:true,subsessionId:'video-a'};
    const outsider={userId:3,displayName:'Otro grupo',bVideoOn:true,subsessionId:'video-b'};
    let current={subsessionId:'video-a',subsessionName:`soflia-room-${id(1)}`,userStatus:'in room'};
    const client={
      init:vi.fn(),join:vi.fn(),leave:vi.fn(),on:(name:string,listener:(detail?:unknown)=>void)=>listeners.set(name,listener),
      getMediaStream:()=>stream,getAllUser:()=>[self,peer,outsider],getCurrentUserInfo:()=>self,
      getSubsessionClient:()=>({getCurrentSubsession:()=>current,getSubsessionList:()=>[]}),
      getRecordingClient:()=>({getCloudRecordingStatus:()=> 'Recording'}),
    };
    vi.mocked(ZoomVideo.createClient).mockReturnValue(client as never);
    try {
      start(new MessageEvent('message',{origin:location.origin,data:{presentation:'participant',detail:{provider:'zoom-video',sessionName:'Prueba',token:'local',userName:'Lucía',password:'prueba',recording_required:true}}}));
      await vi.waitFor(()=>expect(root.querySelector('[data-user-id="2"] video-player')).toBe(player));
      expect(root.querySelector('[data-user-id="1"] .video-tile-initial')).toHaveTextContent('L');
      expect(root.textContent).not.toContain('Otro grupo');
      expect(stream.attachVideo).toHaveBeenCalledTimes(1);
      peer.bVideoOn=false;listeners.get('peer-video-state-change')?.();
      await vi.waitFor(()=>expect(root.querySelector('[data-user-id="2"] .video-tile-initial')).toHaveTextContent('R'));
      expect(stream.detachVideo).toHaveBeenCalledWith(2);
      listeners.get('connection-change')?.({state:'Reconnecting',reason:'move to breakout room'});
      expect(root.querySelector<HTMLElement>('.video-grid')?.style.visibility).toBe('hidden');
      current={subsessionId:'video-b',subsessionName:`soflia-room-${id(2)}`,userStatus:'in room'};
      listeners.get('connection-change')?.({state:'Connected'});
      await vi.waitFor(()=>expect(root.querySelector('[data-user-id="3"] video-player')).toBe(player));
      expect(root.querySelector('[data-user-id="2"]')).toBeNull();
      expect(post).toHaveBeenCalledWith(expect.objectContaining({type:'visual',detail:expect.objectContaining({roomId:id(2)})}),location.origin);
    } finally {
      listeners.get('connection-change')?.({state:'Closed'});
      await vi.waitFor(()=>expect(client.leave).toHaveBeenCalled());
      root.remove();status.remove();post.mockRestore();vi.unstubAllGlobals();
    }
  });
  it('confirma solo la subsesión activa y descarta invitaciones y salas externas',()=>{
    const subsessionName=`soflia-room-${id(1)}`;
    expect(roomVideoContext({subsessionName,userStatus:'in room'})).toBe(id(1));
    expect(roomVideoContext({subsessionName,userStatus:'invited'})).toBeNull();
    expect(roomVideoContext({subsessionName,userStatus:'joining'})).toBeUndefined();
    expect(roomVideoContext({subsessionName:'Sala externa',userStatus:'in room'})).toBeUndefined();
  });
  it('pagina a las personas en su sala, incluidas quienes tienen la cámara apagada',()=>{
    const people=[
      {userId:1,bVideoOn:false},
      {userId:2,subsessionId:'a',bVideoOn:false},
      {userId:3,subsessionId:'b',userGuid:'confirmado',bVideoOn:true},
      {userId:4,userGuid:'confirmado',bVideoOn:true},
      {userId:5,userGuid:'asignado',bVideoOn:true},
    ];
    expect(peopleInVideoRoom(people,'a',1,new Set(['confirmado'])).map(person=>person.userId)).toEqual([1,2,4]);
    expect(roomVideoPage(Array.from({length:20},(_,index)=>index),8)).toEqual({people:[18,19],page:2,pages:3});
    expect(roomVideoPage(people,2).people).toEqual(people);
  });
  it('asigna por identidad firmada, informa ausentes y conserva idempotencia',async()=>{
    const {controller,api}=fixture();
    controller.setPlan([{id:id(1),user_ids:[id(2),id(9)]}]);
    expect(await controller.sync()).toEqual({status:'waiting',missing:1});
    expect(api.openSubsessions).toHaveBeenCalledWith(expect.arrayContaining([expect.objectContaining({subsessionId:'0',userList:expect.arrayContaining([expect.objectContaining({userId:7})])})]),expect.objectContaining({isAutoJoinSubsession:false}));
    expect(api.assignUserToSubsession).not.toHaveBeenCalled();
    expect(api.assignUserToSubsession).not.toHaveBeenCalledWith(8,'0');
    await controller.sync();expect(api.createSubsessions).toHaveBeenCalledOnce();expect(api.openSubsessions).toHaveBeenCalledOnce();
    await controller.visit(id(1));expect(api.joinSubsession).toHaveBeenCalledWith('0');
    // Ya dentro de la sala, repetir la visita no vuelve a pedir la entrada.
    await controller.visit(id(1));expect(api.joinSubsession).toHaveBeenCalledOnce();
    await controller.visit(null);expect(api.leaveSubsession).toHaveBeenCalledOnce();
    // Desde el grupo principal, volver no llama al SDK (lo rechazaría).
    await controller.visit(null);expect(api.leaveSubsession).toHaveBeenCalledOnce();
  });
  it('clasifica por qué el audio y video no siguió a la sala',async()=>{
    const host=fixture();host.controller.setPlan([{id:id(1),user_ids:[id(2)]}]);
    await expect(host.controller.visit(id(1))).rejects.toMatchObject({code:'not-open'});
    const participant=fixture(false);
    // Sin anfitrión en la llamada nadie puede abrir las salas.
    await expect(participant.controller.visit(id(1))).rejects.toMatchObject({code:'no-host',detail:'El instructor no está conectado a la llamada.'});
    participant.client.getAllUser=()=>[{userId:8,userKey:id(3),displayName:'Instructora',isHost:true} as never];
    await expect(participant.controller.visit(id(1))).rejects.toMatchObject({code:'not-open'});
    participant.api.isSubsessionEnabled=()=>false;
    await expect(participant.controller.visit(id(1))).rejects.toMatchObject({code:'disabled'});
    // Salas abiertas sin la sala de la persona: está por llegar.
    await host.controller.sync();
    await expect(host.controller.visit(id(5))).rejects.toMatchObject({code:'pending'});
  });
  it('abre y visita la sala como administrador de sesión sin ser anfitrión',async()=>{
    const {controller,api}=fixture(false,true);
    controller.setPlan([{id:id(1),user_ids:[id(2)]}]);
    await expect(controller.visit(id(1))).rejects.toMatchObject({code:'not-open'});
    expect(await controller.sync()).toEqual({status:'ready',missing:0});
    expect(api.openSubsessions).toHaveBeenCalledOnce();
    await controller.visit(id(1));
    expect(api.joinSubsession).toHaveBeenCalledWith('0');
  });
  it('conserva el código 7500 cuando Zoom rechaza la creación',async()=>{
    const {controller,api}=fixture();
    controller.setPlan([{id:id(1),user_ids:[]}]);
    api.createSubsessions.mockRejectedValueOnce({type:'INVALID_OPERATION',errorCode:7500});
    await expect(controller.sync()).rejects.toMatchObject({code:'disabled',detail:expect.stringContaining('(7500)')});
  });
  it('distingue permisos insuficientes de subsesiones no disponibles',async()=>{
    const guest=fixture(false);guest.controller.setPlan([{id:id(1),user_ids:[id(2)]}]);
    expect(await guest.controller.sync()).toEqual({status:'unavailable',missing:1,detail:ROOMS_NOT_HOST});
    const host=fixture();host.controller.setPlan([{id:id(1),user_ids:[id(2)]}]);host.api.isSubsessionEnabled=()=>false;
    expect(await host.controller.sync()).toEqual({status:'unavailable',missing:1,detail:ROOMS_DISABLED});
    expect(host.api.createSubsessions).not.toHaveBeenCalled();
  });
  it('una visita no prepara salas: falla de inmediato si no están abiertas',async()=>{
    const {controller,api}=fixture();
    controller.setPlan([{id:id(1),user_ids:[id(2)]}]);
    await expect(controller.visit(id(1))).rejects.toThrow('Las salas de audio y video aún no están abiertas.');
    expect(api.createSubsessions).not.toHaveBeenCalled();
    expect(api.joinSubsession).not.toHaveBeenCalled();
  });
  it('deniega administración al participante e identidades duplicadas en el plan',async()=>{
    const {controller,api}=fixture(false);
    controller.setPlan([{id:id(1),user_ids:[id(2)]}]);
    expect(await controller.sync()).toMatchObject({status:'unavailable'});
    expect(api.createSubsessions).not.toHaveBeenCalled();
    expect(()=>controller.setPlan([{id:id(1),user_ids:[id(2)]},{id:id(3),user_ids:[id(2)]}])).toThrow();
  });
  it('no informa asignación exitosa cuando el SDK devuelve error resuelto',async()=>{
    const {controller,api}=fixture();
    api.openSubsessions.mockResolvedValue({type:'INVALID_OPERATION'} as never);
    controller.setPlan([{id:id(1),user_ids:[id(2)]}]);
    await expect(controller.sync()).rejects.toThrow('Abrir salas: INVALID_OPERATION');
    expect(api.assignUserToSubsession).not.toHaveBeenCalled();
  });
  it('un nuevo reparto ignora salas cerradas anteriores y no entra en un ciclo de cierre',async()=>{
    const {controller,api,finishClosing}=fixture();
    controller.setPlan([{id:id(1),user_ids:[id(2)]}]);await controller.sync();
    controller.setPlan([]);await controller.sync();
    expect(api.closeAllSubsessions).toHaveBeenCalledOnce();
    controller.setPlan([{id:id(3),user_ids:[id(2)]}]);
    // Mientras el SDK cierra, el motivo es visible y no se crean salas.
    expect(await controller.sync()).toEqual({status:'waiting',missing:0,detail:ROOMS_CLOSING});
    expect(api.createSubsessions).toHaveBeenCalledOnce();
    finishClosing();
    expect(await controller.sync()).toEqual({status:'ready',missing:0});
    // Solo se crea y abre la sala nueva; la anterior sigue listada por el SDK pero no cuenta.
    expect(api.createSubsessions).toHaveBeenLastCalledWith([`soflia-room-${id(3)}`],2);
    expect(api.getSubsessionList()).toHaveLength(2);
    expect(api.openSubsessions).toHaveBeenLastCalledWith([expect.objectContaining({subsessionName:`soflia-room-${id(3)}`})],expect.anything());
    // Con las salas abiertas, volver a sincronizar no cierra lo recién abierto.
    api.getSubsessionList()[1].userList.push({userId:7,userKey:id(2),isInSubsession:false});
    expect(await controller.sync()).toEqual({status:'ready',missing:0});
    expect(api.closeAllSubsessions).toHaveBeenCalledOnce();
    expect(api.createSubsessions).toHaveBeenCalledTimes(2);
  });
  it('informa un límite de salas alcanzado en lugar de fallar en el proveedor',async()=>{
    const {controller,api}=fixture();
    for(let index=0;index<50;index++)api.getSubsessionList().push({subsessionId:`viejo-${index}`,subsessionName:`soflia-room-${id(100+index)}`,userList:[]});
    controller.setPlan([{id:id(1),user_ids:[id(2)]}]);
    await expect(controller.sync()).rejects.toThrow('máximo de salas');
    expect(api.createSubsessions).not.toHaveBeenCalled();
  });
  it('cierra y vuelve a preparar solo las salas administradas por Soflia',async()=>{
    const {controller,api,finishClosing}=fixture();
    controller.setPlan([{id:id(1),user_ids:[id(2)]}]);await controller.sync();
    controller.setPlan([{id:id(3),user_ids:[id(2)]}]);
    expect(await controller.sync()).toEqual({status:'waiting',missing:0,detail:ROOMS_RESTARTING});
    expect(api.closeAllSubsessions).toHaveBeenCalledOnce();
    expect(await controller.sync()).toEqual({status:'waiting',missing:0,detail:ROOMS_CLOSING});
    expect(api.createSubsessions).toHaveBeenCalledOnce();
    finishClosing();
    await controller.sync();expect(api.createSubsessions).toHaveBeenCalledTimes(2);
    expect(api.closeAllSubsessions).toHaveBeenCalledOnce();
  });
  it('retira de una sala audiovisual a quien ya no figura en el plan académico autorizado',async()=>{
    const {controller,api}=fixture();
    controller.setPlan([{id:id(1),user_ids:[id(2)]}]);await controller.sync();
    api.getSubsessionList()[0].userList.push({userId:7,userKey:id(2),isInSubsession:true});
    controller.setPlan([{id:id(1),user_ids:[]}]);
    expect(await controller.sync()).toEqual({status:'unavailable',missing:1,reason:'assignment_revocation'});
    expect(api.moveBackToMainSession).toHaveBeenCalledWith(7);
    api.getSubsessionList()[0].userList[0].isInSubsession=false;
    api.moveBackToMainSession.mockClear();
    expect(await controller.sync()).toEqual({status:'unavailable',missing:1,reason:'assignment_revocation'});
    expect(api.moveBackToMainSession).not.toHaveBeenCalled();
  });
  it.each([true,false])('reasigna usuarios ya asignados sin tratarlos como no asignados; presencia en sala %s',async(inside)=>{
    const {controller,api}=fixture();
    const plan=[{id:id(1),user_ids:[id(2)]},{id:id(3),user_ids:[]}];
    controller.setPlan(plan);await controller.sync();
    const list=api.getSubsessionList();list[0].userList.push({userId:7,userKey:id(2),isInSubsession:inside});
    api.assignUserToSubsession.mockClear();
    api.assignUserToSubsession.mockImplementation(async()=>{throw new Error('Solo se asignan usuarios no asignados');});
    api.moveUserToSubsession.mockImplementation(async()=>{
      const user=list[0].userList.pop()!;list[1].userList.push(user);return '';
    });
    api.moveBackToMainSession.mockImplementation(async()=>{list[1].userList[0].isInSubsession=false;return '';});
    controller.setPlan([{id:id(1),user_ids:[]},{id:id(3),user_ids:[id(2)]}]);
    expect(await controller.sync()).toEqual({status:'ready',missing:0});
    expect(api.assignUserToSubsession).not.toHaveBeenCalled();
    expect(api.moveUserToSubsession).toHaveBeenCalledWith(7,'1');
    expect(api.moveBackToMainSession).toHaveBeenCalledTimes(inside?1:0);
    await controller.sync();expect(api.moveUserToSubsession).toHaveBeenCalledOnce();
  });
});
