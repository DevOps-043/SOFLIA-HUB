import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ConnectedStudio } from '../../components/learning-live/ConnectedStudio';
import { emptyStudioState } from '../../shared/live-studio-domain';
import type { StudioCommand, StudioSnapshot } from '../../shared/live-studio.contract';

const mocks = vi.hoisted(() => ({
  runtime: {} as Record<string, unknown>, operation: vi.fn(), command: vi.fn(), frameVisit: vi.fn(), clear: vi.fn().mockResolvedValue(undefined),
  roomError: { current: undefined as undefined | ((detail: string) => void) },
}));
vi.mock('../../services/live-studio-service', () => ({ studioOperation: mocks.operation }));
vi.mock('../../services/studio-capture', () => ({ studioCapture: { clear: mocks.clear } }));
vi.mock('../../components/learning-live/instructor/useStudioSession', () => ({ useStudioSession: () => mocks.runtime }));
vi.mock('../../components/learning-live/instructor/useStudioMedia', () => ({ useStudioMedia: () => ({ stop: vi.fn(), error: '', pending: false }) }));
vi.mock('../../components/learning-live/instructor/InstructorStudio', async () => {
  const { useStudioMediaRuntime } = await import('../../components/learning-live/instructor/StudioMediaContext');
  return { InstructorStudio: function TestInstructor() { const media = useStudioMediaRuntime(); return <><button onClick={media?.connectZoom}>Conectar QA</button><button onClick={() => void media?.visitRoom?.(ROOM)}>Visitar QA</button>{media?.zoomStage}</>; } };
});
vi.mock('../../components/learning-live/ParticipantStudio', async () => {
  const { useStudioMediaRuntime } = await import('../../components/learning-live/instructor/StudioMediaContext');
  return { ParticipantStudio: function TestParticipant() { const media = useStudioMediaRuntime(); return <><button onClick={() => void media?.visitRoom?.(ROOM)}>Entrar QA</button>{media?.zoomStage}</>; } };
});
vi.mock('../../components/learning-live/instructor/StudioZoomFrame', async () => {
  const { forwardRef, useImperativeHandle } = await import('react');
  return { StudioZoomFrame: forwardRef(function TestFrame({ onStatus, onRoomError }: { onStatus: (connected: boolean) => void; onRoomError?: (detail: string) => void }, ref) {
    mocks.roomError.current = onRoomError;
    useImperativeHandle(ref, () => ({ command: mocks.command, visitRoom: mocks.frameVisit, setProgramAudio: async () => true }));
    return <button onClick={() => onStatus(true)}>SDK conectado</button>;
  }) };
});

const ROOM = '51000000-0000-4000-8000-000000000020';
const INSTRUCTOR = '51000000-0000-4000-8000-000000000004', PARTICIPANT = '51000000-0000-4000-8000-000000000005';
const reference = { organization_slug: 'qa-escuela', session_id: '51000000-0000-4000-8000-000000000009' };
const join = { provider: 'zoom-video', sessionName: 'qa_aula', token: 'token_sintetico', userName: 'QA', password: 'qa123', recording_required: true };
const order: string[] = [];
let view: ReturnType<typeof render>;
const workspace = () => <ConnectedStudio reference={reference} onClose={vi.fn()} onBack={vi.fn()} />;

function setup(canManage: boolean) {
  const state = emptyStudioState();
  const seen = new Date().toISOString();
  state.members = [{ user_id: INSTRUCTOR, name: 'Instructora', instructor: true, room_id: null, seen_at: seen }, { user_id: PARTICIPANT, name: 'Fernando', instructor: false, room_id: null, seen_at: seen }];
  state.rooms = [{ id: ROOM, name: 'Sala 1', user_ids: [PARTICIPANT] }];
  const snapshot: StudioSnapshot = { session_id: reference.session_id, user_id: canManage ? INSTRUCTOR : PARTICIPANT, can_manage: canManage, title: 'Aula QA', server_time: seen, session_status: 'live', state, asset_urls: {} };
  // Learning confirma la presencia y el snapshot refleja la nueva sala, como `useStudioSession`.
  const send = vi.fn(async (command: StudioCommand) => {
    order.push(command.type);
    if (command.type !== 'presence') return true;
    const current = mocks.runtime.snapshot as StudioSnapshot;
    mocks.runtime = { ...mocks.runtime, snapshot: { ...current, state: { ...current.state, members: current.state.members.map(member => member.user_id === current.user_id ? { ...member, room_id: command.room_id } : member) } } };
    view.rerender(workspace());
    return true;
  });
  mocks.runtime = { snapshot, busy: false, error: '', refresh: vi.fn(), send, reconnect: vi.fn() };
  return send;
}
async function connect(canManage: boolean) {
  view = render(workspace());
  if (canManage) {
    fireEvent.click(await screen.findByText('Conectar QA'));
    fireEvent.click(await screen.findByRole('button', { name: 'Aceptar y conectar' }));
  }
  fireEvent.click(await screen.findByRole('button', { name: 'SDK conectado' }));
}
beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value: function (this: HTMLDialogElement) { this.setAttribute('open', ''); } });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', { configurable: true, value: function (this: HTMLDialogElement) { this.removeAttribute('open'); } });
  vi.clearAllMocks(); order.length = 0;
  mocks.operation.mockResolvedValue({ success: true, zoom: join });
  mocks.frameVisit.mockImplementation(async () => { order.push('audio-video'); mocks.roomError.current?.('Las salas de audio y video aún no están abiertas.'); return false; });
});
afterEach(cleanup);

it('el participante entra a su sala académica aunque el audio y video siga pendiente', async () => {
  const send = setup(false);
  await connect(false);
  fireEvent.click(screen.getByRole('button', { name: 'Entrar QA' }));
  expect(await screen.findByText(/Entraste a la sala: ya puedes usar su chat y actividad/)).toHaveTextContent('aún no está disponible: Las salas de audio y video aún no están abiertas.');
  // La presencia académica va primero y no se revierte por el audio y video.
  expect(order).toEqual(['presence', 'audio-video']);
  expect(send).toHaveBeenCalledOnce();
  expect(mocks.frameVisit).toHaveBeenCalledExactlyOnceWith(ROOM);
  expect(mocks.command).toHaveBeenCalledWith('mute', true);
  expect(screen.getByText(/con el micrófono silenciado/)).toBeInTheDocument();
  expect(screen.queryByText(/No se pudo entrar a la sala|No se confirmó el cambio/)).toBeNull();
  // Reintentar solo repite el cambio audiovisual; si la llamada lo confirma, el aviso desaparece.
  mocks.frameVisit.mockResolvedValue(true);
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar audio y video' }));
  await waitFor(() => expect(screen.queryByText(/Entraste a la sala/)).toBeNull());
  expect(send).toHaveBeenCalledOnce();
  expect(mocks.frameVisit).toHaveBeenLastCalledWith(ROOM);
});

it('la visita del instructor no espera al audio y video y no silencia su micrófono', async () => {
  setup(true);
  await connect(true);
  fireEvent.click(screen.getByRole('button', { name: 'Visitar QA' }));
  expect(await screen.findByText(/Entraste a la sala/)).not.toHaveTextContent('micrófono');
  expect(order).toEqual(['presence', 'audio-video']);
  expect(mocks.command).not.toHaveBeenCalledWith('mute', true);
});

it('si Learning no confirma la sala, no mueve el audio y video', async () => {
  const send = setup(false);
  send.mockResolvedValue(false);
  await connect(false);
  fireEvent.click(screen.getByRole('button', { name: 'Entrar QA' }));
  await waitFor(() => expect(send).toHaveBeenCalledOnce());
  expect(mocks.frameVisit).not.toHaveBeenCalled();
  expect(screen.queryByText(/Entraste a la sala/)).toBeNull();
});

it('sin aviso cuando la llamada confirma la sala', async () => {
  setup(false);
  mocks.frameVisit.mockResolvedValue(true);
  await connect(false);
  fireEvent.click(screen.getByRole('button', { name: 'Entrar QA' }));
  await waitFor(() => expect(mocks.frameVisit).toHaveBeenCalledOnce());
  expect(screen.queryByText(/Entraste a la sala/)).toBeNull();
  expect(mocks.command).not.toHaveBeenCalledWith('mute', true);
});
