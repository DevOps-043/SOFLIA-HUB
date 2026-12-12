/**
 * Límite de captura: una pantalla 2K/4K a resolución nativa satura el codificador
 * y retrasa lo que ve el grupo. 1080p a 15 fps conserva texto legible.
 */
export const SHARE_CAPTURE_LIMITS: MediaTrackConstraints = { width: { max: 1920 }, height: { max: 1080 }, frameRate: { ideal: 15, max: 30 } };
async function limitCapture(stream: MediaStream) {
  await Promise.all(stream.getVideoTracks().map(async (track) => {
    // «detail» prioriza nitidez de texto y láminas sobre cuadros por segundo.
    try { track.contentHint = 'detail'; } catch { /* Algunas pistas no admiten la sugerencia. */ }
    try { await track.applyConstraints(SHARE_CAPTURE_LIMITS); } catch { /* Se conserva la captura original si el origen no admite reducirla. */ }
  }));
}
/** Posee las pistas nativas del SDK; permite parar sin usar internals ni DOM de Zoom. */
export function manageZoomSharing(devices: MediaDevices, changed: (sharing: boolean, stream?: MediaStream) => void,programAudio?:()=>MediaStreamTrack|null|Promise<MediaStreamTrack|null>) {
  const original = devices.getDisplayMedia;
  let active: MediaStream | null = null;
  let generation = 0;
  const pending=new Set<MediaStream>();
  const stopTracks = (stream: MediaStream | null) => {
    stream?.getTracks().forEach((track) => {
      track.stop();
      // stop() no emite ended; se notifica a los consumidores para cerrar la emisión.
      track.dispatchEvent(new Event('ended'));
    });
  };
  const stop = () => {
    generation++;
    const stream = active; active = null;
    pending.forEach(stopTracks);pending.clear();
    stopTracks(stream);
    changed(false);
  };
  const capture: MediaDevices['getDisplayMedia'] = async (constraints) => {
    const revision = ++generation;
    const stream = await original.call(devices, constraints);
    if (revision !== generation) { stream.getTracks().forEach((track) => track.stop()); throw new DOMException('La captura se canceló.', 'AbortError'); }
    pending.add(stream);
    try{
      await limitCapture(stream);
      // Esperar una preparación anunciada evita entregar video sin audio silenciosamente.
      const audio=await programAudio?.();
      if(revision!==generation)throw new DOMException('La captura se canceló.','AbortError');
      if (!stream.getVideoTracks().some((track) => track.readyState === 'live')) throw new DOMException('La fuente dejó de compartir.', 'AbortError');
      const previous = active; active = null;stopTracks(previous);
      // La pista es una copia local del programa; nunca audio global del equipo.
      if(audio?.readyState==='live'){stream.getAudioTracks().forEach(track=>{stream.removeTrack(track);track.stop();});stream.addTrack(audio.clone());}
      active = stream;
      stream.getVideoTracks().forEach((track) => track.addEventListener('ended', () => { if (active === stream) stop(); }, { once: true }));
      changed(true, stream);return stream;
    }catch(error){stopTracks(stream);throw error;}
    finally{pending.delete(stream);}
  };
  devices.getDisplayMedia = capture;
  return { stop, dispose: () => { stop(); if (devices.getDisplayMedia === capture) devices.getDisplayMedia = original; } };
}
