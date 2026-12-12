import { LiveIcon } from './LiveIcon';

/** Recuerda que la clase sigue conectada mientras se usa otra parte de SofLIA. */
export function LiveClassReturnBar({ onReturn }: { onReturn: () => void }) {
  return <div role="region" aria-label="Clase en curso" className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full border border-border bg-card py-1.5 pl-4 pr-1.5 text-sm shadow-lg">
    <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-red-500" aria-hidden="true" />Clase en curso</span>
    <button type="button" onClick={onReturn} className="flex items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-xs font-semibold text-on-accent hover:opacity-90">
      <LiveIcon name="video" style={{ width: 14, height: 14 }} />Volver al aula
    </button>
  </div>;
}
