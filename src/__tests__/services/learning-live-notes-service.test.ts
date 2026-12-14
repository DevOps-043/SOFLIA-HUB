import { afterEach, describe, expect, it, vi } from 'vitest';
import { captureLearningStage, learningLiveService } from '../../services/learning-live-service';

type Bridge = NonNullable<Window['learningLive']>;
const ref = { organization_slug: 'acme', session_id: '00000000-0000-4000-8000-000000000031' };
const note = { id: '00000000-0000-4000-8000-000000000051', lesson_id: '00000000-0000-4000-8000-000000000041', title: 'Idea', excerpt: 'Resumen', tags: ['SofLIA'], source: 'import', created_at: '2026-12-13T10:00:00Z', updated_at: '2026-12-13T10:00:00Z' };
const detail = { ...note, content_html: '<p>Resumen</p>', enrichment: null };
const rect = { x: 0, y: 0, width: 320, height: 180 };
afterEach(() => { delete window.learningLive; });

describe('wrapper de notas Learning', () => {
  it('degrada de forma explícita cuando el puente no expone notas', async () => {
    expect(await learningLiveService.notes(ref, { type: 'context' })).toEqual({ success: false, code: 'unavailable', error: 'Actualiza Hub para usar notas.' });
  });

  it('envía solo la referencia y revalida la respuesta con el contrato', async () => {
    const notes = vi.fn().mockResolvedValue({ success: true, notes: [note] });
    window.learningLive = { notes } as unknown as Bridge;
    expect(await learningLiveService.notes({ ...ref, extra: 'x' } as typeof ref, { type: 'list' })).toEqual({ success: true, notes: [note] });
    expect(notes).toHaveBeenCalledWith(ref, { type: 'list' });
    notes.mockResolvedValueOnce({ success: true, notes: [{ ...note, owner: 'otro' }] });
    expect(await learningLiveService.notes(ref, { type: 'list' })).toMatchObject({ success: false, code: 'unavailable', error: 'Learning devolvió notas incompatibles.' });
  });

  it('acepta detalle, enlace al cuaderno y respuesta de SofLIA del contrato v2 y descarta otra nota', async () => {
    const notes = vi.fn()
      .mockResolvedValueOnce({ success: true, note: detail, notebook_url: 'https://learning.test/acme/business-user/notebook' })
      .mockResolvedValueOnce({ success: true, assistant: { text: '## Resumen' } })
      .mockResolvedValueOnce({ success: true, note: { ...detail, id: '00000000-0000-4000-8000-000000000052' } })
      .mockResolvedValueOnce({ success: true, note: { ...detail, lesson_id: '00000000-0000-4000-8000-000000000042' } });
    window.learningLive = { notes } as unknown as Bridge;
    expect(await learningLiveService.notes(ref, { type: 'get', note_id: note.id })).toEqual({ success: true, note: detail, notebook_url: 'https://learning.test/acme/business-user/notebook' });
    expect(await learningLiveService.notes(ref, { type: 'assist', note_id: note.id, action: 'summarize' })).toEqual({ success: true, assistant: { text: '## Resumen' } });
    expect(await learningLiveService.notes(ref, { type: 'update', note_id: note.id, title: 'Otra' })).toMatchObject({ success: false, code: 'unavailable' });
    expect(await learningLiveService.notes(ref, { type: 'create', lesson_id: note.lesson_id, title: 'Idea', kind: 'free_text', content_html: '<p>x</p>' })).toMatchObject({ success: false, code: 'unavailable' });
  });

  it('conserva errores conocidos de main y normaliza fallos del puente', async () => {
    const notes = vi.fn().mockResolvedValueOnce({ success: false, code: 'rate_limited', error: 'Espera un momento antes de guardar otra nota.' })
      .mockResolvedValueOnce({ success: false, code: 'inventado' })
      .mockRejectedValueOnce(new Error('canal'));
    window.learningLive = { notes } as unknown as Bridge;
    expect(await learningLiveService.notes(ref, { type: 'context' })).toEqual({ success: false, code: 'rate_limited', error: 'Espera un momento antes de guardar otra nota.' });
    expect(await learningLiveService.notes(ref, { type: 'context' })).toMatchObject({ success: false, code: 'unavailable' });
    expect(await learningLiveService.notes(ref, { type: 'context' })).toMatchObject({ success: false, code: 'unavailable' });
  });
});

describe('wrapper de captura del escenario', () => {
  it('degrada sin puente y valida el rectángulo antes de invocar main', async () => {
    expect(await captureLearningStage(rect)).toMatchObject({ success: false });
    const captureStage = vi.fn();
    window.learningLive = { captureStage } as unknown as Bridge;
    expect(await captureLearningStage({ ...rect, width: 4 })).toEqual({ success: false, error: 'El área de la transmisión no es válida.' });
    expect(captureStage).not.toHaveBeenCalled();
  });

  it('acepta solo data URLs JPEG con dimensiones válidas', async () => {
    const dataUrl = 'data:image/jpeg;base64,anBlZw==';
    const captureStage = vi.fn().mockResolvedValueOnce({ success: true, dataUrl, width: 320, height: 180 })
      .mockResolvedValueOnce({ success: true, dataUrl: 'data:text/html;base64,PGI+', width: 320, height: 180 })
      .mockResolvedValueOnce({ success: true, dataUrl, width: 0, height: 180 })
      .mockResolvedValueOnce({ success: false, error: 'Espera un momento antes de volver a capturar la transmisión.' });
    window.learningLive = { captureStage } as unknown as Bridge;
    expect(await captureLearningStage(rect)).toEqual({ success: true, dataUrl, width: 320, height: 180 });
    expect(captureStage).toHaveBeenCalledWith(rect);
    expect(await captureLearningStage(rect)).toMatchObject({ success: false });
    expect(await captureLearningStage(rect)).toMatchObject({ success: false });
    expect(await captureLearningStage(rect)).toEqual({ success: false, error: 'Espera un momento antes de volver a capturar la transmisión.' });
  });
});
