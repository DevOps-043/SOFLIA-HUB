import { describe, expect, it, vi } from 'vitest';
import { createLearningStageCapture, type StageCaptureImage, type StageCaptureSource } from '../learning-stage-capture';

function image(width: number, height: number, jpegBytes = 2048, empty = false): StageCaptureImage {
  return {
    isEmpty: () => empty,
    getSize: () => ({ width, height }),
    resize: vi.fn(({ width: target }: { width: number }) => image(target, Math.round(height * target / width), jpegBytes)),
    toJPEG: vi.fn(() => Buffer.alloc(jpegBytes, 7)),
  };
}
function source(zoom = 1, captured: StageCaptureImage = image(640, 360)) {
  return {
    isDestroyed: () => false,
    getZoomFactor: () => zoom,
    capturePage: vi.fn<StageCaptureSource['capturePage']>(async () => captured),
  };
}
const viewport = { width: 1280, height: 800 };
const rect = { x: 10, y: 20, width: 640, height: 360 };

describe('captura del escenario de clase', () => {
  it('escala por zoom, recorta a la ventana y devuelve un JPEG acotado', async () => {
    let clock = 10_000;
    const capture = createLearningStageCapture({ now: () => clock });
    const contents = source(1.25, image(1600, 900));
    const result = await capture(contents, viewport, { x: 100.4, y: 50, width: 1200, height: 900 });
    // 100.4×1.25=125.5→126; ancho 1500 recortado a 1280−126; alto 1125 recortado a 800−63.
    expect(contents.capturePage).toHaveBeenCalledWith({ x: 126, y: 63, width: 1154, height: 737 });
    expect(result).toMatchObject({ success: true, width: 1024, height: 576 });
    if (!result.success) throw new Error('captura fallida');
    expect(result.dataUrl.startsWith('data:image/jpeg;base64,')).toBe(true);
    clock += 1500;
    expect(await capture(source(), viewport, rect)).toMatchObject({ success: true, width: 640, height: 360 });
  });

  it('rechaza rectángulos inválidos sin capturar', async () => {
    const capture = createLearningStageCapture();
    const contents = source();
    const invalid = [
      null, 'rect', { ...rect, x: -1 }, { ...rect, y: -0.5 }, { ...rect, width: 15 }, { ...rect, height: 8001 },
      { ...rect, x: Number.NaN }, { ...rect, width: Number.POSITIVE_INFINITY }, { ...rect, extra: true }, { x: 0, y: 0, width: 100 },
    ];
    for (const input of invalid) expect(await capture(contents, viewport, input)).toEqual({ success: false, error: 'El área de la transmisión no es válida.' });
    expect(await capture(contents, viewport, { ...rect, x: 1280 })).toMatchObject({ success: false, error: 'La transmisión no está visible en la ventana.' });
    expect(await capture(contents, null, rect)).toMatchObject({ success: false });
    expect(await capture({ ...contents, isDestroyed: () => true }, viewport, rect)).toMatchObject({ success: false });
    expect(await capture(source(0), viewport, rect)).toMatchObject({ success: false });
    expect(contents.capturePage).not.toHaveBeenCalled();
  });

  it('permite una captura a la vez y exige 1500 ms entre capturas', async () => {
    let clock = 50_000;
    const capture = createLearningStageCapture({ now: () => clock });
    let release!: (value: StageCaptureImage) => void;
    const slow = source();
    slow.capturePage.mockImplementationOnce(() => new Promise((resolve) => { release = resolve; }));
    const first = capture(slow, viewport, rect);
    clock += 5000;
    expect(await capture(slow, viewport, rect)).toEqual({ success: false, error: 'Espera un momento antes de volver a capturar la transmisión.' });
    release(image(640, 360));
    expect(await first).toMatchObject({ success: true });
    expect(await capture(slow, viewport, rect)).toMatchObject({ success: true });
    clock += 1499;
    expect(await capture(slow, viewport, rect)).toMatchObject({ success: false, error: 'Espera un momento antes de volver a capturar la transmisión.' });
    clock += 1;
    expect(await capture(slow, viewport, rect)).toMatchObject({ success: true });
    expect(slow.capturePage).toHaveBeenCalledTimes(3);
  });

  it('falla cerrado con imagen vacía, error nativo o salida mayor a 1.5 MB', async () => {
    let clock = 0;
    const capture = createLearningStageCapture({ now: () => (clock += 2000) });
    expect(await capture(source(1, image(640, 360, 2048, true)), viewport, rect)).toEqual({ success: false, error: 'No se pudo capturar la transmisión.' });
    const broken = source(); broken.capturePage.mockRejectedValueOnce(new Error('GPU privada'));
    expect(await capture(broken, viewport, rect)).toEqual({ success: false, error: 'No se pudo capturar la transmisión.' });
    expect(await capture(source(1, image(640, 360, 1.2 * 1024 * 1024)), viewport, rect)).toMatchObject({ success: false, error: 'La captura de la transmisión excede el tamaño permitido.' });
    expect(await capture(source(1, image(640, 360, 1024 * 1024)), viewport, rect)).toMatchObject({ success: true });
  });
});
