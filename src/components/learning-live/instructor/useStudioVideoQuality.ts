import { useCallback, useState } from 'react';
import { studioVideoQualitySchema, type StudioVideoQuality } from '../../../shared/studio-call';

const KEY = 'soflia.studio.videoQuality';
function read(): StudioVideoQuality {
  try { const parsed = studioVideoQualitySchema.safeParse(localStorage.getItem(KEY)); return parsed.success ? parsed.data : 'high'; }
  catch { return 'high'; }
}
/** Preferencia de este equipo; no es estado académico ni se comparte con el grupo. */
export function useStudioVideoQuality() {
  const [quality, setQuality] = useState<StudioVideoQuality>(read);
  const change = useCallback((next: StudioVideoQuality) => {
    setQuality(next);
    try { localStorage.setItem(KEY, next); } catch { /* Sin almacenamiento, aplica solo a esta sesión. */ }
  }, []);
  return [quality, change] as const;
}
