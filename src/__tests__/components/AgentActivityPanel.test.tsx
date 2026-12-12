import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ArtifactViewerProvider } from '../../components/artifacts/ArtifactViewerProvider';
import { ArtifactViewerPanel } from '../../components/artifacts/ArtifactViewerPanel';
import { artifactViewerService } from '../../services/artifact-viewer';
import { AgentActivityButton } from '../../components/agents/AgentActivityButton';
import { AgentActivityPanel } from '../../components/agents/AgentActivityPanel';
import { AgentActivityProvider } from '../../components/agents/AgentActivityProvider';
import { agentActivityService } from '../../services/agent-activity';
import type { AgentActivity } from '../../shared/agent-activity';
import { publishTeamActivity } from '../../services/agent-activity';
import type { TeamEvent } from '../../shared/agent-teams/runner';

const auth = vi.hoisted(() => ({ ownerId: 'sofia-activa' }));
vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: auth.ownerId } }) }));

afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); auth.ownerId = 'sofia-activa'; delete window.agentActivity; });

const team = (id: string, surface: AgentActivity['surface']): AgentActivity => ({
  id, sequence: 1, surface, kind: 'presentation', status: 'running', durationMs: 300,
  agents: [{ role: 'contenido', status: 'completed' }, { role: 'diseno', status: 'running' }],
});

function renderMonitor(navigation: { activeConversationId?: string; conversationTitles?: Record<string, string>; openConversation?: (id: string) => void } = {}) {
  let change!: (items: AgentActivity[]) => void; const remove = vi.fn();
  vi.spyOn(agentActivityService, 'subscribe').mockImplementation(listener => { change = listener; return remove; });
  vi.spyOn(agentActivityService, 'snapshot').mockResolvedValue([]);
  const view = render(<AgentActivityProvider {...navigation}><ArtifactViewerProvider><AgentActivityButton /><AgentActivityPanel /><ArtifactViewerPanel /></ArtifactViewerProvider></AgentActivityProvider>);
  return { view, remove, change: (items: AgentActivity[]) => act(() => change(items)) };
}

it('identifica el chat de origen, filtra el actual y vuelve a la presentación sin trasladar el equipo', async () => {
  const openConversation = vi.fn();
  const { change } = renderMonitor({ activeConversationId: 'emocional', conversationTitles: { presentacion: 'Calidad de software', emocional: 'Apoyo emocional' }, openConversation });
  await act(async () => {});
  change([{ ...team('a', 'chat'), origin: { conversationId: 'presentacion' } }, { ...team('b', 'chat'), origin: { conversationId: 'emocional' } }]);
  fireEvent.click(screen.getByRole('button', { name: 'Este chat' }));
  expect(screen.queryByRole('button', { name: 'Abrir chat: Calidad de software' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Abrir chat: Apoyo emocional' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Todos' }));
  fireEvent.click(screen.getByRole('button', { name: 'Abrir chat: Calidad de software' }));
  expect(openConversation).toHaveBeenCalledWith('presentacion');
});

it('Computer Use sin archivos no abre el panel ni deja tarjetas al abrirlo manualmente', async () => {
  const { change } = renderMonitor(); await act(async () => {});
  const computer: AgentActivity = { ...team('pantalla', 'computer'), kind: 'computer' };
  change([computer]);
  expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
  change([{ ...computer, sequence: 2, status: 'completed' }]);
  expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Ver archivos de SofLIA' }));
  expect(screen.getByText('Aún no hay archivos')).toBeInTheDocument();
  expect(screen.queryByText('Computer Use')).not.toBeInTheDocument();
  expect(screen.queryByText('Resultado disponible en el chat.')).not.toBeInTheDocument();
  change([computer, team('documento', 'chat')]);
  expect(screen.getByText('Presentación')).toBeInTheDocument();
  expect(screen.queryByText('Computer Use')).not.toBeInTheDocument();
});

it('conserva archivos reales de un trabajo Computer Use y abre al aparecer el entregable', async () => {
  const { change } = renderMonitor(); await act(async () => {});
  const computer: AgentActivity = { ...team('pantalla', 'computer'), kind: 'computer' };
  change([computer]);
  change([{ ...computer, sequence: 2, execution: {
    id: 'pantalla', status: 'running', title: 'Informe de pantalla', conversationId: 'chat', summary: '', error: null, tokens: 0,
    artifacts: [{ id: 'archivo', role: 'evidencia', name: 'informe.txt', format: 'txt', bytes: 20, hash: 'h', inputHash: 'i', verified: true }],
  } }]);
  expect(screen.getByRole('complementary', { name: 'Archivos de SofLIA' })).toBeInTheDocument();
  expect(screen.getByText('Informe de pantalla')).toBeInTheDocument();
  expect(screen.getByText('informe.txt')).toBeInTheDocument();
});

it('abre el panel flotante con un equipo nuevo, permite plegar y retira la suscripción', async () => {
  const { view, remove, change } = renderMonitor();
  await act(async () => {});
  expect(screen.queryByRole('complementary', { name: 'Archivos de SofLIA' })).not.toBeInTheDocument();

  change([team('uno', 'whatsapp')]);
  expect(screen.getByRole('complementary', { name: 'Archivos de SofLIA' })).toBeInTheDocument();
  expect(screen.getByText('WhatsApp')).toBeInTheDocument();
  expect(screen.getByText('En progreso')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Ocultar archivos de SofLIA' })).toHaveAttribute('aria-pressed', 'true');

  fireEvent.click(screen.getByRole('button', { expanded: true }));
  expect(screen.queryByText('Diseño')).not.toBeInTheDocument();

  view.unmount();
  expect(remove).toHaveBeenCalled();
});

it('ocultar no se revierte con actualizaciones del mismo equipo y el botón lo recupera', async () => {
  const { change } = renderMonitor();
  await act(async () => {});
  change([team('uno', 'orb')]);

  fireEvent.click(screen.getByRole('button', { name: 'Ocultar panel de archivos' }));
  expect(screen.queryByRole('complementary', { name: 'Archivos de SofLIA' })).not.toBeInTheDocument();

  change([{ ...team('uno', 'orb'), sequence: 2 }]);
  expect(screen.queryByRole('complementary', { name: 'Archivos de SofLIA' })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Ver archivos de SofLIA' }));
  expect(screen.getByText('Orbe')).toBeInTheDocument();
});

it('omite el acceso fuera del proveedor', () => {
  const { container } = render(<AgentActivityButton />);
  expect(container).toBeEmptyDOMElement();
});

it('muestra estado vacío compacto y permite cerrar con Escape', async () => {
  renderMonitor();
  await act(async () => {});
  fireEvent.click(screen.getByRole('button', { name: 'Ver archivos de SofLIA' }));
  expect(screen.getByText('Aún no hay archivos')).toBeInTheDocument();
  expect(screen.queryByText('Sin equipos activos')).not.toBeInTheDocument();
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('complementary', { name: 'Archivos de SofLIA' })).not.toBeInTheDocument();
});

it('actualiza solo el estado global sin roles, operaciones ni contadores de agentes', async () => {
  const { change } = renderMonitor(); await act(async () => {});
  change([team('dos', 'chat')]);
  expect(screen.getByText('En progreso')).toBeInTheDocument();
  expect(screen.queryByText('Diseño')).not.toBeInTheDocument();
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  change([{ ...team('dos', 'chat'), sequence: 3, status: 'completed' }]);
  expect(screen.getByText('Aportes preparados')).toBeInTheDocument();
  expect(screen.getByText(/su preparación no confirma que el entregable esté terminado/)).toBeInTheDocument();
});
it('abre un archivo local desde el panel y permite recuperarlo en el mismo chat', async () => {
  renderMonitor();
  await act(async () => {});
  const file = { reference: { kind: 'local' as const, id: 'seleccionado' }, name: 'ideas.md', bytes: 50, extension: 'md' };
  vi.spyOn(artifactViewerService, 'pick').mockResolvedValue(file);
  vi.spyOn(artifactViewerService, 'preview').mockResolvedValue({ ...file, content: { kind: 'markdown', text: 'Texto del archivo', truncated: false } });
  fireEvent.click(screen.getByRole('button', { name: 'Ver archivos de SofLIA' }));
  fireEvent.click(screen.getByRole('button', { name: 'Abrir archivo' }));
  expect(await screen.findByText('Texto del archivo')).toBeInTheDocument();
  expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Cerrar visor' }));
  fireEvent.click(screen.getByRole('button', { name: 'Ver archivos de SofLIA' }));
  fireEvent.click(screen.getByRole('button', { name: 'ideas.md' }));
  expect(await screen.findByText('Texto del archivo')).toBeInTheDocument();
});

it('busca coincidencias por nombre de archivo en el ámbito seleccionado', async () => {
  const { change } = renderMonitor({ activeConversationId: 'este-chat' });
  await act(async () => {});
  const entry = (id: string, conversationId: string, name: string): AgentActivity => ({
    ...team(id, 'chat'),
    execution: { id, status: 'completed', title: 'Trabajo ' + id, conversationId, summary: '', error: null, tokens: 0,
      artifacts: [{ id: 'archivo', role: 'documento', name, format: 'txt', bytes: 20, hash: 'h', inputHash: 'i', verified: true }] },
  });
  change([entry('A', 'este-chat', 'resumen.txt'), entry('B', 'otro-chat', 'detalle.txt')]);
  fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar archivos' }), { target: { value: 'DETALLE' } });
  expect(screen.getByText('detalle.txt')).toBeInTheDocument();
  expect(screen.queryByText('resumen.txt')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Este chat' }));
  expect(screen.getByText('Sin coincidencias')).toBeInTheDocument();
});

it('combina el tipo de archivo y la búsqueda sin tildes y permite limpiar los filtros', async () => {
  const { change } = renderMonitor();
  await act(async () => {});
  change([{ ...team('revision', 'chat'), execution: {
    id: 'revision', status: 'completed', title: 'Resultados', conversationId: 'chat', summary: '', error: null, tokens: 0,
    artifacts: [
      { id: 'xlsx', role: 'documento', name: 'Revisión.xlsx', format: 'xlsx', bytes: 200, hash: 'h', inputHash: 'i', verified: true },
      { id: 'md', role: 'documento', name: 'Revisión.md', format: 'md', bytes: 90, hash: 'h', inputHash: 'i', verified: true },
    ],
  } }]);
  fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar archivos' }), { target: { value: 'revision' } });
  fireEvent.change(screen.getByRole('combobox', { name: 'Tipo de archivo' }), { target: { value: 'data' } });
  expect(screen.getByRole('button', { name: 'Abrir Revisión.xlsx' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Abrir Revisión.md' })).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole('combobox', { name: 'Tipo de archivo' }), { target: { value: 'images' } });
  fireEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }));
  expect(screen.getByRole('button', { name: 'Abrir Revisión.md' })).toBeInTheDocument();
});

it('recuerda el ancho elegido y permite recuperarlo sin recargar el monitor', async () => {
  localStorage.removeItem('soflia:files-panel-width');
  const { change } = renderMonitor(); await act(async () => {}); change([team('ancho', 'chat')]);
  const separator = screen.getByRole('separator', { name: 'Cambiar ancho de archivos' });
  fireEvent.keyDown(separator, { key: 'End' });
  expect(separator.getAttribute('aria-valuenow')).toBe(separator.getAttribute('aria-valuemax'));
  expect(localStorage.getItem('soflia:files-panel-width')).toBe(separator.getAttribute('aria-valuenow'));
  localStorage.removeItem('soflia:files-panel-width');
});

it('muestra eventos reales del chat ante rechazo y retira el estado al cambiar identidad', async () => {
  window.agentActivity = { snapshot: vi.fn(async () => ({ success: true as const, data: [] })), publish: vi.fn(async () => ({ success: false as const, error: 'rechazado' })), onChanged: vi.fn(() => vi.fn()) };
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const element = <AgentActivityProvider><AgentActivityButton /><AgentActivityPanel /></AgentActivityProvider>;
  const view = render(element);
  await act(async () => {});
  const event: TeamEvent = { runId: 'equipo-real', sequence: 1, surface: 'chat', kind: 'analysis', status: 'started', workers: 2, completed: 0, durationMs: 0, agents: [{ role: 'analisis', status: 'running' }, { role: 'evidencia', status: 'running' }] };
  await act(async () => { publishTeamActivity(event, auth.ownerId); });
  expect(screen.getByText('En progreso')).toBeInTheDocument();
  expect(screen.getByRole('alert')).toHaveTextContent('monitor compartido no está disponible');
  auth.ownerId = 'sofia-nueva';
  view.rerender(<AgentActivityProvider><AgentActivityButton /><AgentActivityPanel /></AgentActivityProvider>);
  await act(async () => {});
  expect(screen.queryByRole('complementary', { name: 'Archivos de SofLIA' })).not.toBeInTheDocument();
  await act(async () => { publishTeamActivity({ ...event, sequence: 2, status: 'updated' }, 'sofia-activa'); });
  expect(screen.queryByText('En progreso')).not.toBeInTheDocument();
});
