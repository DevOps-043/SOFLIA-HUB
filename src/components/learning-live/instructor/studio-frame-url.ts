import type { StudioVideoQuality } from '../../../shared/studio-call';

/** La variante de alta calidad vive bajo /hq/ del mismo protocolo aislado. */
export function studioFrameUrl(base: string, quality: StudioVideoQuality) {
  return quality === 'high' ? base.replace('://meeting/index.html', '://meeting/hq/index.html') : base;
}
