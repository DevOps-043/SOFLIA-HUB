// Generado desde Learning. Sincronizar con scripts/quality/sync-learning-studio.mjs.
import { quizQuestions, studioCommandSchema, studioStateSchema, type StudioCommand, type StudioState } from './live-studio.contract';

export class StudioDomainError extends Error {
  constructor(public code: 'forbidden' | 'invalid' | 'closed' | 'rate_limited', message: string) { super(message); }
}
export type StudioActor = { id: string; name: string; canManage: boolean; courseId: string; status: string };
export function emptyStudioState(): StudioState {
  return { version: 1, revision: 0, engine_revision: null, moderation: { locked: false, reactions: true, message_interval_seconds:0, restrictions: {} }, reaction_events:[],participation:{},messages: [], members: [], rooms: [], scenes: [], active_scene_id: null, materials: [], quizzes: [], active_quiz_id: null, answers: [], practices: [], submissions: [], clock: null };
}
function deny(message = 'No tienes permisos para esta operación'): never { throw new StudioDomainError('forbidden', message); }
function invalid(message: string): never { throw new StudioDomainError('invalid', message); }
function upsert<T extends { id: string }>(items: T[], item: T, max: number): T[] {
  if (!items.some((entry) => entry.id === item.id) && items.length >= max) invalid('Se alcanzó el límite de contenido de la sesión');
  return [...items.filter((entry) => entry.id !== item.id), item];
}
export function applyStudioCommand(previous: StudioState, input: StudioCommand, actor: StudioActor, commandId: string, now: string, newId: () => string): StudioState {
  const command = studioCommandSchema.parse(input);
  const state = structuredClone(studioStateSchema.parse(previous));
  if (state.moderation.restrictions[actor.id] === 'blocked') deny('Tu acceso a esta sesión está bloqueado');
  if (['ended', 'cancelled'].includes(actor.status) && command.type !== 'presence') throw new StudioDomainError('closed', 'La sesión está cerrada');
  const participantCommands = ['post', 'reaction', 'presence', 'answer_quiz', 'submit_practice'];
  if (!actor.canManage && !participantCommands.includes(command.type)) deny();
  const currentRoom = state.members.find((member) => member.user_id === actor.id)?.room_id ?? null;
  const roomAllowed = (room: string | null) => !room || state.rooms.some((entry) => entry.id === room && (actor.canManage || entry.user_ids.includes(actor.id)));
  const milliseconds=Date.parse(now);
  state.reaction_events=state.reaction_events.filter(event=>milliseconds-Date.parse(event.created_at)>=0&&milliseconds-Date.parse(event.created_at)<5000);
  state.participation=Object.fromEntries(Object.entries(state.participation).filter(([,entry])=>Math.max(Date.parse(entry.last_message_at||'')||0,Date.parse(entry.last_reaction_at||'')||0)>milliseconds-300000));
  const previousParticipation=state.participation[actor.id]??{};
  function waitSince(timestamp:string|undefined,seconds:number){const remaining=timestamp?Math.ceil((Date.parse(timestamp)+seconds*1000-milliseconds)/1000):0;if(remaining>0)throw new StudioDomainError('rate_limited',`Espera ${remaining} s antes de volver a enviar.`);}
  switch (command.type) {
    case 'chat_interval': state.moderation.message_interval_seconds=command.seconds;break;
    case 'reaction': {
      if(!state.moderation.reactions)deny('Las reacciones están deshabilitadas');
      if(!roomAllowed(command.room_id)||command.room_id!==currentRoom)deny('Entra a la sala antes de reaccionar');
      waitSince(previousParticipation.last_reaction_at,1);
      state.participation[actor.id]={...previousParticipation,last_reaction_at:now};
      state.reaction_events=[...state.reaction_events.slice(-99),{id:commandId,user_id:actor.id,author:actor.name,emoji:command.emoji,room_id:command.room_id,created_at:now}];break;
    }
    case 'post': {
      if (!actor.canManage && (state.moderation.locked || state.moderation.restrictions[actor.id] === 'chat')) deny('Tu chat está en modo lectura');
      if (!roomAllowed(command.room_id) || command.room_id !== currentRoom) deny('Entra a la sala antes de escribir');
      if(!actor.canManage)waitSince(previousParticipation.last_message_at,state.moderation.message_interval_seconds);
      state.participation[actor.id]={...previousParticipation,last_message_at:now};
      state.messages = [...state.messages.slice(-99), { id: commandId, user_id: actor.id, author: actor.name, instructor: actor.canManage, content: command.content, question: command.question, room_id: command.room_id, created_at: now }]; break;
    }
    case 'moderation':
      state.moderation.locked = command.locked; state.moderation.reactions = command.reactions;
      // Un Hub anterior omite `soflia`: conserva la decisión vigente del instructor.
      if (command.soflia !== undefined) state.moderation.soflia = command.soflia;
      break;
    case 'restrict': {
      if (command.user_id === actor.id || state.members.some((member) => member.user_id === command.user_id && member.instructor)) deny('No se puede moderar a un instructor desde el chat');
      if (command.restriction !== 'none' && !state.members.some((member) => member.user_id === command.user_id)) invalid('El participante no está en la sesión');
      if (command.restriction === 'none') delete state.moderation.restrictions[command.user_id];
      else state.moderation.restrictions[command.user_id] = command.restriction;
      if (command.restriction === 'blocked') state.members = state.members.filter((member) => member.user_id !== command.user_id);
      break;
    }
    case 'presence': {
      if (!roomAllowed(command.room_id)) deny('No tienes asignada esa sala');
      state.members = state.members.filter((member) => member.user_id !== actor.id && Date.parse(now) - Date.parse(member.seen_at) < 90000);
      if (!command.leave) {
        if (state.members.length >= 500) invalid('La sesión alcanzó el límite de participantes');
        state.members.push({ user_id: actor.id, name: actor.name, instructor: actor.canManage, room_id: command.room_id, seen_at: now });
      }
      break;
    }
    case 'open_rooms':
    case 'rooms': {
      if(command.type==='open_rooms'&&command.practice_id){
        const practice=state.practices.find(item=>item.id===command.practice_id);
        if(!practice)invalid('La actividad no pertenece a esta sesión');
        if(practice.collaboration?.mode==='individual')invalid('Esta actividad es individual');
      }
      if(state.rooms.length)invalid('Cierra las salas actuales antes de preparar otra distribución');
      const users = state.members.filter((member) => !member.instructor && state.moderation.restrictions[member.user_id]!=='blocked' && Date.parse(now) - Date.parse(member.seen_at) < 90000).map((member) => member.user_id).sort();
      if (!users.length) invalid('No hay participantes conectados para distribuir');
      const count = Math.min(users.length, command.mode === 'size' ? Math.ceil(users.length / command.value) : command.value, 50);
      state.rooms = Array.from({ length: count }, (_, index) => ({ id: newId(), name: `Sala ${index + 1}`, user_ids: users.filter((_, position) => position % count === index) }));
      state.room_activity=command.type==='open_rooms'?{practice_id:command.practice_id,mode:command.mode,value:command.value,opened_at:now}:null;
      state.members.forEach((member) => { member.room_id = null; }); break;
    }
    case 'rename_room': {
      const room=state.rooms.find(item=>item.id===command.room_id);
      if(!room)invalid('La sala no pertenece a esta sesión');
      if(state.rooms.some(item=>item.id!==room.id&&item.name.toLocaleLowerCase()===command.name.toLocaleLowerCase()))invalid('Ya existe una sala con ese nombre');
      room.name=command.name;break;
    }
    case 'assign_room': {
      const room=command.room_id?state.rooms.find(item=>item.id===command.room_id):null;
      if(command.room_id&&!room)invalid('La sala no pertenece a esta sesión');
      const member=state.members.find(item=>item.user_id===command.user_id);
      const assigned=state.rooms.some(item=>item.user_ids.includes(command.user_id));
      if(member?.instructor||state.moderation.restrictions[command.user_id]==='blocked'||(!assigned&&(!member||Date.parse(now)-Date.parse(member.seen_at)>=90000)))invalid('El participante no está disponible para asignar');
      state.rooms.forEach(item=>{item.user_ids=item.user_ids.filter(user=>user!==command.user_id);});
      if(room)room.user_ids.push(command.user_id);
      if(member&&member.room_id!==command.room_id)member.room_id=null;
      break;
    }
    case 'close_rooms': state.room_activity=null;state.rooms = []; state.members.forEach((member) => { member.room_id = null; }); break;
    case 'scene': {
      if (state.scenes.some((scene) => scene.id !== command.scene.id && scene.name.toLocaleLowerCase() === command.scene.name.toLocaleLowerCase())) invalid('Ya existe una escena con ese nombre');
      state.scenes = upsert(state.scenes, command.scene, 12); state.active_scene_id ??= command.scene.id; break;
    }
    case 'remove_scene': state.scenes = state.scenes.filter((scene) => scene.id !== command.scene_id); if (state.active_scene_id === command.scene_id) state.active_scene_id = state.scenes[0]?.id ?? null; break;
    case 'select_scene': if (command.scene_id && !state.scenes.some((scene) => scene.id === command.scene_id)) invalid('La escena no pertenece a esta sesión'); state.active_scene_id = command.scene_id; break;
    case 'material': state.materials = upsert(state.materials, command.material, 20); break;
    case 'remove_material': state.materials = state.materials.filter((material) => material.id !== command.material_id); break;
    case 'quiz':
      if (state.active_quiz_id === command.quiz.id || state.answers.some(item => item.quiz_id === command.quiz.id)) {
        invalid('No se puede reemplazar un quiz publicado o con respuestas');
      }
      state.quizzes = upsert(state.quizzes, command.quiz, 20); break;
    case 'publish_quiz': if (command.quiz_id && !state.quizzes.some((quiz) => quiz.id === command.quiz_id)) invalid('Quiz no encontrado'); state.active_quiz_id = command.quiz_id; break;
    case 'answer_quiz': {
      const quiz = state.quizzes.find((entry) => entry.id === command.quiz_id && entry.id === state.active_quiz_id);
      if (!quiz) invalid('El quiz o la respuesta no están disponibles');
      const question = 'questions' in quiz
        ? quiz.questions.find(item => item.id === command.question_id)
        : command.question_id ? undefined : { ...quiz, kind: 'choice' as const };
      if (!question || (question.kind === 'open'
        ? typeof command.answer !== 'string'
        : typeof command.answer !== 'number' || command.answer >= question.options.length)) {
        invalid('El quiz o la respuesta no están disponibles');
      }
      if (state.answers.some(answer => answer.user_id === actor.id && answer.quiz_id === quiz.id &&
        answer.question_id === command.question_id)) invalid('Ya respondiste esta pregunta');
      if (state.answers.length >= 10000) invalid('Se alcanzó el límite de respuestas');
      state.answers.push({ quiz_id: quiz.id, user_id: actor.id, answer: command.answer,
        ...(command.question_id ? { question_id: command.question_id } : {}) });
      break;
    }
    case 'practice':
      if(state.rooms.length&&state.room_activity?.practice_id===command.practice.id)invalid('Cierra las salas antes de modificar su actividad');
      state.practices = upsert(state.practices, command.practice, 20); break;
    case 'submit_practice': {
      if (!state.practices.some((entry) => entry.id === command.practice_id)) invalid('Práctica no encontrada');
      state.submissions = state.submissions.filter((entry) => entry.practice_id !== command.practice_id || entry.user_id !== actor.id);
      if (state.submissions.length >= 500) invalid('Se alcanzó el límite de entregas');
      state.submissions.push({ practice_id: command.practice_id, user_id: actor.id, content: command.content, created_at: now }); break;
    }
    case 'clock': state.clock = { ...command.clock, updated_at: now }; break;
    case 'publish_document': {
      const document = state.engine_preparation?.documents?.find(item => item.id === command.document_id);
      if (!document?.applicable || !document.participant_sections.length) invalid('El documento no está disponible para el participante.');
      const published = (state.published_document_ids || []).filter(id => id !== command.document_id);
      state.published_document_ids = command.published ? [...published, command.document_id] : published;
      break;
    }
    case 'import_engine': {
      if(state.rooms.length)invalid('Cierra las salas antes de importar otra preparación');
      if (state.answers.length || state.submissions.length) invalid('La sesión ya tiene trabajo de participantes. Conserva el paquete vigente.');
      const manifest = command.manifest;
      if (manifest.course_id !== actor.courseId) deny('El contenido pertenece a otro curso');
      for (const collection of [manifest.scenes, manifest.materials, manifest.quizzes, manifest.practices]) {
        if (new Set(collection.map((item) => item.id)).size !== collection.length) invalid('El manifiesto tiene identificadores duplicados');
      }
      delete state.engine_payload_hash;
      state.published_document_ids = [];
      state.engine_preparation = manifest.preparation;
      state.scenes = manifest.scenes; state.materials = manifest.materials; state.quizzes = manifest.quizzes; state.practices = manifest.practices;
      state.active_scene_id = manifest.scenes[0]?.id ?? null; state.active_quiz_id = null; state.answers = []; state.submissions = []; state.engine_revision = manifest.revision; break;
    }
  }
  state.revision++;
  return studioStateSchema.parse(state);
}

/** Nunca devuelve claves de quiz, entregas ajenas ni conversaciones de otras salas. */
export function projectStudioState(state: StudioState, actor: StudioActor, now: string, rooms = false) {
  const room = state.members.find((member) => member.user_id === actor.id)?.room_id ?? null;
  if (state.moderation.restrictions[actor.id] === 'blocked') deny('Tu acceso a esta sesión está bloqueado');
  const { engine_preparation, engine_payload_hash, published_document_ids, ...publicState } = state;
  void engine_payload_hash;
  void published_document_ids;
  return {
    ...publicState,
    ...(actor.canManage && engine_preparation ? { engine_preparation } : {}),
    reaction_events:(state.reaction_events??[]).filter(event=>event.room_id===room&&Date.parse(now)-Date.parse(event.created_at)>=0&&Date.parse(now)-Date.parse(event.created_at)<5000),
    participation:state.participation?.[actor.id]?{[actor.id]:state.participation[actor.id]}:{},
    messages: state.messages.filter((message) => actor.canManage || message.room_id === room),
    members: state.members.filter((member) => Date.parse(now) - Date.parse(member.seen_at) < 90000),
    moderation: { ...state.moderation, restrictions: actor.canManage ? state.moderation.restrictions : state.moderation.restrictions[actor.id] ? { [actor.id]: state.moderation.restrictions[actor.id] } : {} },
    rooms: state.rooms.map((entry) => ({ ...entry, user_ids: actor.canManage || rooms && entry.user_ids.includes(actor.id) ? entry.user_ids : entry.user_ids.filter((user) => user === actor.id) })),
    quizzes: state.quizzes.filter(quiz => actor.canManage || quiz.id === state.active_quiz_id).map(quiz => {
      if (actor.canManage) return quiz;
      if (!('questions' in quiz)) return { id: quiz.id, question: quiz.question, options: quiz.options };
      return { id: quiz.id, title: quiz.title, questions: quizQuestions(quiz).map(item =>
        item.kind === 'open' ? item : { id: item.id, kind: item.kind, question: item.question, options: item.options }) };
    }),
    answers: state.answers.filter((answer) => actor.canManage || answer.user_id === actor.id),
    submissions: state.submissions.filter((submission) => actor.canManage || submission.user_id === actor.id),
  };
}
