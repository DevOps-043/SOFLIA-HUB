import { useState, type KeyboardEvent } from 'react';
import { useEditorState, type Editor } from '@tiptap/react';
import { browsableUrl } from '../../LearningShellContext';
import { NoteIcon, type NoteIconName } from './NoteIcon';

type ToolbarState = Record<string, boolean>;
type Tool = { id: string; label: string; icon: NoteIconName; run: (editor: Editor) => void; active?: (editor: Editor) => boolean; enabled?: (editor: Editor) => boolean };

/** Grupos de la barra, en el orden del cuaderno de Academy. */
const GROUPS: Tool[][] = [
  [
    { id: 'bold', label: 'Negrita', icon: 'bold', run: editor => editor.chain().focus().toggleBold().run(), active: editor => editor.isActive('bold') },
    { id: 'italic', label: 'Cursiva', icon: 'italic', run: editor => editor.chain().focus().toggleItalic().run(), active: editor => editor.isActive('italic') },
    { id: 'underline', label: 'Subrayado', icon: 'underline', run: editor => editor.chain().focus().toggleUnderline().run(), active: editor => editor.isActive('underline') },
    { id: 'strike', label: 'Tachado', icon: 'strike', run: editor => editor.chain().focus().toggleStrike().run(), active: editor => editor.isActive('strike') },
    { id: 'highlight', label: 'Resaltar', icon: 'highlight', run: editor => editor.chain().focus().toggleHighlight().run(), active: editor => editor.isActive('highlight') },
  ],
  [
    { id: 'h2', label: 'Título de sección', icon: 'h2', run: editor => editor.chain().focus().toggleHeading({ level: 2 }).run(), active: editor => editor.isActive('heading', { level: 2 }) },
    { id: 'h3', label: 'Subtítulo', icon: 'h3', run: editor => editor.chain().focus().toggleHeading({ level: 3 }).run(), active: editor => editor.isActive('heading', { level: 3 }) },
  ],
  [
    { id: 'bullets', label: 'Lista con viñetas', icon: 'bullets', run: editor => editor.chain().focus().toggleBulletList().run(), active: editor => editor.isActive('bulletList') },
    { id: 'numbers', label: 'Lista numerada', icon: 'numbers', run: editor => editor.chain().focus().toggleOrderedList().run(), active: editor => editor.isActive('orderedList') },
    { id: 'tasks', label: 'Lista de tareas', icon: 'tasks', run: editor => editor.chain().focus().toggleTaskList().run(), active: editor => editor.isActive('taskList') },
    { id: 'quote', label: 'Cita', icon: 'quote', run: editor => editor.chain().focus().toggleBlockquote().run(), active: editor => editor.isActive('blockquote') },
    { id: 'code', label: 'Código', icon: 'code', run: editor => editor.chain().focus().toggleCode().run(), active: editor => editor.isActive('code') },
  ],
  [
    { id: 'left', label: 'Alinear a la izquierda', icon: 'alignLeft', run: editor => editor.chain().focus().setTextAlign('left').run(), active: editor => editor.isActive({ textAlign: 'left' }) },
    { id: 'center', label: 'Centrar', icon: 'alignCenter', run: editor => editor.chain().focus().setTextAlign('center').run(), active: editor => editor.isActive({ textAlign: 'center' }) },
    { id: 'right', label: 'Alinear a la derecha', icon: 'alignRight', run: editor => editor.chain().focus().setTextAlign('right').run(), active: editor => editor.isActive({ textAlign: 'right' }) },
  ],
  [
    { id: 'undo', label: 'Deshacer', icon: 'undo', run: editor => editor.chain().focus().undo().run(), enabled: editor => editor.can().undo() },
    { id: 'redo', label: 'Rehacer', icon: 'redo', run: editor => editor.chain().focus().redo().run(), enabled: editor => editor.can().redo() },
  ],
];
const TOOLS = GROUPS.flat();

/** Enlaces solo web; «ejemplo.com» se completa con https. */
function linkTarget(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return null;
  return browsableUrl(/^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`);
}

/** Barra de formato con navegación por flechas (patrón `toolbar` de WAI-ARIA). */
export function NoteToolbar({ editor }: { editor: Editor | null }) {
  const [linkDraft, setLinkDraft] = useState<string | null>(null);
  const [linkError, setLinkError] = useState('');
  const state = useEditorState({
    editor,
    selector: ({ editor: current }): ToolbarState | null => {
      if (!current) return null;
      const result: ToolbarState = { link: current.isActive('link') };
      for (const tool of TOOLS) {
        if (tool.active) result[tool.id] = tool.active(current);
        if (tool.enabled) result[`${tool.id}:enabled`] = tool.enabled(current);
      }
      return result;
    },
  });
  if (!editor || !state) return null;
  const current = editor;

  function move(event: KeyboardEvent<HTMLDivElement>) {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
    const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('.live-note-tool:not(:disabled)')];
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (index < 0) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
    buttons[next]?.focus();
  }
  function openLink() { setLinkError(''); setLinkDraft((current.getAttributes('link').href as string | undefined) ?? ''); }
  function applyLink() {
    if (linkDraft === null) return;
    if (!linkDraft.trim()) { current.chain().focus().extendMarkRange('link').unsetLink().run(); setLinkDraft(null); return; }
    const href = linkTarget(linkDraft);
    if (!href) { setLinkError('Escribe una dirección web válida.'); return; }
    current.chain().focus().extendMarkRange('link').setLink({ href }).run();
    setLinkDraft(null);
  }

  return <div className="live-note-toolbar-wrap">
    <div className="live-note-toolbar" role="toolbar" aria-label="Formato de la nota" onKeyDown={move}>
      {GROUPS.map((group, index) => <div className="live-note-tool-group" key={index}>
        {group.map(tool => {
          const pressed = tool.active ? !!state[tool.id] : undefined;
          return <button key={tool.id} type="button" className="live-note-tool" aria-label={tool.label} title={tool.label} aria-pressed={pressed}
            disabled={tool.enabled ? !state[`${tool.id}:enabled`] : false} onMouseDown={event => event.preventDefault()} onClick={() => tool.run(current)}><NoteIcon name={tool.icon} /></button>;
        })}
        {index === 2 && <button type="button" className="live-note-tool" aria-label="Enlace" title="Enlace" aria-pressed={!!state.link} aria-expanded={linkDraft !== null} onMouseDown={event => event.preventDefault()} onClick={openLink}><NoteIcon name="link" /></button>}
      </div>)}
    </div>
    {linkDraft !== null && <div className="live-note-link" role="group" aria-label="Editar enlace">
      <input autoFocus type="url" inputMode="url" aria-label="Dirección del enlace" placeholder="https://" value={linkDraft} onChange={event => { setLinkDraft(event.target.value); setLinkError(''); }}
        onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); applyLink(); } else if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setLinkDraft(null); current.commands.focus(); } }} />
      <button type="button" className="live-note-button is-primary" onClick={applyLink}>Aplicar</button>
      {state.link && <button type="button" className="live-note-button" onClick={() => { current.chain().focus().extendMarkRange('link').unsetLink().run(); setLinkDraft(null); }}>Quitar</button>}
      <button type="button" className="live-note-button" onClick={() => setLinkDraft(null)}>Cancelar</button>
      {linkError && <p role="alert">{linkError}</p>}
    </div>}
  </div>;
}
