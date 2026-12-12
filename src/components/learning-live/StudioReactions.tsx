import { useState } from 'react';
import { useStudioRuntime } from './instructor/StudioRuntimeContext';
import { useStudioTime } from './useStudioTime';
import { useStudioMediaRuntime } from './instructor/StudioMediaContext';
import './studio-reactions.css';

/** `at` es la hora local de llegada por la llamada; `elapsed`, la derivada del servidor. */
function Reaction({emoji,author,elapsed,at,index}:{emoji:string;author:string;elapsed?:number;at?:number;index:number}) {
  const [delay]=useState(()=>-Math.min(4.999,Math.max(0,(at===undefined?elapsed??0:Date.now()-at)/1000)));
  return <span className="studio-reaction-float" style={{left:`${12+index%6*14}%`,animationDelay:`${delay}s`}}><b>{emoji}</b><small>{author}</small></span>;
}
export function StudioReactions({roomId}:{roomId?:string|null}) {
  const runtime=useStudioRuntime();
  const state=runtime?.snapshot.state,serverTime=runtime?.snapshot.server_time??'';
  const events=state?.reaction_events??[];
  const now=useStudioTime(serverTime,events.length?Math.max(...events.map(event=>Date.parse(event.created_at)+5000)):undefined);
  const room=roomId===undefined?state?.members.find(member=>member.user_id===runtime?.snapshot.user_id)?.room_id??null:roomId;
  const calls=useStudioMediaRuntime()?.calls;
  const restrictions=state?.moderation.restrictions??{};
  // Las reacciones de la llamada llegan al instante; Learning confirma después las mismas.
  const live=(calls?.reactions??[]).filter(reaction=>reaction.roomId===room&&state?.moderation.reactions!==false&&restrictions[reaction.userKey]!=='blocked')
    .map(reaction=>({id:reaction.id,emoji:reaction.emoji,author:reaction.author,at:reaction.at}));
  const academic=events.filter(event=>event.room_id===room&&!calls?.reactionShown(event.id)&&now-Date.parse(event.created_at)>=0&&now-Date.parse(event.created_at)<5000)
    .map(event=>({id:event.id,emoji:event.emoji,author:event.author,elapsed:now-Date.parse(event.created_at)}));
  const visible=[...academic,...live];
  return <div className="studio-reaction-overlay" role="group" aria-label="Reacciones de la transmisión" aria-live="off">{visible.slice(-24).map((event,index)=><Reaction key={event.id} emoji={event.emoji} author={event.author} elapsed={'elapsed' in event?event.elapsed:undefined} at={'at' in event?event.at:undefined} index={index}/>)}</div>;
}
