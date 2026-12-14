import type ZoomVideo from '@zoom/videosdk';
import { studioRoomPlanSchema,type StudioRoomAudioCode,type StudioRoomPlan,type StudioRoomsStatus } from '../../src/shared/studio-call';

type Client=Pick<ReturnType<typeof ZoomVideo.createClient>,'getSubsessionClient'|'getCurrentUserInfo'|'getAllUser'>;
type RoomUser={userId:number;userKey?:string;isInSubsession?:boolean};
type Room={subsessionId:string;subsessionName:string;userList:RoomUser[]};

/** Estados de SubsessionStatus del SDK (enum de @zoom/videosdk). */
const IN_PROGRESS=2,CLOSING=3;
/** Motivos de espera visibles para el instructor; sin datos personales. */
export const ROOMS_CLOSING='Se están cerrando las salas anteriores.';
export const ROOMS_RESTARTING='Se reinician las salas para el nuevo reparto.';
/** Motivos de «no disponible»: el anfitrión necesita saber qué corregir. */
export const ROOMS_NOT_HOST='Zoom requiere el rol de anfitrión o administrador de la sesión para abrir salas. Comprueba tu rol en la llamada.';
export const ROOMS_DISABLED='Esta llamada de Zoom no tiene habilitadas las subsesiones. Si persiste, revisa la configuración de Video SDK. El audio y el video siguen en el grupo principal.';
/** Código del SDK cuando la cuenta no permite subsesiones. */
const SUBSESSION_ACCOUNT_DISABLE=7500;
/** Ninguna llamada del SDK puede bloquear la cola de acciones del iframe. */
export const ROOM_SDK_TIMEOUT_MS=12000;
/** Límite del SDK para salas creadas en una misma llamada (sin plan de salas grandes). */
export const MAX_ROOMS=50;

const roomName=(id:string)=>`soflia-room-${id}`;
/** `SubsessionUserStatus.InSubsession` del SDK, sin importar su enum en tiempo de ejecución. */
const inRoom=(state?:{userStatus?:unknown})=>state?.userStatus==='in room';

/** Error con un motivo corto y seguro para mostrar y diagnosticar (sin datos personales). */
export class RoomSyncError extends Error{
  constructor(public readonly detail:string,public readonly code:StudioRoomAudioCode='error'){super(detail);}
}

/** Tipo, motivo y código numérico del SDK: el código distingue, por ejemplo, una cuenta sin subsesiones. */
function failureReason(value:unknown):string|undefined{
  if(value instanceof Error)return value.message||'error';
  if(value&&typeof value==='object'&&'type' in value){
    const {type,reason,errorCode}=value as {type?:unknown;reason?:unknown;errorCode?:unknown};
    const text=[type,reason].filter(part=>typeof part==='string'&&part).join(': ')||'error';
    return typeof errorCode==='number'?`${text} (${errorCode})`:text;
  }
  return undefined;
}
const failureCode=(value:unknown):StudioRoomAudioCode=>value&&typeof value==='object'&&(value as {errorCode?:unknown}).errorCode===SUBSESSION_ACCOUNT_DISABLE?'disabled':'error';

/** Ejecuta una operación del SDK con timeout y convierte cualquier rechazo en RoomSyncError. */
async function sdk<T>(label:string,operation:()=>Promise<T>|T,timeoutMs=ROOM_SDK_TIMEOUT_MS):Promise<T>{
  let timer:ReturnType<typeof setTimeout>|undefined;
  const timeout=new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new RoomSyncError(`${label}: sin respuesta de la llamada`)),timeoutMs);});
  try{
    const value=await Promise.race([Promise.resolve().then(operation),timeout]);
    const reason=failureReason(value);
    if(reason)throw new RoomSyncError(`${label}: ${reason}`,failureCode(value));
    return value;
  }catch(error){
    if(error instanceof RoomSyncError)throw error;
    throw new RoomSyncError(`${label}: ${failureReason(error)??'error'}`,failureCode(error));
  }finally{clearTimeout(timer);}
}

/** El SDK no actualiza `getSubsessionList()` en el mismo tick que `createSubsessions`. */
function normalize(rooms:ReadonlyArray<{subsessionId:string;subsessionName:string;userList?:ReadonlyArray<RoomUser>}>):Room[]{
  return rooms.map(room=>({subsessionId:room.subsessionId,subsessionName:room.subsessionName,userList:[...(room.userList??[])]}));
}

/** Correlación por user_key firmado; nunca por displayName ni un ID del renderer. */
export function academicRooms(client:Client){
  let plan:StudioRoomPlan=[];
  /** Última lista conocida: la respuesta de `createSubsessions` o la lista vigente del SDK. */
  let known:Room[]=[];
  const current=()=>{
    const listed=normalize(client.getSubsessionClient().getSubsessionList());
    if(listed.length)known=listed;
    return listed.length?listed:known;
  };
  const canManageRooms=(user?:{isHost?:boolean;isManager?:boolean})=>!!(user?.isHost||user?.isManager);

  async function sync():Promise<StudioRoomsStatus>{
    const api=client.getSubsessionClient();
    const assigned=plan.flatMap(room=>room.user_ids).length;
    // El rol efectivo y la disponibilidad de subsesiones son comprobaciones independientes.
    if(!canManageRooms(client.getCurrentUserInfo()))return {status:'unavailable',missing:assigned,detail:ROOMS_NOT_HOST};
    if(!api.isSubsessionEnabled())return {status:'unavailable',missing:assigned,detail:ROOMS_DISABLED};
    let listed=current();
    if(listed.some(room=>!room.subsessionName.startsWith('soflia-room-')))throw new RoomSyncError('La llamada contiene salas administradas fuera del aula.');
    const names=plan.map(room=>roomName(room.id));
    // El SDK acumula salas (`rooms.push`) y no permite borrarlas: las de repartos anteriores
    // se conservan cerradas. Solo cuentan las del plan vigente; las demás se ignoran.
    const planned=()=>listed.filter(room=>names.includes(room.subsessionName));
    const absent=()=>names.filter(name=>!listed.some(room=>room.subsessionName===name));
    const status=api.getSubsessionStatus();
    // El paso de «cerrando» a «cerrada» lo ejecuta el cliente anfitrión; el bridge vuelve a sincronizar.
    if(status===CLOSING)return {status:'waiting',missing:0,detail:ROOMS_CLOSING};
    if(status===IN_PROGRESS&&(!plan.length||absent().length)){
      // No se pueden añadir salas abiertas: se cierran y `subsession-state-change` vuelve a sincronizar.
      await sdk('Cerrar salas',()=>api.closeAllSubsessions());
      return {status:'waiting',missing:0,detail:ROOMS_RESTARTING};
    }
    if(!plan.length)return {status:'ready',missing:0};
    if(status!==IN_PROGRESS&&absent().length){
      const missingNames=absent();
      if(listed.length+missingNames.length>MAX_ROOMS)throw new RoomSyncError('La llamada alcanzó el máximo de salas. Sal y vuelve a conectar la sesión para reiniciarlas.');
      const created=await sdk('Crear salas',()=>api.createSubsessions(missingNames,2));
      if(!Array.isArray(created)||created.length!==missingNames.length)throw new RoomSyncError('Crear salas: la llamada no devolvió todas las salas.');
      listed=known=[...listed,...normalize(created)];
    }
    const rooms=planned();
    if(rooms.length!==names.length)throw new RoomSyncError('Falta una sala audiovisual autorizada.');
    // Las listas de salas y no asignados usan IDs de la sesión principal.
    const roster:RoomUser[]=[...api.getUnassignedUserList(),...listed.flatMap(room=>room.userList)];
    if(!api.getCurrentSubsession()?.subsessionId)roster.push(...client.getAllUser());
    const targets=new Map(plan.flatMap(room=>room.user_ids.map(id=>[id,roomName(room.id)] as const)));
    const removed=rooms.flatMap(room=>room.userList).filter(user=>user.userKey&&!targets.has(user.userKey));
    if(status===IN_PROGRESS){
      for(const user of removed)if(user.isInSubsession)await sdk('Regresar a la sala principal',()=>api.moveBackToMainSession(user.userId));
    }
    let missing=0;
    // Antes de abrir, la asignación se construye desde cero: quien salió del plan no se incluye.
    const opening=rooms.map(room=>({subsessionId:room.subsessionId,subsessionName:room.subsessionName,userList:[] as RoomUser[]}));
    for(const [academicId,name] of targets){
      const users=roster.filter(user=>user.userKey===academicId);
      const unique=[...new Map(users.map(user=>[user.userId,user])).values()];
      if(!unique.length){missing++;continue;}
      const destination=rooms.find(room=>room.subsessionName===name)!;
      for(const user of unique){
        if(status!==IN_PROGRESS){
          opening.find(room=>room.subsessionId===destination.subsessionId)!.userList.push({userId:user.userId,userKey:user.userKey,isInSubsession:false});
          continue;
        }
        const old=listed.find(room=>room.userList.some(item=>item.userId===user.userId));
        if(old?.subsessionId===destination.subsessionId)continue;
        if(old){
          const wasInside=old.userList.some(item=>item.userId===user.userId&&item.isInSubsession);
          await sdk('Mover a la sala',()=>api.moveUserToSubsession(user.userId,destination.subsessionId));
          // Conserva la nueva asignación y devuelve al principal a quien estaba dentro.
          if(wasInside)await sdk('Regresar a la sala principal',()=>api.moveBackToMainSession(user.userId));
        }else await sdk('Asignar a la sala',()=>api.assignUserToSubsession(user.userId,destination.subsessionId));
      }
    }
    if(status!==IN_PROGRESS)await sdk('Abrir salas',()=>api.openSubsessions(opening as never,{isAutoJoinSubsession:false,isAutoMoveBackToMainSession:true,isBackToMainSessionEnabled:true,isSubsessionSelectionEnabled:false,waitSeconds:0}));
    if(status===IN_PROGRESS&&removed.length)return {status:'unavailable',missing:removed.length,reason:'assignment_revocation'};
    return {status:missing?'waiting':'ready',missing};
  }

  return {
    setPlan(input:unknown){plan=studioRoomPlanSchema.parse(input,{jitless:true});},
    sync,
    /**
     * Cambia solo el audio y video. Falla de inmediato si las salas no están abiertas:
     * la sala académica no espera al proveedor y la preparación llega por `sync-rooms`.
     */
    async visit(id:string|null){
      const api=client.getSubsessionClient();
      const active=api.getCurrentSubsession();
      if(!id){
        // Desde el grupo principal no hay subsesión que dejar; el SDK rechazaría `leaveSubsession`.
        if(!inRoom(active))return;
        await sdk('Volver al grupo',()=>api.leaveSubsession());return;
      }
      if(!api.isSubsessionEnabled())throw new RoomSyncError('Esta llamada no admite salas de audio y video.','disabled');
      if(api.getSubsessionStatus()!==IN_PROGRESS){
        // Zoom permite abrir salas al anfitrión y a los administradores de sesión.
        if(!canManageRooms(client.getCurrentUserInfo())&&!client.getAllUser().some(canManageRooms))throw new RoomSyncError('El instructor no está conectado a la llamada.','no-host');
        throw new RoomSyncError('Las salas de audio y video aún no están abiertas.','not-open');
      }
      const room=current().find(item=>item.subsessionName===roomName(id));
      if(!room)throw new RoomSyncError('Tu sala audiovisual todavía no está preparada.','pending');
      if(inRoom(active)&&active?.subsessionId===room.subsessionId)return;
      await sdk('Entrar a la sala',()=>api.joinSubsession(room.subsessionId));
    },
  };
}
