import { useEffect, useRef } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import TextAlign from '@tiptap/extension-text-align';
import Highlight from '@tiptap/extension-highlight';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import { browsableUrl } from '../../LearningShellContext';
import { NoteToolbar } from './NoteToolbar';

/**
 * Editor enriquecido de la nota (TipTap, como el cuaderno de Academy). Emite HTML y acepta
 * cambios externos —p. ej. lo que inserta SofLIA— sin reiniciar el historial en cada tecla.
 */
export function NoteRichText({ value, onChange, placeholder = 'Escribe tu nota…', label = 'Contenido de la nota' }: {
  value: string; onChange: (html: string) => void; placeholder?: string; label?: string;
}) {
  const change = useRef(onChange);
  useEffect(() => { change.current = onChange; }, [onChange]);
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: { openOnClick: false, autolink: true, isAllowedUri: url => !!browsableUrl(url), HTMLAttributes: { rel: 'noopener noreferrer nofollow', target: '_blank' } },
      }),
      Placeholder.configure({ placeholder }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Highlight,
      TaskList,
      TaskItem.configure({ nested: true }),
    ],
    content: value,
    editorProps: { attributes: { class: 'live-note-prose', role: 'textbox', 'aria-multiline': 'true', 'aria-label': label } },
    onUpdate: ({ editor: instance }) => change.current(instance.getHTML()),
  });
  useEffect(() => {
    if (editor && !editor.isDestroyed && value !== editor.getHTML()) editor.commands.setContent(value, { emitUpdate: false });
  }, [value, editor]);
  return <div className="live-note-editor">
    <NoteToolbar editor={editor} />
    <EditorContent editor={editor} className="live-note-content" />
  </div>;
}
