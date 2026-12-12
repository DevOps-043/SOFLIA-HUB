import { useEffect, useState } from 'react';
import { getWhatsAppApi } from '../../services/whatsapp-api';
import type { WhatsAppLegacyRoutine } from '../../shared/legacy-communication';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

export function WhatsAppLegacyRoutinesCard() {
  const [routines, setRoutines] = useState<WhatsAppLegacyRoutine[]>([]);
  const [loading, setLoading] = useState(true);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const result = await getWhatsAppApi().listLegacyRoutines();
        if (!result.success) throw new Error(result.error || 'No pude consultar las rutinas anteriores.');
        if (active) setRoutines(result.routines ?? []);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'No pude consultar las rutinas anteriores.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [revision]);

  function reload() {
    setLoading(true);
    setError(null);
    setRevision((current) => current + 1);
  }

  async function cancelRoutine(id: string) {
    setPendingId(id);
    setError(null);
    try {
      const result = await getWhatsAppApi().cancelLegacyRoutine(id);
      if (!result.success) throw new Error(result.error || 'No pude cancelar la rutina.');
      if (result.cancelled) {
        setRoutines((current) => current.filter((routine) => routine.id !== id));
      } else {
        reload();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pude cancelar la rutina.');
    } finally {
      setPendingId(null);
    }
  }

  return (
    <Card>
      <section aria-labelledby="whatsapp-legacy-routines-title" aria-busy={loading}>
        <div className="flex items-center justify-between gap-3">
          <h3 id="whatsapp-legacy-routines-title" className="text-sm font-semibold text-gray-900 dark:text-white">
            Rutinas anteriores de WhatsApp
          </h3>
          <Button variant="secondary" size="sm" disabled={loading || pendingId !== null} onClick={reload}>
            Actualizar
          </Button>
        </div>
        {error && <p role="alert" className="mt-3 text-xs font-medium text-danger">{error}</p>}
        {loading && <p role="status" className="mt-3 text-xs text-secondary">Cargando rutinas…</p>}
        {!loading && !error && routines.length === 0 && (
          <p className="mt-3 text-xs text-secondary">No hay rutinas del planificador anterior en este dispositivo.</p>
        )}
        {routines.length > 0 && (
          <ul className="mt-4 max-h-60 space-y-2 overflow-y-auto custom-scrollbar">
            {routines.map((routine) => {
              const expired = routine.status === 'expired';
              return (
                <li key={routine.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-2 px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-gray-900 dark:text-white">
                      {expired ? 'Vencida' : 'Programada'}{routine.endsOn && ` · Fin: ${routine.endsOn}`}
                    </p>
                    <p className="mt-0.5 break-all font-mono text-xs text-secondary">{routine.id}</p>
                    <p className="mt-0.5 text-xs text-secondary">Cron <code>{routine.cronExpression}</code></p>
                  </div>
                  <button
                    type="button"
                    disabled={pendingId !== null || loading}
                    onClick={() => void cancelRoutine(routine.id)}
                    aria-label={`${expired ? 'Retirar' : 'Cancelar'} rutina ${routine.id}`}
                    className="rounded-lg px-3 py-1.5 text-xs font-medium text-danger hover:bg-danger/10 disabled:opacity-50"
                  >
                    {pendingId === routine.id ? 'Confirmación pendiente…' : expired ? 'Retirar' : 'Cancelar'}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </Card>
  );
}
