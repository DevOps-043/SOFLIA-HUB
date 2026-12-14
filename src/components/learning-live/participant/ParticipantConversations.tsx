import { useMemo, useState, type ReactNode } from 'react';
import { LiveIcon } from '../LiveIcon';
import { StudioChat } from '../instructor/StudioChat';
import { StudioDialog } from '../instructor/StudioDialog';
import { useStudioRuntime } from '../instructor/StudioRuntimeContext';
import { participantTutorContext } from '../../../services/participant-tutor';
import { captureLearningStage } from '../../../services/learning-live-service';
import type { StudioRoom } from '../instructor/studio-types';
import { useParticipantTutor } from './useParticipantTutor';
import { ParticipantTutorPanel } from './ParticipantTutorPanel';
import { ParticipantNotes } from './ParticipantNotes';
import { useLiveNotes } from './useLiveNotes';
import { useNoteSession } from './notes/useNoteSession';
import './participant-tutor.css';

/** Captura solo el escenario visible del aula, por acción del participante. */
async function captureStage() {
  const stage = document.querySelector<HTMLElement>('[data-tutor-stage]') ?? document.querySelector<HTMLElement>('.participant-stage');
  if (!stage || stage.closest('[hidden]')) return undefined;
  const rect = stage.getBoundingClientRect();
  if (rect.width < 16 || rect.height < 16) return undefined;
  const result = await captureLearningStage({ x: Math.max(0, rect.left), y: Math.max(0, rect.top), width: rect.width, height: rect.height });
  return result.success ? result.dataUrl : undefined;
}

export function ParticipantConversations({ room, practiceId, roomDetails, hidden, showChat = true }: {
  room: StudioRoom | null; practiceId?: string; roomDetails?: ReactNode; hidden?: boolean; showChat?: boolean;
}) {
  const { snapshot, reference } = useStudioRuntime()!;
  const [tab, setTab] = useState<'group' | 'soflia' | 'notes'>('group');
  const access = useMemo(() => reference ? { reference, userId: snapshot.user_id } : undefined, [reference, snapshot.user_id]);
  const tutor = useParticipantTutor(participantTutorContext(snapshot, practiceId), access, { practiceId, captureStage });
  // La nota abierta vive aquí: sobrevive al cambio de pestaña y al pasar a la ventana amplia.
  const notes = useLiveNotes(reference);
  const noteSession = useNoteSession(notes);
  const contextual = snapshot.state.messages.filter(item => item.room_id === (room?.id ?? null));
  const [readIds, setReadIds] = useState<string[]>([]);
  const unread = tab === 'group' ? 0 : contextual.filter(item => item.user_id !== snapshot.user_id && !readIds.includes(item.id)).length;
  function change(next: typeof tab) { setReadIds(contextual.map(item => item.id)); setTab(next); }
  function openNote(id: string) { notes.openNote(id); change('notes'); }
  return <><aside className={room ? 'participant-conversations studio-panel room-split-sidebar' : 'participant-conversations studio-panel'} aria-label="Conversaciones de la sesión" hidden={hidden}>
    {roomDetails}
    <div className="participant-tabs" role="tablist" aria-label="Conversaciones" hidden={!showChat}>
      <button role="tab" id="participant-group-tab" aria-controls="participant-group-panel" aria-selected={tab === 'group'} onClick={() => change('group')}><LiveIcon name="chat" />{room ? 'Chat de mi equipo' : 'Chat del grupo'}{unread > 0 && <b>{unread}</b>}</button>
      <button role="tab" id="participant-soflia-tab" aria-controls="participant-soflia-panel" aria-selected={tab === 'soflia'} onClick={() => change('soflia')}><LiveIcon name="sparkles" />Soflia</button>
      <button role="tab" id="participant-notes-tab" aria-controls="participant-notes-panel" aria-selected={tab === 'notes'} onClick={() => change('notes')}><LiveIcon name="note" />Notas{notes.total > 0 && <b>{notes.total}</b>}</button>
    </div>
    <div className="participant-group-panel" id="participant-group-panel" role="tabpanel" aria-labelledby="participant-group-tab" hidden={!showChat || tab !== 'group'}><StudioChat room={room} compact /></div>
    <ParticipantTutorPanel tutor={tutor} notes={notes} onOpenNote={openNote} practiceOpen={!!practiceId} hidden={!showChat || tab !== 'soflia'} />
    <div className="participant-notes-panel" id="participant-notes-panel" role="tabpanel" aria-labelledby="participant-notes-tab" hidden={!showChat || tab !== 'notes'}>
      {tab === 'notes' && (notes.windowed
        ? <div className="participant-popped-out"><span>Tus notas están abiertas en una ventana.</span><button type="button" onClick={() => notes.setWindowed(false)}>Volver al panel</button></div>
        : <ParticipantNotes store={notes} session={noteSession} onPopout={() => notes.setWindowed(true)} />)}
    </div>
  </aside>
  {notes.windowed && <StudioDialog title="Mis notas" icon="note" closeLabel="Cerrar ventana de notas" className="participant-notes-window" onClose={() => notes.setWindowed(false)}>
    <ParticipantNotes store={notes} session={noteSession} windowed />
  </StudioDialog>}</>;
}
