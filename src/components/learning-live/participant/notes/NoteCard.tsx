import { useId } from 'react';
import type { LiveNote } from '../../../../shared/live-notes.contract';
import { LiveIcon } from '../../LiveIcon';
import { formatNoteDate, noteSourceLabel } from './note-format';

/** Tarjeta del cuaderno (como `NotebookNoteCard` de Academy): título, extracto, lección, etiquetas y fecha. */
export function NoteCard({ note, lessonTitle, onOpen }: { note: LiveNote; lessonTitle: string; onOpen: (id: string) => void }) {
  const id = useId();
  const source = noteSourceLabel(note);
  const tags = note.tags.filter(tag => tag !== source);
  const date = formatNoteDate(note.updated_at || note.created_at);
  return <li className="live-note-card-item">
    <button type="button" className="live-note-card" onClick={() => onOpen(note.id)} aria-labelledby={`${id}-title`} aria-describedby={`${id}-details`}>
      <span className="live-note-card-top">
        <strong className="live-note-card-title" id={`${id}-title`}>{note.title}</strong>
        {source && <span className={`live-note-source${source === 'SofLIA' ? ' is-soflia' : ''}`}><LiveIcon name={source === 'SofLIA' ? 'sparkles' : 'video'} />{source}</span>}
      </span>
      <span className="live-note-card-details" id={`${id}-details`}>
        {note.excerpt && <span className="live-note-card-excerpt">{note.excerpt}</span>}
        <span className="live-note-card-path"><LiveIcon name="book" /><span>{lessonTitle}</span></span>
        {tags.length > 0 && <span className="live-note-card-tags">
          {tags.slice(0, 3).map(tag => <span key={tag} className="live-note-tag">{tag}</span>)}
          {tags.length > 3 && <span className="live-note-tag-more">+{tags.length - 3}</span>}
        </span>}
        {date && <span className="live-note-card-date">Actualizada el {date}</span>}
      </span>
    </button>
  </li>;
}
