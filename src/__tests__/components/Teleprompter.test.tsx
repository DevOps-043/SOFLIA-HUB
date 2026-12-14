import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildTeleprompterScript, type TeleprompterCommand, type TeleprompterScript, type TeleprompterViewApi } from '../../shared/teleprompter';
import { normalizeSettings, pixelsPerSecond } from '../../components/teleprompter/teleprompter-settings';
import { TeleprompterApp } from '../../components/teleprompter/TeleprompterApp';

const preparation = {
  minutes: 30,
  blocks: [
    { id: 'apertura', purpose: 'Apertura', minutes: 10, explanation: 'Saluda al grupo y presenta el objetivo.', activity: 'Pregunta inicial', criteria: ['Participa'], practice_ids: [] },
    { id: 'cierre', purpose: 'Cierre', minutes: 20, explanation: 'Resume los aprendizajes.', activity: '', criteria: ['Resume'], practice_ids: [] },
  ],
  speaker_notes: [{ scene_id: '22222222-2222-4222-8222-222222222222', content: 'Recuerda mencionar el caso real.' }],
};
const reference = {
  sessionId: '11111111-1111-4111-8111-111111111111', title: 'Taller de IA', revision: 'r7',
  scenes: [{ id: '22222222-2222-4222-8222-222222222222', title: 'Lámina de caso' }],
};

afterEach(() => { cleanup(); delete window.teleprompterView; window.localStorage.clear(); });

describe('guion del teleprompter', () => {
  it('convierte la preparación en secciones legibles con notas privadas al final', () => {
    const script = buildTeleprompterScript(preparation, reference);
    expect(script).toMatchObject({ session_id: reference.sessionId, revision: 'r7', source: 'preparation' });
    expect(script.sections.map(section => [section.kind, section.title])).toEqual([
      ['block', 'Apertura'], ['block', 'Cierre'], ['note', 'Lámina de caso'],
    ]);
    expect(script.sections[0].text).toBe('Saluda al grupo y presenta el objetivo.\n\nActividad: Pregunta inicial');
    expect(script.sections[1].text).toBe('Resume los aprendizajes.');
  });

  it('acota las preferencias y escala la velocidad con el tamaño de letra', () => {
    expect(normalizeSettings({ speed: 99, fontSize: 5, opacity: 0 })).toMatchObject({ speed: 10, fontSize: 22, opacity: 0.94 });
    expect(pixelsPerSecond({ speed: 4, fontSize: 96 })).toBe(2 * pixelsPerSecond({ speed: 4, fontSize: 48 }));
  });
});

function mountWith(script: TeleprompterScript) {
  let command: ((value: TeleprompterCommand) => void) | undefined;
  const api: TeleprompterViewApi = {
    state: vi.fn(async () => ({ script, shortcuts: [{ command: 'toggle' as const, accelerator: 'CommandOrControl+Alt+Space' }], captureProtected: true })),
    setClickThrough: vi.fn(async () => ({ success: true })),
    setOpacity: vi.fn(async () => ({ success: true })),
    dismiss: vi.fn(async () => ({ success: true })),
    onScript: vi.fn(() => () => undefined),
    onCommand: vi.fn((callback) => { command = callback; return () => undefined; }),
  };
  window.teleprompterView = api;
  render(<TeleprompterApp />);
  return { api, sendCommand: (value: TeleprompterCommand) => act(() => command?.(value)) };
}

describe('ventana del teleprompter', () => {
  it('muestra el guion, la protección de captura y los atajos disponibles', async () => {
    mountWith(buildTeleprompterScript(preparation, reference));
    expect(await screen.findByText('Saluda al grupo y presenta el objetivo.')).toBeInTheDocument();
    expect(screen.getByText('Bloque 1 de 3 · 10 min')).toBeInTheDocument();
    expect(screen.getByText('Oculto al compartir pantalla')).toBeInTheDocument();
    const shortcuts = screen.getByRole('button', { name: 'Atajos' });
    expect(shortcuts).toHaveAttribute('popovertarget', screen.getByText('Ctrl+Alt+Space').closest('ul')?.id);
    expect(screen.getByText('reproducir/pausar')).toBeInTheDocument();
    expect(screen.getByText('Recuerda mencionar el caso real.')).toBeInTheDocument();
  });

  it('agrupa los ajustes de lectura y conserva el contraste oscuro incluso con Hub claro', async () => {
    mountWith(buildTeleprompterScript(preparation, reference));
    await screen.findByText('Saluda al grupo y presenta el objetivo.');
    const settings = screen.getByRole('button', { name: 'Ajustes de lectura' });
    expect(settings.closest('.tp-shell')).toHaveClass('dark');
    const larger = screen.getByRole('button', { name: 'Letra más grande', hidden: true });
    expect(settings).toHaveAttribute('popovertarget', larger.closest('[popover]')?.id);
    fireEvent.click(larger);
    expect(screen.getByText('36 px')).toBeInTheDocument();
    expect(screen.getByRole('slider', { name: 'Opacidad', hidden: true })).toBeInTheDocument();
  });

  it('controla la lectura desde la barra y desde los atajos globales', async () => {
    const { api, sendCommand } = mountWith(buildTeleprompterScript(preparation, reference));
    await screen.findByText('Saluda al grupo y presenta el objetivo.');
    fireEvent.click(screen.getByRole('button', { name: 'Más rápido' }));
    expect(screen.getByTitle('Velocidad')).toHaveTextContent('5/10');
    sendCommand('slower');
    expect(screen.getByTitle('Velocidad')).toHaveTextContent('4/10');
    fireEvent.click(screen.getByRole('button', { name: 'Modo fantasma: los clics atraviesan el texto', hidden: true }));
    await waitFor(() => expect(api.setClickThrough).toHaveBeenLastCalledWith(true));
    fireEvent.mouseEnter(screen.getByRole('toolbar', { name: 'Controles del teleprompter' }).parentElement!);
    await waitFor(() => expect(api.setClickThrough).toHaveBeenLastCalledWith(false));
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar teleprompter' }));
    expect(api.dismiss).toHaveBeenCalled();
  });

  it('muestra la cuenta regresiva antes de empezar desde el inicio', async () => {
    mountWith(buildTeleprompterScript(preparation, reference));
    await screen.findByText('Saluda al grupo y presenta el objetivo.');
    fireEvent.click(screen.getByRole('button', { name: 'Reproducir' }));
    expect(screen.getByText('3')).toBeInTheDocument();
  });
});
