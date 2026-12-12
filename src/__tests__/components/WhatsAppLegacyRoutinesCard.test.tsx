import { afterEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { WhatsAppLegacyRoutinesCard } from '../../components/whatsapp-setup/WhatsAppLegacyRoutinesCard';

const expiredRoutine = {
  id: 'rutina-ficticia',
  cronExpression: '0 9-21/3 * * *',
  status: 'expired',
  endsOn: '30/11/2026',
};

function configureBridge(cancelLegacyRoutine: ReturnType<typeof vi.fn>) {
  Object.defineProperty(window, 'whatsApp', {
    value: {
      listLegacyRoutines: vi.fn(async () => ({ success: true, routines: [expiredRoutine] })),
      cancelLegacyRoutine,
    },
    configurable: true,
  });
}

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(window, 'whatsApp');
});

describe('Rutinas anteriores en Integraciones de WhatsApp', () => {
  it('muestra la rutina vencida y la retira después de la confirmación nativa', async () => {
    const cancel = vi.fn(async () => ({ success: true, cancelled: true }));
    configureBridge(cancel);
    render(<WhatsAppLegacyRoutinesCard />);

    expect(await screen.findByText(/Vencida.*30\/11\/2026/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Retirar rutina rutina-ficticia' }));
    expect(await screen.findByText(/No hay rutinas/)).toBeVisible();
    expect(cancel).toHaveBeenCalledExactlyOnceWith(expiredRoutine.id);
  });

  it('conserva el registro al denegarse la cancelación', async () => {
    const cancel = vi.fn(async () => ({ success: false, error: 'Acción cancelada' }));
    configureBridge(cancel);
    render(<WhatsAppLegacyRoutinesCard />);

    fireEvent.click(await screen.findByRole('button', { name: 'Retirar rutina rutina-ficticia' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Acción cancelada');
    await waitFor(() => expect(screen.getByText(expiredRoutine.id)).toBeVisible());
  });
});
