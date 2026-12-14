import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { StudioActivities } from '../../components/learning-live/instructor/StudioActivities';
import { InstructorStudio } from '../../components/learning-live/instructor/InstructorStudio';
import { StudioRuntimeContext, type StudioRuntime } from '../../components/learning-live/instructor/StudioRuntimeContext';
import type { StudioExamples } from '../../components/learning-live/instructor/studio-types';
import { emptyStudioState } from '../../shared/live-studio-domain';

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
});
beforeEach(() => window.localStorage.clear());
const storage = window.localStorage;
/** Simula un almacenamiento bloqueado (ventana privada o datos del sitio deshabilitados). */
function blockStorage() {
  const fail = () => { throw new Error('bloqueado'); };
  (window as unknown as { localStorage: unknown }).localStorage = { getItem: fail, setItem: fail, removeItem: fail, clear: fail, key: fail, length: 0 };
}
afterEach(() => { (window as unknown as { localStorage: Storage }).localStorage = storage; });

function runtime(): StudioRuntime {
  const state = emptyStudioState();
  state.engine_preparation = {
    minutes: 90, speaker_notes: [],
    blocks: [{ id: 'block', purpose: 'Aplicar', minutes: 90, explanation: 'Explicación', activity: 'Caso', criteria: [], practice_ids: [] }],
    documents: [
      { id: 'plan', kind: 'assessment', title: 'Plan instruccional del curso', applicable: true, reason: '', block_ids: [], source_refs: [], participant_sections: [], facilitator_sections: [{ heading: 'Guía', body: 'Reservado' }] },
      { id: 'agenda', kind: 'assessment', title: 'Agenda general', applicable: true, reason: '', block_ids: [], source_refs: [], participant_sections: [{ heading: 'Agenda', body: 'Público' }], facilitator_sections: [] },
      { id: 'rubrica', kind: 'assessment', title: 'Rúbrica', applicable: true, reason: '', block_ids: [], source_refs: [], participant_sections: [{ heading: 'Criterios', body: 'Público' }], facilitator_sections: [] },
    ],
  };
  state.quizzes = [{ id: 'quiz', question: '¿Qué aprendiste?', options: ['A', 'B'], correct: 0 }];
  return {
    snapshot: { session_id: 'sesion', user_id: 'usuario', title: 'Clase', can_manage: true, server_time: '2026-11-17T18:00:00Z', state, asset_urls: {},
      published_documents: [{ id: 'rubrica', kind: 'assessment', title: 'Rúbrica', sections: [{ heading: 'Criterios', body: 'Público' }] }],
      preparation_delivery: { status: 'ready', source_revision: 1, preparation_revision: 6, prepared_at: '2026-12-11T20:00:00.000Z' } },
    busy: false, realtime: '', error: '', send: vi.fn().mockResolvedValue(true), upload: vi.fn(), refresh: vi.fn(),
  };
}
const renderToolbox = (value = runtime()) => render(<StudioRuntimeContext.Provider value={value}><StudioActivities participants={0} rooms={[]} onRoomsChange={vi.fn()} /></StudioRuntimeContext.Provider>);
const header = (name: RegExp) => screen.getByRole('button', { name });

describe('caja de herramientas del instructor', () => {
  it('guarda juntas una pregunta calificada y otra abierta sin publicar', async () => {
    const value = runtime();
    renderToolbox(value);
    fireEvent.click(header(/^Quizzes/));
    fireEvent.click(header(/^Crear quiz/));
    const fill = (label: string, text: string) => fireEvent.change(screen.getByLabelText(label), { target: { value: text } });
    fill('Título del quiz', 'Repaso');
    fill('Tu pregunta', 'Elige');
    fireEvent.click(header(/^Quitar opción 3/));
    fill('Opción 1', 'Uno');
    fill('Opción 2', 'Dos');
    fireEvent.click(screen.getByLabelText('Respuesta correcta 2'));
    fireEvent.click(header(/^Añadir pregunta/));
    fireEvent.click(header(/^Abierta/));
    fill('Tu pregunta', 'Explica');
    fireEvent.click(header(/^Guardar en Academy/));
    expect(await screen.findByText('Quiz guardado en Academy.')).toBeInTheDocument();
    expect(value.send).toHaveBeenCalledWith({ type: 'quiz', quiz: {
      id: expect.any(String), title: 'Repaso', questions: [
        { id: expect.any(String), kind: 'choice', question: 'Elige', options: ['Uno', 'Dos'], correct: 1 },
        { id: expect.any(String), kind: 'open', question: 'Explica' },
      ],
    } });
  });
  it('organiza secciones plegables con valores iniciales y sin el resumen de preparación', () => {
    renderToolbox();
    for (const name of [/^Conducción/, /^Documentos/, /^Actividades/]) expect(header(name)).toHaveAttribute('aria-expanded', 'true');
    for (const name of [/^Reloj/, /^Quizzes/, /^Material/]) expect(header(name)).toHaveAttribute('aria-expanded', 'false');
    expect(header(/^Quizzes/)).toHaveTextContent('1');
    expect(header(/^Reloj/)).toHaveTextContent('Sin iniciar');
    expect(header(/^Documentos/)).toHaveTextContent('1 compartido');
    expect(screen.getByRole('button', { name: 'Publicar', hidden: true })).not.toBeVisible();
    expect(screen.queryByText(/Preparación automática disponible/)).not.toBeInTheDocument();
    expect(screen.queryByText(/bloques · 90 min/)).not.toBeInTheDocument();
  });
  it('recuerda cada sección y conserva su contenido montado al plegarla', () => {
    const view = renderToolbox();
    fireEvent.click(header(/^Reloj/));
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Duración en minutos' }), { target: { value: '12' } });
    fireEvent.click(header(/^Reloj/));
    expect(screen.queryByRole('spinbutton', { name: 'Duración en minutos' })).not.toBeInTheDocument();
    fireEvent.click(header(/^Reloj/));
    expect(screen.getByRole('spinbutton', { name: 'Duración en minutos' })).toHaveValue(12);
    fireEvent.click(header(/^Quizzes/));
    fireEvent.click(header(/^Documentos/));
    expect(within(screen.getByRole('region', { name: 'Quizzes' })).getByRole('button', { name: 'Publicar' })).toBeVisible();
    view.unmount();
    renderToolbox();
    expect(header(/^Quizzes/)).toHaveAttribute('aria-expanded', 'true');
    expect(header(/^Documentos/)).toHaveAttribute('aria-expanded', 'false');
    expect(header(/^Reloj/)).toHaveAttribute('aria-expanded', 'true');
  });
  it('funciona sin almacenamiento local disponible', () => {
    blockStorage();
    renderToolbox();
    expect(header(/^Documentos/)).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(header(/^Material/));
    expect(header(/^Material/)).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: 'Archivo' })).toBeVisible();
  });
  it('muestra los documentos como filas con chip de estado y comparte desde el contenido desplegado', () => {
    const value = runtime();
    renderToolbox(value);
    const documents = screen.getByRole('region', { name: 'Documentos de la sesión' });
    expect(within(documents).getByText('Solo instructor')).toBeInTheDocument();
    expect(within(documents).getByText('Sin compartir')).toBeInTheDocument();
    expect(within(documents).getByText('Compartido')).toBeInTheDocument();
    expect(within(documents).getByText('Agenda general').closest('summary')).toHaveAttribute('title', 'Agenda general');
    expect(within(documents).queryByRole('button', { name: /Plan instruccional del curso$/ })).not.toBeInTheDocument();
    fireEvent.click(within(documents).getByRole('button', { name: 'Compartir con el grupo · Agenda general' }));
    expect(value.send).toHaveBeenCalledWith({ type: 'publish_document', document_id: 'agenda', published: true });
    fireEvent.click(within(documents).getByRole('button', { name: 'Retirar del grupo · Rúbrica' }));
    expect(value.send).toHaveBeenCalledWith({ type: 'publish_document', document_id: 'rubrica', published: false });
  });
});

const examples: StudioExamples = { participants: 4, resources: [], messages: [], scenes: [
  { id: 'opening', name: 'Apertura', kind: 'slide', title: 'Bienvenidos al taller', description: '' },
  { id: 'practice', name: 'Práctica', kind: 'slide', title: 'Vamos a practicar', description: '' },
] };
const openStudio = () => render(<InstructorStudio examples={examples} onBack={vi.fn()} onClose={vi.fn()} />);
const stage = () => screen.getByRole('region', { name: 'Escenario seleccionado' });

describe('dock de escenas plegable', () => {
  it('oculta las escenas sin desmontar el programa y permite volver a seleccionarlas', () => {
    const view = openStudio();
    const canvas = screen.getByLabelText('Monitor de salida del curso');
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar escena Práctica' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ocultar escenas' }));
    expect(screen.queryByRole('group', { name: 'Seleccionar escena' })).not.toBeInTheDocument();
    expect(screen.queryByRole('separator', { name: 'Cambiar altura de escenas y vista previa' })).not.toBeInTheDocument();
    expect(stage()).toHaveTextContent('Vamos a practicar');
    expect(screen.getByLabelText('Monitor de salida del curso')).toBe(canvas);
    expect(window.localStorage.getItem('soflia.live.scene-dock')).toBe('hidden');
    view.unmount();
    openStudio();
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar escenas' }));
    expect(screen.getByRole('button', { name: 'Mostrar escena Apertura' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar escena Práctica' }));
    expect(screen.getByRole('button', { name: 'Mostrar escena Práctica' })).toHaveAttribute('aria-pressed', 'true');
    expect(stage()).toHaveTextContent('Vamos a practicar');
    expect(window.localStorage.getItem('soflia.live.scene-dock')).toBe('visible');
  });
  it('muestra las escenas cuando no se puede leer la preferencia', () => {
    blockStorage();
    openStudio();
    expect(screen.getByRole('group', { name: 'Seleccionar escena' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Ocultar escenas' })).toBeInTheDocument();
  });
});
