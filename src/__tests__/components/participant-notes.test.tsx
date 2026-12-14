import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ParticipantConversations } from '../../components/learning-live/participant/ParticipantConversations';
import { StudioRuntimeContext, type StudioRuntime } from '../../components/learning-live/instructor/StudioRuntimeContext';
import { LearningShellContext } from '../../components/learning-live/LearningShellContext';
import { learningLiveService } from '../../services/learning-live-service';
import { askParticipantTutor } from '../../services/participant-tutor';
import { emptyStudioState } from '../../shared/live-studio-domain';
import type { LiveNotesOperation } from '../../shared/live-notes.contract';
import type { LiveNotesResult } from '../../shared/live-notes';
import type { StudioSnapshot } from '../../shared/live-studio.contract';

vi.mock('../../services/participant-tutor', async () => ({ ...await vi.importActual('../../services/participant-tutor'), askParticipantTutor: vi.fn() }));

const reference = { organization_slug: 'acme', session_id: '00000000-0000-4000-8000-000000000031' };
const lessonA = '00000000-0000-4000-8000-000000000041';
const lessonB = '00000000-0000-4000-8000-000000000042';
const noteA = '00000000-0000-4000-8000-000000000051';
const noteB = '00000000-0000-4000-8000-000000000052';
const created = '00000000-0000-4000-8000-000000000053';
const base = { created_at: '2026-12-10T10:00:00Z', updated_at: '2026-12-12T10:00:00Z' };
const cards = [
  { id: noteA, lesson_id: lessonA, title: 'Disparadores de un flujo', excerpt: 'Un flujo empieza con un evento.', tags: ['SofLIA', 'Clase en vivo', 'flujos'], source: 'import', ...base },
  { id: noteB, lesson_id: lessonB, title: 'Mis pendientes', excerpt: 'Revisar la práctica.', tags: ['tareas'], source: 'manual', ...base },
];
const detailA = { ...cards[0], content_html: '<p>Un flujo empieza con un evento.</p><script>alert(1)</script>', enrichment: { status: 'ready' as const, summary: 'Los flujos inician con disparadores.', key_concepts: ['Disparador', 'Acción'], suggested_tags: ['automatización'], knowledge_type: 'concepto' } };
const notebookUrl = 'https://learning.test/acme/business-user/notebook';

let calls: LiveNotesOperation[];
let handler: (operation: LiveNotesOperation) => LiveNotesResult;
const defaultHandler = (operation: LiveNotesOperation): LiveNotesResult => {
  switch (operation.type) {
    case 'context': return { success: true, course: { id: '00000000-0000-4000-8000-000000000061', title: 'Automatización con IA' }, lessons: [{ id: lessonA, title: 'Fundamentos' }, { id: lessonB, title: 'Automatización' }], notebook_url: notebookUrl };
    case 'list': return { success: true, notes: cards.filter(note => (!operation.lesson_id || note.lesson_id === operation.lesson_id) && (!operation.tag || note.tags.includes(operation.tag)) && (!operation.query || note.title.toLowerCase().includes(operation.query.toLowerCase()))) };
    case 'get': return { success: true, note: { ...detailA, id: operation.note_id } };
    case 'update': return { success: true, note: { ...detailA, ...(operation.title ? { title: operation.title } : {}), ...(operation.tags ? { tags: operation.tags } : {}), updated_at: '2026-12-13T10:00:00Z' } };
    case 'create': return { success: true, note: { id: created, lesson_id: operation.lesson_id, title: operation.title, excerpt: '', tags: operation.tags ?? [], source: 'manual', ...base, content_html: operation.content_html ?? '', enrichment: null } };
    case 'delete': return { success: true, deleted: true };
    case 'assist': return { success: true, assistant: { text: '## Resumen\n- **Disparador**: inicia el flujo' } };
  }
};

let snapshot: StudioSnapshot;
const openBrowser = vi.fn(async () => undefined);
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
});
beforeEach(() => {
  vi.clearAllMocks();
  calls = []; handler = defaultHandler;
  vi.spyOn(learningLiveService, 'notes').mockImplementation(async (_reference, operation) => { calls.push(operation); return handler(operation); });
  vi.mocked(askParticipantTutor).mockResolvedValue('Un disparador inicia el flujo.');
  snapshot = { participation_version: 1, session_id: reference.session_id, user_id: 'student', can_manage: false, title: 'Mi clase', server_time: new Date().toISOString(), state: emptyStudioState(), asset_urls: {} } as StudioSnapshot;
});
afterEach(() => vi.restoreAllMocks());

function renderNotes() {
  const runtime = { snapshot, reference, send: vi.fn(), busy: false } as unknown as StudioRuntime;
  const view = render(<LearningShellContext.Provider value={{ openBrowser }}><StudioRuntimeContext.Provider value={runtime}><ParticipantConversations room={null} /></StudioRuntimeContext.Provider></LearningShellContext.Provider>);
  fireEvent.click(screen.getByRole('tab', { name: /Notas/ }));
  return view;
}
const ops = (type: LiveNotesOperation['type']) => calls.filter(item => item.type === type);
const last = (type: LiveNotesOperation['type']) => ops(type)[ops(type).length - 1];
const save = { timeout: 4000 };

describe('inicio del cuaderno en la clase', () => {
  it('muestra tarjetas con lección, etiquetas, origen y enlace al cuaderno de Academy', async () => {
    renderNotes();
    const list = await screen.findByRole('list', { name: 'Notas del curso' });
    expect(screen.getByRole('heading', { name: 'Mis notas' })).toBeInTheDocument();
    expect(screen.getByText('Automatización con IA')).toBeInTheDocument();
    const card = within(list).getByRole('button', { name: 'Disparadores de un flujo' });
    expect(card).toHaveAccessibleDescription(/Un flujo empieza con un evento\..*Fundamentos.*Clase en vivo.*flujos/);
    expect(within(card).getByText('SofLIA')).toBeInTheDocument();
    expect(within(list).getByRole('button', { name: 'Mis pendientes' })).toHaveAccessibleDescription(/Automatización/);
    expect(screen.getByRole('tab', { name: /Notas/ })).toHaveTextContent('2');
    fireEvent.click(screen.getByRole('button', { name: 'Abrir cuaderno en Academy' }));
    expect(openBrowser).toHaveBeenCalledWith(notebookUrl);
  });

  it('busca con espera, filtra por lección y etiqueta y limpia los filtros', async () => {
    renderNotes();
    await screen.findByRole('list', { name: 'Notas del curso' });
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'pendientes' } });
    expect(ops('list')).toHaveLength(1);
    await waitFor(() => expect(last('list')).toEqual({ type: 'list', query: 'pendientes' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Disparadores de un flujo' })).not.toBeInTheDocument());
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '' } });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Disparadores de un flujo' })).toBeInTheDocument());
    const chips = screen.getByRole('group', { name: 'Filtrar por etiqueta' });
    fireEvent.click(within(chips).getByRole('button', { name: 'tareas' }));
    expect(within(chips).getByRole('button', { name: 'tareas' })).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => expect(last('list')).toEqual({ type: 'list', tag: 'tareas' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Disparadores de un flujo' })).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('combobox', { name: 'Filtrar por lección' }));
    fireEvent.click(await screen.findByRole('option', { name: 'Fundamentos' }));
    await waitFor(() => expect(last('list')).toEqual({ type: 'list', lesson_id: lessonA, tag: 'tareas' }));
    expect(await screen.findByText('Sin resultados')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }));
    await waitFor(() => expect(last('list')).toEqual({ type: 'list' }));
    expect(await screen.findByRole('button', { name: 'Mis pendientes' })).toBeInTheDocument();
  });

  it('muestra el error de Learning y reintenta la carga', async () => {
    handler = operation => operation.type === 'context' ? { success: false, code: 'unavailable', error: 'Learning no pudo procesar tus notas. Reintenta.' } : defaultHandler(operation);
    renderNotes();
    expect(await screen.findByRole('alert')).toHaveTextContent('Learning no pudo procesar tus notas. Reintenta.');
    handler = defaultHandler;
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('list', { name: 'Notas del curso' })).toBeInTheDocument();
  });
});

describe('editor de notas', () => {
  async function openFirst() {
    renderNotes();
    fireEvent.click(await screen.findByRole('button', { name: 'Disparadores de un flujo' }));
    await waitFor(() => expect(ops('get')).toEqual([{ type: 'get', note_id: noteA }]));
    return screen.findByRole('textbox', { name: 'Contenido de la nota' });
  }

  it('carga el detalle saneado y autoguarda solo los campos editados', async () => {
    const content = await openFirst();
    expect(content.innerHTML).toContain('Un flujo empieza con un evento.');
    expect(document.querySelector('.live-note-prose script')).toBeNull();
    const title = screen.getByRole('textbox', { name: 'Título de la nota' });
    expect(title).toHaveValue('Disparadores de un flujo');
    fireEvent.change(title, { target: { value: 'Disparadores y acciones' } });
    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
    expect(ops('update')).toHaveLength(0);
    await waitFor(() => expect(ops('update')).toEqual([{ type: 'update', note_id: noteA, title: 'Disparadores y acciones' }]), save);
    expect(await screen.findByText('Guardado')).toBeInTheDocument();
  });

  it('agrega etiquetas escritas o sugeridas por el enriquecimiento', async () => {
    await openFirst();
    const field = screen.getByRole('textbox', { name: 'Etiquetas de la nota' });
    fireEvent.change(field, { target: { value: 'repaso' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(screen.getByRole('button', { name: 'Quitar etiqueta repaso' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Enriquecimiento IA/ }));
    expect(screen.getByText('Los flujos inician con disparadores.')).toBeInTheDocument();
    expect(screen.getByText('Disparador')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Agregar etiqueta automatización' }));
    await waitFor(() => expect(ops('update')).toEqual([{ type: 'update', note_id: noteA, tags: ['SofLIA', 'Clase en vivo', 'flujos', 'repaso', 'automatización'] }]), save);
  });

  it('pide confirmación antes de eliminar y vuelve al inicio', async () => {
    await openFirst();
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar nota' }));
    const confirm = screen.getByRole('alertdialog', { name: 'Confirmar eliminación' });
    fireEvent.click(within(confirm).getByRole('button', { name: 'Cancelar' }));
    expect(ops('delete')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar nota' }));
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Eliminar' }));
    await waitFor(() => expect(ops('delete')).toEqual([{ type: 'delete', note_id: noteA }]));
    expect(await screen.findByRole('heading', { name: 'Mis notas' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Disparadores de un flujo' })).not.toBeInTheDocument();
  });

  it('crea una nota nueva en la lección elegida al escribir el título', async () => {
    renderNotes();
    await screen.findByRole('list', { name: 'Notas del curso' });
    fireEvent.click(screen.getAllByRole('button', { name: 'Nueva nota' })[0]);
    expect(screen.getByText('Escribe un título para guardar')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('combobox', { name: 'Lección de la nota' }));
    fireEvent.click(await screen.findByRole('option', { name: 'Automatización' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Título de la nota' }), { target: { value: 'Idea nueva' } });
    await waitFor(() => expect(ops('create')).toEqual([{ type: 'create', lesson_id: lessonB, title: 'Idea nueva', kind: 'free_text', content_html: '' }]), save);
    fireEvent.change(screen.getByRole('textbox', { name: 'Título de la nota' }), { target: { value: 'Idea nueva y clara' } });
    await waitFor(() => expect(ops('update')).toEqual([{ type: 'update', note_id: created, title: 'Idea nueva y clara' }]), save);
    expect(ops('create')).toHaveLength(1);
  });
});

describe('SofLIA en la nota y ventana amplia', () => {
  it('pide un resumen y lo inserta en la nota, que se autoguarda', async () => {
    renderNotes();
    fireEvent.click(await screen.findByRole('button', { name: 'Disparadores de un flujo' }));
    await screen.findByRole('textbox', { name: 'Contenido de la nota' });
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Contenido de la nota' }).innerHTML).toContain('Un flujo'));
    fireEvent.click(screen.getByRole('button', { name: /^SofLIA/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Resumir' }));
    const result = await screen.findByRole('article', { name: 'Respuesta de SofLIA para la nota' });
    expect(ops('assist')).toEqual([{ type: 'assist', note_id: noteA, action: 'summarize' }]);
    expect(within(result).getByText('Disparador')).toBeInTheDocument();
    fireEvent.click(within(result).getByRole('button', { name: 'Insertar en la nota' }));
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Contenido de la nota' }).innerHTML).toContain('<strong>Disparador</strong>'));
    await waitFor(() => expect(ops('update')).toHaveLength(1), save);
    const html = (ops('update')[0] as { content_html?: string }).content_html ?? '';
    expect(html).toContain('<h2>Resumen</h2>');
    expect(html).toContain('<strong>Disparador</strong>: inicia el flujo');
    expect(html).toContain('Un flujo empieza con un evento.');
  });

  it('envía una pregunta libre a SofLIA y conserva la nota abierta al pasar a la ventana', async () => {
    renderNotes();
    fireEvent.click(await screen.findByRole('button', { name: 'Disparadores de un flujo' }));
    await screen.findByRole('textbox', { name: 'Contenido de la nota' });
    fireEvent.change(screen.getByRole('textbox', { name: 'Título de la nota' }), { target: { value: 'Borrador en el panel' } });
    fireEvent.click(screen.getByRole('button', { name: 'Abrir notas en ventana' }));
    const dialog = screen.getByRole('dialog', { name: 'Mis notas' });
    expect(within(dialog).getByRole('textbox', { name: 'Título de la nota' })).toHaveValue('Borrador en el panel');
    expect(screen.getByText('Tus notas están abiertas en una ventana.')).toBeInTheDocument();
    // En la ventana los paneles de IA y SofLIA quedan visibles a un lado.
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Pregunta a SofLIA sobre esta nota' }), { target: { value: '¿Qué es un disparador?' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enviar a SofLIA' }));
    await within(dialog).findByRole('article', { name: 'Respuesta de SofLIA para la nota' });
    expect(ops('update')[0]).toEqual({ type: 'update', note_id: noteA, title: 'Borrador en el panel' });
    expect(ops('assist')).toEqual([{ type: 'assist', note_id: noteA, action: 'explain', prompt: '¿Qué es un disparador?' }]);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cerrar ventana de notas' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Título de la nota' })).toHaveValue('Borrador en el panel');
  });

  it('guarda una respuesta del tutor con lección, título y etiquetas y ofrece abrir la nota', async () => {
    renderNotes();
    await screen.findByRole('list', { name: 'Notas del curso' });
    fireEvent.click(screen.getByRole('tab', { name: 'Soflia' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Tu pregunta a Soflia' }), { target: { value: '¿Qué es un disparador?' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar pregunta a Soflia' }));
    const answer = await screen.findByRole('article', { name: 'Respuesta de Soflia' });
    fireEvent.click(within(answer).getByRole('button', { name: 'Guardar en notas' }));
    expect(within(answer).getByRole('textbox', { name: 'Título' })).toHaveValue('¿Qué es un disparador?');
    const tags = within(answer).getByRole('textbox', { name: 'Etiquetas de la nota' });
    fireEvent.change(tags, { target: { value: 'repaso' } }); fireEvent.keyDown(tags, { key: 'Enter' });
    fireEvent.click(within(answer).getByRole('button', { name: 'Guardar nota' }));
    await waitFor(() => expect(ops('create')).toEqual([{ type: 'create', lesson_id: lessonA, title: '¿Qué es un disparador?', kind: 'tutor_answer', text: 'Un disparador inicia el flujo.', question: '¿Qué es un disparador?', tags: ['repaso'] }]));
    fireEvent.click(await within(answer).findByRole('button', { name: 'Abrir nota' }));
    expect(screen.getByRole('tab', { name: /Notas/ })).toHaveAttribute('aria-selected', 'true');
    await waitFor(() => expect(ops('get')).toEqual([{ type: 'get', note_id: created }]));
    await act(async () => undefined);
  });
});
