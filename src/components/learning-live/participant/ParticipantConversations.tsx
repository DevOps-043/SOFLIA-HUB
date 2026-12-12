import { useEffect, useRef, useState, type ReactNode } from 'react';
import { LiveIcon } from '../LiveIcon';
import { StudioChat } from '../instructor/StudioChat';
import { useStudioRuntime } from '../instructor/StudioRuntimeContext';
import { participantTutorContext } from '../../../services/participant-tutor';
import type { StudioRoom } from '../instructor/studio-types';
import { useParticipantTutor } from './useParticipantTutor';
import avatarBadge from '../../../assets/soflia-avatar/badge-idle.png';
import { MarkdownRenderer } from '../../chat/MarkdownRenderer';
import type { LiveIconName } from '../LiveIcon';

const SUGGESTIONS: { label: string; prompt: string; icon: LiveIconName }[] = [
  { label: 'Dame una pista', prompt: 'Dame una pista para la actividad abierta.', icon: 'sparkles' },
  { label: 'Un ejemplo', prompt: 'Explícame el tema con un ejemplo sencillo.', icon: 'book' },
];
/** Mismo lenguaje visual que el chat de SofLIA: burbuja propia y respuesta con formato. */
function TutorMessageView({ role, text }: { role: 'user' | 'model'; text: string }) {
  if (role === 'user') return <article className="participant-tutor-message is-user" aria-label="Tu mensaje"><p>{text}</p></article>;
  return <article className="participant-tutor-message is-model" aria-label="Respuesta de Soflia"><img className="participant-tutor-avatar" src={avatarBadge} alt="" draggable={false} /><div className="participant-tutor-answer"><MarkdownRenderer text={text} /></div></article>;
}

export function ParticipantConversations({ room, practiceId, roomDetails, hidden, showChat = true }: {
  room: StudioRoom | null; practiceId?: string; roomDetails?: ReactNode; hidden?: boolean; showChat?: boolean;
}) {
  const {snapshot,reference} = useStudioRuntime()!;
  const [tab,setTab] = useState<'group'|'soflia'>('group');
  const tutor=useParticipantTutor(participantTutorContext(snapshot,practiceId), reference ? {reference,userId:snapshot.user_id} : undefined);
  const list=useRef<HTMLDivElement>(null);
  const contextual=snapshot.state.messages.filter(item=>item.room_id===(room?.id??null));
  const [readIds,setReadIds]=useState<string[]>([]);
  const unread=tab==='group'?0:contextual.filter(item=>item.user_id!==snapshot.user_id&&!readIds.includes(item.id)).length;
  function change(next: typeof tab) { setReadIds(contextual.map(item=>item.id));setTab(next); }
  useEffect(()=>{ if (list.current) list.current.scrollTop=list.current.scrollHeight; },[tutor.messages,tutor.answer]);
  return <aside className={room ? 'participant-conversations studio-panel room-split-sidebar' : 'participant-conversations studio-panel'} aria-label="Conversaciones de la sesión" hidden={hidden}>
    {roomDetails}
    <div className="participant-tabs" role="tablist" aria-label="Conversaciones" hidden={!showChat}><button role="tab" id="participant-group-tab" aria-controls="participant-group-panel" aria-selected={tab==='group'} onClick={()=>change('group')}><LiveIcon name="chat" />{room?'Chat de mi equipo':'Chat del grupo'}{unread>0&&<b>{unread}</b>}</button><button role="tab" id="participant-soflia-tab" aria-controls="participant-soflia-panel" aria-selected={tab==='soflia'} onClick={()=>change('soflia')}><LiveIcon name="sparkles" />Soflia</button></div>
    <div className="participant-group-panel" id="participant-group-panel" role="tabpanel" aria-labelledby="participant-group-tab" hidden={!showChat||tab!=='group'}><StudioChat room={room} compact /></div>
    <div className="participant-tutor" id="participant-soflia-panel" role="tabpanel" aria-labelledby="participant-soflia-tab" hidden={!showChat||tab!=='soflia'}>
      <header><img className="participant-tutor-avatar" src={avatarBadge} alt="" draggable={false} /><div><strong>SofLIA</strong><small>Tu tutora en esta clase</small></div><span className="participant-tutor-context" title="Solo se comparte el tema de la clase o la práctica abierta"><LiveIcon name="file" />{practiceId?'Práctica abierta':'Esta clase'}</span></header>
      <div className="participant-tutor-messages" ref={list} role="log" aria-label="Conversación individual con Soflia" aria-live="polite">
        {!tutor.messages.length&&!tutor.pending&&<div className="participant-tutor-empty">
          <img className="participant-tutor-avatar is-large" src={avatarBadge} alt="" draggable={false} />
          <h3>¿En qué te ayudo con la clase?</h3>
          <p>Pide una pista o un ejemplo. Tu conversación es privada y no se publica en el chat del grupo.</p>
          <div className="participant-tutor-suggestions">{SUGGESTIONS.map(item=><button key={item.label} type="button" onClick={()=>void tutor.send(item.prompt)}><LiveIcon name={item.icon} />{item.label}</button>)}</div>
        </div>}
        {tutor.messages.map((item,index)=><TutorMessageView key={index} role={item.role} text={item.text} />)}
        {tutor.pending&&<><TutorMessageView role="user" text={tutor.draft} />{tutor.answer ? <TutorMessageView role="model" text={tutor.answer} /> : <div className="participant-tutor-message is-model" role="status" aria-label="Soflia está escribiendo"><img className="participant-tutor-avatar" src={avatarBadge} alt="" draggable={false} /><span className="participant-tutor-typing" aria-hidden="true"><i /><i /><i /></span></div>}</>}
      </div>
      {tutor.error&&<p className="participant-inline-notice" role="alert">{tutor.error}</p>}
      {tutor.messages.length>0&&!tutor.pending&&<div className="participant-tutor-suggestions is-inline">{SUGGESTIONS.map(item=><button key={item.label} type="button" onClick={()=>void tutor.send(item.prompt)}><LiveIcon name={item.icon} />{item.label}</button>)}</div>}
      <form className="participant-tutor-composer" onSubmit={event=>{event.preventDefault();void tutor.send();}}><label className="studio-sr-only" htmlFor="participant-tutor-message">Tu pregunta a Soflia</label><textarea id="participant-tutor-message" disabled={tutor.pending} rows={1} maxLength={2000} placeholder="Pregúntale a SofLIA…" value={tutor.pending?'':tutor.draft} onChange={event=>tutor.setDraft(event.target.value)} onKeyDown={event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.nativeEvent.isComposing){event.preventDefault();event.currentTarget.form?.requestSubmit();}}}/><button type={tutor.pending?'button':'submit'} className="participant-tutor-send" aria-label={tutor.pending?'Detener respuesta de Soflia':'Enviar pregunta a Soflia'} disabled={!tutor.pending&&!tutor.draft.trim()} onClick={tutor.pending?tutor.cancel:undefined}><LiveIcon name={tutor.pending?'pause':'send'} /></button></form>
    </div>
  </aside>;
}
