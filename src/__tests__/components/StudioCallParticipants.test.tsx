import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { StudioCallParticipants } from '../../components/learning-live/instructor/StudioCallParticipants';
import { StudioMediaContext, type StudioMediaRuntime } from '../../components/learning-live/instructor/StudioMediaContext';

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
});
function open(calls: Partial<NonNullable<StudioMediaRuntime['calls']>>) {
  const media = { calls } as unknown as StudioMediaRuntime;
  return render(<StudioMediaContext.Provider value={media}><StudioCallParticipants onClose={vi.fn()} /></StudioMediaContext.Provider>);
}
const hand = { key: 'ana', userId: 7, name: 'Ana', raisedAt: Date.parse('2026-12-12T19:30:00Z') };

describe('participantes de la llamada del instructor', () => {
  it('da la palabra, baja manos y modera micrófonos del grupo', () => {
    const moderate = vi.fn(), lowerHand = vi.fn();
    open({ available: true, hands: [hand], moderate, lowerHand, roster: { allowUnmute: true, people: [
      { userId: 1, userKey: 'ins', name: 'Instructora', host: true, audio: true, muted: false, video: true },
      { userId: 7, userKey: 'ana', name: 'Ana', host: false, audio: true, muted: false, video: false },
      { userId: 8, userKey: 'luis', name: 'Luis', host: false, audio: true, muted: true, video: false },
    ] } });
    const hands = screen.getByRole('region', { name: /Manos levantadas · 1/ });
    fireEvent.click(within(hands).getByRole('button', { name: 'Dar la palabra' }));
    expect(moderate).toHaveBeenCalledWith({ action: 'ask-unmute', userId: 7 }); expect(lowerHand).toHaveBeenCalledWith(hand);
    fireEvent.click(screen.getByRole('button', { name: 'Silenciar a Ana' }));
    expect(moderate).toHaveBeenCalledWith({ action: 'mute', userId: 7 });
    fireEvent.click(screen.getByRole('button', { name: 'Pedir a Luis que active su micrófono' }));
    expect(moderate).toHaveBeenCalledWith({ action: 'ask-unmute', userId: 8 });
    fireEvent.click(screen.getByRole('button', { name: 'Silenciar a todos' }));
    expect(moderate).toHaveBeenCalledWith({ action: 'mute-all' });
    fireEvent.click(screen.getByRole('switch', { name: 'Permitir que los participantes activen su micrófono' }));
    expect(moderate).toHaveBeenCalledWith({ action: 'allow-unmute', enabled: false });
    expect(screen.queryByRole('button', { name: 'Silenciar a Instructora' })).not.toBeInTheDocument();
  });
  it('explica que los controles requieren la transmisión conectada', () => {
    open({ available: false, hands: [], roster: null });
    expect(screen.getByText(/disponibles mientras la transmisión está conectada/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Silenciar a todos' })).not.toBeInTheDocument();
  });
});
describe('avisos de mano sobre el escenario del instructor', () => {
  it('muestra quién levantó la mano y permite darle la palabra o bajarla', async () => {
    const { StudioHandAlerts } = await import('../../components/learning-live/instructor/StudioHandAlerts');
    const moderate = vi.fn(), lowerHand = vi.fn();
    const media = { calls: { hands: [hand], moderate, lowerHand } } as unknown as StudioMediaRuntime;
    render(<StudioMediaContext.Provider value={media}><StudioHandAlerts /></StudioMediaContext.Provider>);
    const alerts = screen.getByRole('group', { name: 'Manos levantadas' });
    expect(alerts).toHaveTextContent('Ana levantó la mano');
    fireEvent.click(within(alerts).getByRole('button', { name: 'Dar la palabra' }));
    expect(moderate).toHaveBeenCalledWith({ action: 'ask-unmute', userId: 7 }); expect(lowerHand).toHaveBeenCalledWith(hand);
    fireEvent.click(within(alerts).getByRole('button', { name: 'Bajar la mano de Ana' }));
    expect(lowerHand).toHaveBeenCalledTimes(2);
  });
});
