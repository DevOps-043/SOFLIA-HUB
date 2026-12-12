import { useStudioMediaRuntime } from './StudioMediaContext';

/** Alterna la variante del iframe; cambiarla vuelve a conectar la llamada en este equipo. */
export function StudioVideoQualitySetting() {
  const media = useStudioMediaRuntime();
  if (!media?.setVideoQuality || !media.programAudioAvailable) return null;
  const quality = media.videoQuality ?? 'high';
  return <fieldset className="studio-video-quality">
    <legend>Calidad de video</legend>
    <label><input type="radio" name="studio-video-quality" checked={quality === 'high'} onChange={() => media.setVideoQuality?.('high')} />Alta <small>Pantalla compartida nítida y fluida. Recomendada.</small></label>
    <label><input type="radio" name="studio-video-quality" checked={quality === 'compatible'} onChange={() => media.setVideoQuality?.('compatible')} />Compatible <small>Úsala si el video de alguien aparece en negro.</small></label>
    <p className="studio-muted">Cambiarla vuelve a conectar tu audio y video en unos segundos.</p>
  </fieldset>;
}
