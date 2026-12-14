import { useId, useState, type KeyboardEvent } from 'react';
import { LiveIcon } from '../../LiveIcon';
import { NOTE_MAX_TAGS, NOTE_TAG_LIMIT, normalizeTag } from './note-format';

/** Etiquetas de la nota con sugerencias del curso; Enter o coma agregan, Retroceso quita la última. */
export function NoteTags({ tags, onChange, suggestions = [], label = 'Etiquetas' }: {
  tags: string[]; onChange: (tags: string[]) => void; suggestions?: string[]; label?: string;
}) {
  const [draft, setDraft] = useState('');
  const [focused, setFocused] = useState(false);
  const listId = useId();
  const inputId = useId();
  const full = tags.length >= NOTE_MAX_TAGS;
  const lower = tags.map(tag => tag.toLowerCase());
  const query = draft.trim().toLowerCase();
  // Las sugerencias aparecen mientras se edita el campo (incluido el foco en ellas).
  const options = focused || query ? suggestions.filter(tag => !lower.includes(tag.toLowerCase()) && (!query || tag.toLowerCase().includes(query))).slice(0, 6) : [];

  function add(value: string) {
    const tag = normalizeTag(value);
    setDraft('');
    if (!tag || full || lower.includes(tag.toLowerCase())) return;
    onChange([...tags, tag]);
  }
  function keyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' || event.key === ',') { event.preventDefault(); add(draft); }
    else if (event.key === 'Backspace' && !draft && tags.length) onChange(tags.slice(0, -1));
  }
  return <div className="live-note-tags" onFocus={() => setFocused(true)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false); }}>
    <label className="studio-sr-only" htmlFor={inputId}>{label}</label>
    <div className="live-note-tag-field">
      <LiveIcon name="bookmark" className="live-note-tag-icon" />
      {tags.map(tag => <span key={tag} className="live-note-tag-chip">{tag}
        <button type="button" aria-label={`Quitar etiqueta ${tag}`} onClick={() => onChange(tags.filter(item => item !== tag))}><LiveIcon name="close" /></button>
      </span>)}
      {!full && <input id={inputId} value={draft} maxLength={NOTE_TAG_LIMIT} placeholder={tags.length ? 'Agregar…' : 'Agrega etiquetas'}
        aria-describedby={options.length ? listId : undefined} onChange={event => setDraft(event.target.value)} onKeyDown={keyDown} onBlur={() => { if (draft.trim()) add(draft); }} />}
    </div>
    {options.length > 0 && <div className="live-note-tag-suggestions" id={listId} role="group" aria-label="Etiquetas sugeridas">
      {options.map(tag => <button key={tag} type="button" onMouseDown={event => event.preventDefault()} onClick={() => add(tag)}><LiveIcon name="plus" />{tag}</button>)}
    </div>}
  </div>;
}
