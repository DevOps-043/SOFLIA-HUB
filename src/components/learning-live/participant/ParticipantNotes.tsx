import { useEffect } from 'react';
import type { LiveNotesStore } from './useLiveNotes';
import type { NoteSession } from './notes/useNoteSession';
import { NotesHome } from './notes/NotesHome';
import { NoteEditor } from './notes/NoteEditor';
import './notes/notes.css';

/**
 * Cuaderno de la clase: inicio con tarjetas o editor de una nota. La vista y la nota abierta
 * viven en el aula, así que el panel lateral y la ventana amplia comparten el mismo estado.
 */
export function ParticipantNotes({ store, session, windowed = false, onPopout }: {
  store: LiveNotesStore; session: NoteSession; windowed?: boolean; onPopout?: () => void;
}) {
  useEffect(() => { store.ensureLoaded(); }, [store]);
  return <div className={`live-notes${windowed ? ' is-windowed' : ''}`}>
    {store.view.kind === 'editor'
      ? <NoteEditor store={store} session={session} windowed={windowed} onPopout={onPopout} />
      : <NotesHome store={store} windowed={windowed} onPopout={onPopout} />}
  </div>;
}
