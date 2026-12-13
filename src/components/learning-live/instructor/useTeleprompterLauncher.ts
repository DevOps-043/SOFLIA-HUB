import { useCallback, useEffect, useMemo, useState } from 'react';
import { buildTeleprompterScript, type TeleprompterScript } from '../../../shared/teleprompter';
import { useStudioRuntime } from './StudioRuntimeContext';

/**
 * Abre el guion de la sesión en la ventana flotante del teleprompter y lo mantiene al día
 * si llega una nueva revisión de la preparación mientras está abierto.
 */
export function useTeleprompterLauncher() {
  const runtime = useStudioRuntime();
  const snapshot = runtime?.snapshot;
  const api = typeof window === 'undefined' ? undefined : window.teleprompter;
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');

  const script = useMemo<TeleprompterScript | null>(() => {
    const preparation = snapshot?.state.engine_preparation;
    if (!snapshot?.can_manage || !preparation) return null;
    try {
      return buildTeleprompterScript(preparation, {
        sessionId: snapshot.session_id, title: snapshot.title,
        revision: snapshot.state.engine_revision ?? '0', scenes: snapshot.state.scenes,
      });
    } catch {
      return null;
    }
  }, [snapshot]);

  useEffect(() => api?.onState(state => setOpen(state.open)), [api]);
  useEffect(() => { if (open && script) void api?.update(script); }, [api, open, script]);

  const toggle = useCallback(async () => {
    if (!api || !script) return;
    setError('');
    if (open) { await api.close(); return; }
    const result = await api.open(script);
    if (!result.success) setError(result.error ?? 'No pudimos abrir el teleprompter.');
  }, [api, open, script]);

  return { available: Boolean(api && script), open, error, toggle };
}
