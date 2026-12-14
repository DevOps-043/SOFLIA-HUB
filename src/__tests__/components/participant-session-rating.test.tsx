import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ParticipantToolbar } from '../../components/learning-live/participant/ParticipantToolbar';
import { EndedSessionRating } from '../../components/learning-live/participant/rating/SessionRating';
import { StudioRuntimeContext, type StudioRuntime } from '../../components/learning-live/instructor/StudioRuntimeContext';
import { StudioMediaContext, type StudioMediaRuntime } from '../../components/learning-live/instructor/StudioMediaContext';
import * as studioService from '../../services/live-studio-service';
import { rateSession, readMyRating } from '../../services/live-session-rating';
import { emptyStudioState } from '../../shared/live-studio-domain';
import type { StudioSnapshot } from '../../shared/live-studio.contract';

let counter = 0;
let sessionId: string;
let snapshot: StudioSnapshot;
const reference = () => ({ organization_slug: 'acme', session_id: sessionId });
const media = { zoomConnected: false, zoomPending: false, zoomMic: false, zoomCamera: false, muteZoom: vi.fn(), pending: false, mic: null, camera: null, devices: [], callControls: { camera: false, captions: false, captionsEnabled: false } } as unknown as StudioMediaRuntime;
const saved = { rating: 4, comment: 'Muy clara', updated_at: '2026-12-13T12:00:00Z' };
let operation: ReturnType<typeof vi.spyOn>;

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
});
beforeEach(() => {
  sessionId = `00000000-0000-4000-8000-${String(++counter).padStart(12, '0')}`;
  snapshot = { participation_version: 1, session_id: sessionId, user_id: 'student', can_manage: false, title: 'Mi clase', server_time: new Date().toISOString(), state: emptyStudioState(), asset_urls: {} } as StudioSnapshot;
  operation = vi.spyOn(studioService, 'studioOperation').mockResolvedValue({ success: true, rating: saved } as unknown as Awaited<ReturnType<typeof studioService.studioOperation>>);
});
afterEach(() => vi.restoreAllMocks());

function toolbar(onClose = vi.fn()) {
  const runtime = { snapshot, reference: reference(), send: vi.fn(), busy: false } as unknown as StudioRuntime;
  render(<StudioRuntimeContext.Provider value={runtime}><StudioMediaContext.Provider value={media}><ParticipantToolbar onClose={onClose} /></StudioMediaContext.Provider></StudioRuntimeContext.Provider>);
  return onClose;
}

describe('calificación de la clase', () => {
  it('califica desde la barra con estrellas y comentario opcional', async () => {
    toolbar();
    fireEvent.click(screen.getByRole('button', { name: 'Calificar clase' }));
    const dialog = screen.getByRole('dialog', { name: 'Calificar clase' });
    const submit = within(dialog).getByRole('button', { name: 'Enviar calificación' });
    expect(submit).toBeDisabled();
    fireEvent.click(within(dialog).getByRole('radio', { name: '4 estrellas' }));
    expect(within(dialog).getByText('Buena')).toBeInTheDocument();
    fireEvent.change(within(dialog).getByRole('textbox', { name: /Comentario/ }), { target: { value: '  Muy clara  ' } });
    fireEvent.click(submit);
    await within(dialog).findByText(/¡Gracias!/);
    expect(operation).toHaveBeenCalledWith(reference(), { type: 'rate', rating: 4, comment: 'Muy clara' });
    expect(screen.getByRole('button', { name: 'Calificar clase' })).toHaveAttribute('title', 'Calificaste la clase con 4 de 5');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cerrar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('muestra el error de Learning y conserva la selección', async () => {
    operation.mockResolvedValueOnce({ success: false, code: 'rate_limited', error: 'Espera un momento antes de continuar.' });
    toolbar();
    fireEvent.click(screen.getByRole('button', { name: 'Calificar clase' }));
    const dialog = screen.getByRole('dialog', { name: 'Calificar clase' });
    fireEvent.click(within(dialog).getByRole('radio', { name: '2 estrellas' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enviar calificación' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Espera un momento antes de continuar.');
    expect(within(dialog).getByRole('radio', { name: '2 estrellas' })).toBeChecked();
  });

  it('al salir invita una sola vez a calificar y se puede omitir con un clic', () => {
    const onClose = toolbar();
    fireEvent.click(screen.getByRole('button', { name: 'Salir del aula' }));
    const dialog = screen.getByRole('dialog', { name: '¿Cómo estuvo la clase?' });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cerrar y seguir en la clase' }));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Salir del aula' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(operation).not.toHaveBeenCalled();
  });

  it('envía la calificación y sale', async () => {
    const onClose = toolbar();
    fireEvent.click(screen.getByRole('button', { name: 'Salir del aula' }));
    const dialog = screen.getByRole('dialog', { name: '¿Cómo estuvo la clase?' });
    fireEvent.click(within(dialog).getByRole('radio', { name: '5 estrellas' }));
    operation.mockResolvedValueOnce({ success: true, rating: { ...saved, rating: 5 } } as never);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enviar y salir' }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(operation).toHaveBeenCalledWith(reference(), { type: 'rate', rating: 5 });
  });

  it('«Salir sin calificar» sale de inmediato', () => {
    const onClose = toolbar();
    fireEvent.click(screen.getByRole('button', { name: 'Salir del aula' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salir sin calificar' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('no interrumpe la salida si ya calificó la clase', () => {
    snapshot = { ...snapshot, my_rating: saved };
    const onClose = toolbar();
    expect(screen.getByRole('button', { name: 'Calificar clase' })).toHaveAttribute('title', 'Calificaste la clase con 4 de 5');
    fireEvent.click(screen.getByRole('button', { name: 'Salir del aula' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('invita a calificar una vez cuando la sesión termina', async () => {
    const view = render(<EndedSessionRating reference={reference()} snapshot={snapshot} />);
    const prompt = screen.getByRole('region', { name: '¿Cómo estuvo la clase?' });
    fireEvent.click(within(prompt).getByRole('radio', { name: '3 estrellas' }));
    operation.mockResolvedValueOnce({ success: true, rating: { ...saved, rating: 3 } } as never);
    fireEvent.click(within(prompt).getByRole('button', { name: 'Enviar calificación' }));
    expect(await screen.findByText('¡Gracias por calificar la clase!')).toBeInTheDocument();
    expect(operation).toHaveBeenCalledWith(reference(), { type: 'rate', rating: 3 });
    view.unmount();
    render(<EndedSessionRating reference={reference()} snapshot={snapshot} />);
    expect(screen.queryByRole('region', { name: '¿Cómo estuvo la clase?' })).not.toBeInTheDocument();
  });

  it('se puede posponer y no aparece si ya calificó', () => {
    render(<EndedSessionRating reference={reference()} snapshot={snapshot} />);
    fireEvent.click(screen.getByRole('button', { name: 'Ahora no' }));
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    sessionId = `${sessionId.slice(0, -1)}f`;
    render(<EndedSessionRating reference={reference()} snapshot={{ my_rating: saved }} />);
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
  });
});

describe('adaptador de calificación', () => {
  it('lee my_rating del snapshot y descarta valores inválidos', () => {
    expect(readMyRating({})).toBeNull();
    expect(readMyRating(undefined)).toBeNull();
    expect(readMyRating({ my_rating: saved })).toEqual(saved);
    expect(readMyRating({ my_rating: { ...saved, rating: 9 } })).toBeNull();
    expect(readMyRating({ my_rating: { ...saved, extra: true } as typeof saved })).toBeNull();
  });

  it('valida el rango antes de llamar a Learning y la confirmación recibida', async () => {
    expect(await rateSession(reference(), 0)).toEqual({ success: false, error: 'Elige de 1 a 5 estrellas.' });
    expect(operation).not.toHaveBeenCalled();
    expect(await rateSession(reference(), 4, 'x'.repeat(1200))).toEqual({ success: true, rating: saved });
    expect((operation.mock.calls[0][1] as { comment: string }).comment).toHaveLength(1000);
    operation.mockResolvedValueOnce({ success: true } as never);
    expect(await rateSession(reference(), 4)).toEqual({ success: false, error: 'Learning no confirmó tu calificación.' });
    operation.mockResolvedValueOnce({ success: false, code: 'access_denied', error: 'Learning no autorizó esta operación.' });
    expect(await rateSession(reference(), 4)).toEqual({ success: false, error: 'Learning no autorizó esta operación.' });
  });
});
