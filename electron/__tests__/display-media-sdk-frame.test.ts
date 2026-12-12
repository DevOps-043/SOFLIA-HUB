import { describe, expect, it, vi } from 'vitest';
vi.mock('../integrated-browser/display-media-picker', () => ({ pickDisplayMediaSource: vi.fn() }));
vi.mock('../studio-capture', () => ({ configureStudioCapture: vi.fn(), resolveStudioCapture: vi.fn() }));
vi.mock('../studio-output', () => ({ configureStudioOutput: vi.fn(), resolveStudioOutput: vi.fn() }));
import { isStudioSdkFrame } from '../main/display-media';

describe('captura solicitada por el runtime audiovisual', () => {
  const top = 'file:///C:/app/dist/index.html';
  it('acepta las variantes compatible y de alta calidad del protocolo local', () => {
    expect(isStudioSdkFrame('soflia-zoom://meeting/index.html#nonce', top)).toBe(true);
    expect(isStudioSdkFrame('soflia-zoom://meeting/hq/index.html#nonce', top)).toBe(true);
    expect(isStudioSdkFrame('http://localhost:5173/packages/zoom-runtime/index.html', 'http://localhost:5173/')).toBe(true);
  });
  it('rechaza otros documentos, hosts o rutas', () => {
    for (const url of ['soflia-zoom://meeting/hq/otra.html', 'soflia-zoom://otro/index.html', 'https://zoom.us/index.html', 'http://localhost:5174/packages/zoom-runtime/index.html', 'no es url'])
      expect(isStudioSdkFrame(url, url.includes('5174') ? 'http://localhost:5173/' : top)).toBe(false);
  });
});
