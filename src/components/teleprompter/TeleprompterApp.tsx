import { useCallback, useEffect, useState } from 'react';
import type { TeleprompterViewState } from '../../shared/teleprompter';
import { TeleprompterReader } from './TeleprompterReader';
import { loadSettings, normalizeSettings, saveSettings, type TeleprompterSettings } from './teleprompter-settings';
import './teleprompter.css';

/**
 * Ventana flotante del teleprompter: siempre encima y oculta en las capturas de pantalla.
 * Recibe el guion del proceso principal y guarda solo las preferencias de lectura.
 */
export function TeleprompterApp() {
  const api = window.teleprompterView;
  const [state, setState] = useState<TeleprompterViewState | null>(null);
  const [settings, setSettings] = useState<TeleprompterSettings>(loadSettings);
  const [barHover, setBarHover] = useState(false);

  const updateSettings = useCallback((patch: Partial<TeleprompterSettings>) => {
    setSettings(current => {
      const next = normalizeSettings({ ...current, ...patch });
      saveSettings(next);
      return next;
    });
  }, []);

  useEffect(() => {
    document.documentElement.classList.add('teleprompter-window');
    if (!api) return;
    let alive = true;
    void api.state().then(next => { if (alive) setState(next); });
    const offScript = api.onScript(script => setState(current => ({ shortcuts: [], captureProtected: true, ...current, script })));
    return () => { alive = false; offScript(); };
  }, [api]);

  // Modo fantasma: el texto deja pasar los clics; la barra se reactiva al pasar el puntero.
  useEffect(() => { void api?.setClickThrough(settings.ghost && !barHover); }, [api, barHover, settings.ghost]);
  useEffect(() => { void api?.setOpacity(settings.opacity); }, [api, settings.opacity]);

  return (
    <TeleprompterReader
      // Un guion de otra sesión empieza desde el inicio; una nueva revisión conserva la posición.
      key={state?.script?.session_id ?? 'sin-guion'}
      state={state}
      settings={settings}
      onSettings={updateSettings}
      onBarHover={setBarHover}
      onDismiss={() => void api?.dismiss()}
      subscribeCommands={api?.onCommand}
    />
  );
}
