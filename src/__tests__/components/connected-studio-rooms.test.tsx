import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ConnectedStudio } from '../../components/learning-live/ConnectedStudio';
import { emptyStudioState } from '../../shared/live-studio-domain';
import type { StudioCommand, StudioSnapshot } from '../../shared/live-studio.contract';

const mocks = vi.hoisted(() => ({
  runtime: {} as Record<string, unknown>, operation: vi.fn(), command: vi.fn(), frameVisit: vi.fn(), clear: vi.fn().mockResolvedValue(undefined),
  roomError: { current: undefined as undefined | ((detail: string, code: string) => void) },
}));
vi.mock('../../services/live-studio-service', () => ({ studioOperation: mocks.operation }));
vi.mock('../../services/studio-capture', () => ({ studioCapture: { clear: mocks.clear } }));
vi.mock('../../components/learning-live/instructor/useStudioSession', () => ({ useStudioSession: () => mocks.runtime }));
vi.mock('../../components/learning-live/instructor/useStudioMedia', () => ({ useStudioMedia: () => ({ stop: vi.fn(), error: '', pending: false }) }));
vi.mock('../../components/learning-live/instructor/InstructorStudio', async () => {
  const { useStudioMediaRuntime } = await import('../../components/learning-live/instructor/StudioMediaContext');
  const { RoomAudioBanner } = await import('../../components/learning-live/rooms/RoomAudioBanner');
  return { InstructorStudio: function TestInstructor() { const media = useStudioMediaRuntime(); return <><button onClick={media?.connectZoom}>Conectar QA</button><button onClick={() => void media?.visitRoom?.(ROOM)}>Visitar QA</button><RoomAudioBanner />{media?.zoomStage}</>; } };
});
vi.mock('../../components/learning-live/ParticipantStudio', async () => {
  const { useStudioMediaRuntime } = await import('../../components/learning-live/instructor/StudioMediaContext');
  const { RoomAudioBanner } = await import('../../components/learning-live/rooms/RoomAudioBanner');
  return { ParticipantStudio: function TestParticipant() { const media = useStudioMediaRuntime(); return <><button onClick={() => void media?.visitRoom?.(ROOM)}>Entrar QA</button><RoomAudioBanner variant="overlay" />{media?.roomMainFallback && <p>Escenario del grupo principal</p>}{media?.zoomStage}</>; } };
});
vi.mock('../../components/learning-live/instructor/StudioZoomFrame', async () => {
  const { forwardRef, useImperativeHandle } = await import('react');
  return { StudioZoomFrame: forwardRef(function TestFrame({ onStatus, onRoomError, onVisual }: { onStatus: (connected: boolean) => void; onRoomError?: (detail: string, code: string) => void; onVisual?: (visual: { cameras: boolean; remoteShare: boolean; roomId: string | null }) => void }, ref) {
    mocks.roomError.current = onRoomError;
    useImperativeHandle(ref, () => ({ command: mocks.command, visitRoom: mocks.frameVisit, setProgramAudio: async () => true }));
    // La llamada sigue en la sesión principal (`roomId: null`), como confirma el runtime al conectar.
    return <button onClick={() => { onStatus(true); onVisual?.({ cameras: false, remoteShare: false, roomId: null }); }}>SDK conectado</button>;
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
/** El runtime rechaza el cambio audiovisual con su motivo y código. */
function failAudio(detail: string, code: string) {
  mocks.frameVisit.mockImplementation(async () => { order.push('audio-video'); mocks.roomError.current?.(detail, code); return false; });
}
beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value: function (this: HTMLDialogElement) { this.setAttribute('open', ''); } });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', { configurable: true, value: function (this: HTMLDialogElement) { this.removeAttribute('open'); } });
  vi.clearAllMocks(); order.length = 0;
  mocks.operation.mockResolvedValue({ success: true, zoom: join });
  failAudio('Las salas de audio y video aún no están abiertas.', 'not-open');
});
afterEach(cleanup);

it('no recupera una sala si la asignación ya fue retirada', async () => {
  setup(false);
  const snapshot = mocks.runtime.snapshot as StudioSnapshot;
  snapshot.state.members[1].room_id = ROOM;
  snapshot.state.rooms[0].user_ids = [];
  await connect(false);
  expect(mocks.frameVisit).not.toHaveBeenCalled();
});

it('recupera el audio y video de la sala confirmada al conectar sin repetir presencia', async () => {
  const send = setup(false);
  const snapshot = mocks.runtime.snapshot as StudioSnapshot;
  snapshot.state.members[1].room_id = ROOM;
  mocks.frameVisit.mockResolvedValue(true);
  await connect(false);
  await waitFor(() => expect(mocks.frameVisit).toHaveBeenCalledWith(ROOM));
  view.rerender(workspace());
  expect(mocks.frameVisit).toHaveBeenCalledOnce();
  expect(send).not.toHaveBeenCalled();
});

it('el participante entra a su sala aunque el instructor no haya abierto el audio y video, sin silenciarlo', async () => {
  const send = setup(false);
  await connect(false);
  fireEvent.click(screen.getByRole('button', { name: 'Entrar QA' }));
  const notice = await screen.findByText(/Estás en la sala para chat y actividad/);
  expect(notice).toHaveTextContent('El instructor aún no abre las salas de audio y video');
  expect(notice).toHaveTextContent('si activas tu micrófono, te escucha toda la clase');
  // La presencia académica va primero y no se revierte por el audio y video.
  expect(order).toEqual(['presence', 'audio-video']);
  expect(send).toHaveBeenCalledOnce();
  expect(mocks.frameVisit).toHaveBeenCalledExactlyOnceWith(ROOM);
  // Sin sala inminente nadie queda silenciado: decide la persona.
  expect(mocks.command).not.toHaveBeenCalledWith('mute', true);
  // El escenario muestra la llamada del grupo principal en lugar de una galería vacía.
  expect(screen.getByText('Escenario del grupo principal')).toBeInTheDocument();
  expect(screen.queryByText(/No se pudo entrar a la sala|No se confirmó el cambio/)).toBeNull();
  // Reintentar solo repite el cambio audiovisual; si la llamada lo confirma, el aviso y el respaldo desaparecen.
  mocks.frameVisit.mockResolvedValue(true);
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar audio y video' }));
  await waitFor(() => expect(screen.queryByText(/Estás en la sala/)).toBeNull());
  expect(screen.queryByText('Escenario del grupo principal')).toBeNull();
  expect(send).toHaveBeenCalledOnce();
  expect(mocks.frameVisit).toHaveBeenLastCalledWith(ROOM);
});

it('silencia solo cuando la sala audiovisual está por conectarse', async () => {
  setup(false);
  failAudio('Tu sala audiovisual todavía no está preparada.', 'pending');
  await connect(false);
  fireEvent.click(screen.getByRole('button', { name: 'Entrar QA' }));
  expect(await screen.findByText(/te conectaremos en unos segundos/)).toHaveTextContent('puedes activarlo cuando quieras');
  expect(mocks.command).toHaveBeenCalledWith('mute', true);
});

it('explica una cuenta sin salas y permite cerrar el aviso sin perder el respaldo', async () => {
  setup(false);
  failAudio('Esta llamada no admite salas de audio y video.', 'disabled');
  await connect(false);
  fireEvent.click(screen.getByRole('button', { name: 'Entrar QA' }));
  expect(await screen.findByText(/Esta llamada no admite salas de audio y video/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Cerrar aviso de audio y video' }));
  expect(screen.queryByText(/Esta llamada no admite/)).toBeNull();
  expect(screen.getByText('Escenario del grupo principal')).toBeInTheDocument();
  expect(mocks.command).not.toHaveBeenCalledWith('mute', true);
});

it('la visita del instructor no espera al audio y video y no silencia su micrófono', async () => {
  setup(true);
  failAudio('Las salas de audio y video aún no están abiertas.', 'pending');
  await connect(true);
  fireEvent.click(screen.getByRole('button', { name: 'Visitar QA' }));
  expect(await screen.findByText(/Estás en la sala para chat y actividad/)).not.toHaveTextContent('micrófono');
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
  expect(screen.queryByText(/Estás en la sala/)).toBeNull();
});

it('sin aviso cuando la llamada confirma la sala', async () => {
  setup(false);
  mocks.frameVisit.mockResolvedValue(true);
  await connect(false);
  fireEvent.click(screen.getByRole('button', { name: 'Entrar QA' }));
  await waitFor(() => expect(mocks.frameVisit).toHaveBeenCalledOnce());
  expect(screen.queryByText(/Estás en la sala/)).toBeNull();
  expect(screen.queryByText('Escenario del grupo principal')).toBeNull();
  expect(mocks.command).not.toHaveBeenCalledWith('mute', true);
});
