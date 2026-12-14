import { afterEach, describe, expect, it, vi } from 'vitest';
import { requestLearningLiveNotes } from '../learning-live-notes';

const session = '00000000-0000-4000-8000-000000000031';
const lesson = '00000000-0000-4000-8000-000000000041';
const otherLesson = '00000000-0000-4000-8000-000000000042';
const noteId = '00000000-0000-4000-8000-000000000051';
const otherNote = '00000000-0000-4000-8000-000000000052';
const ref = { organization_slug: 'acme', session_id: session };
const note = { id: noteId, lesson_id: lesson, title: 'Idea', excerpt: 'Resumen', tags: ['Clase en vivo'], source: 'import', created_at: '2026-12-13T10:00:00Z', updated_at: '2026-12-13T10:00:00Z' };
const detail = { ...note, content_html: '<p>Resumen</p>', enrichment: { status: 'ready', summary: 'Idea central', key_concepts: ['Flujo'], suggested_tags: ['automatización'], knowledge_type: 'concept' } };
const create = { type: 'create', lesson_id: lesson, title: '  Idea  ', kind: 'free_text', text: ' Texto de la nota ' };

function deps(response: () => Response = () => new Response(JSON.stringify({ notes: [note] }))) {
  return {
    baseUrl: 'https://learning.test',
    getIdentity: vi.fn<() => Promise<{ userId: string; accessToken: string } | null>>(async () => ({ userId: 'alumno', accessToken: 'private-token' })),
    fetcher: vi.fn<typeof fetch>(async () => response()),
  };
}
const json = (status: number, body: unknown) => () => new Response(JSON.stringify(body), { status });
afterEach(() => vi.restoreAllMocks());

describe('frontera main de notas Learning', () => {
  it('usa el endpoint fijo con bearer y no devuelve el token', async () => {
    const d = deps();
    const result = await requestLearningLiveNotes({ ...ref, operation: { type: 'list', query: ' flujo ', tag: 'SofLIA' } }, d);
    expect(result).toEqual({ success: true, notes: [note] });
    const [url, init] = d.fetcher.mock.calls[0];
    expect(url).toBe('https://learning.test/api/auth/live/notes');
    expect(init).toMatchObject({ method: 'POST', redirect: 'error', cache: 'no-store' });
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer private-token');
    expect(JSON.parse(String(init?.body))).toEqual({ ...ref, operation: { type: 'list', query: 'flujo', tag: 'SofLIA' } });
    expect(JSON.stringify(result)).not.toContain('private-token');
  });

  it('envía la nota recortada y valida que Learning confirme la misma lección', async () => {
    const d = deps(json(200, { note: detail }));
    expect(await requestLearningLiveNotes({ ...ref, operation: { ...create, tags: [' SofLIA '] } }, d)).toEqual({ success: true, note: detail });
    expect(JSON.parse(String(d.fetcher.mock.calls[0][1]?.body)).operation).toMatchObject({ title: 'Idea', text: 'Texto de la nota', tags: ['SofLIA'] });
    const mismatch = deps(json(200, { note: { ...detail, lesson_id: otherLesson } }));
    expect(await requestLearningLiveNotes({ ...ref, operation: create }, mismatch)).toMatchObject({ success: false, code: 'unavailable' });
  });

  it('descarta el detalle o la edición de otra nota y respuestas de SofLIA no solicitadas', async () => {
    const get = { ...ref, operation: { type: 'get', note_id: noteId } };
    const update = { ...ref, operation: { type: 'update', note_id: noteId, title: 'Nuevo', content_html: '<p>Hola</p>', tags: ['a'] } };
    expect(await requestLearningLiveNotes(get, deps(json(200, { note: detail })))).toEqual({ success: true, note: detail });
    expect(await requestLearningLiveNotes(update, deps(json(200, { note: detail })))).toEqual({ success: true, note: detail });
    for (const input of [get, update]) {
      expect(await requestLearningLiveNotes(input, deps(json(200, { note: { ...detail, id: otherNote } })))).toMatchObject({ success: false, code: 'unavailable' });
    }
    expect(await requestLearningLiveNotes(get, deps(json(200, { note: detail, assistant: { text: 'extra' } })))).toMatchObject({ success: false, code: 'unavailable' });
    const assist = { ...ref, operation: { type: 'assist', note_id: noteId, action: 'summarize' } };
    expect(await requestLearningLiveNotes(assist, deps(json(200, { assistant: { text: '## Resumen' } })))).toEqual({ success: true, assistant: { text: '## Resumen' } });
  });

  it('da 45 s a SofLIA y 15 s al resto de operaciones', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    await requestLearningLiveNotes({ ...ref, operation: { type: 'assist', note_id: noteId, action: 'explain', prompt: 'con ejemplos' } }, deps(json(200, { assistant: { text: 'ok' } })));
    await requestLearningLiveNotes({ ...ref, operation: { type: 'get', note_id: noteId } }, deps(json(200, { note: detail })));
    expect(timeout.mock.calls.map(([ms]) => ms)).toEqual([45_000, 15_000]);
  });

  it('rechaza payloads inválidos o con actor y destino sin tocar la red', async () => {
    const d = deps();
    const invalid = [
      { ...ref, operation: { type: 'context' }, user_id: 'otro' },
      { ...ref, operation: { type: 'context' }, url: 'https://evil.test' },
      { ...ref, operation: { type: 'purge' } },
      { ...ref, operation: { type: 'list', lesson_id: 'no-uuid' } },
      { ...ref, operation: { type: 'list', query: 'x'.repeat(201) } },
      { ...ref, operation: { ...create, title: '   ' } },
      { ...ref, operation: { ...create, text: 'x'.repeat(8001) } },
      { ...ref, operation: { ...create, question: 'x'.repeat(2001) } },
      { ...ref, operation: { ...create, kind: 'otra' } },
      { ...ref, operation: { ...create, tags: Array.from({ length: 21 }, (_, index) => `t${index}`) } },
      { ...ref, operation: { type: 'update', note_id: noteId, title: '  ' } },
      { ...ref, operation: { type: 'update', note_id: noteId, content_html: 'x'.repeat(80001) } },
      { ...ref, operation: { type: 'update', note_id: noteId, tags: ['x'.repeat(65)] } },
      { ...ref, operation: { type: 'update', note_id: noteId, lesson_id: lesson } },
      { ...ref, operation: { type: 'assist', note_id: noteId, action: 'borrar' } },
      { ...ref, operation: { type: 'assist', note_id: noteId, action: 'summarize', prompt: 'x'.repeat(1001) } },
      { ...ref, operation: { type: 'delete', note_id: noteId, lesson_id: lesson } },
      { organization_slug: 'Acme Org', session_id: session, operation: { type: 'context' } },
    ];
    for (const input of invalid) expect(await requestLearningLiveNotes(input, d)).toMatchObject({ success: false, code: 'access_denied' });
    expect(await requestLearningLiveNotes({ ...ref, operation: { type: 'context' } }, { ...d, baseUrl: 'http://learning.test' })).toMatchObject({ success: false, code: 'access_denied' });
    expect(d.fetcher).not.toHaveBeenCalled();
  });

  it('acepta notas extensas hasta 128 KiB por solicitud y rechaza las mayores sin red', async () => {
    const accepted = deps(json(200, { note: detail }));
    expect(await requestLearningLiveNotes({ ...ref, operation: { type: 'update', note_id: noteId, content_html: `<p>${'a'.repeat(79_000)}</p>` } }, accepted)).toMatchObject({ success: true });
    const rejected = deps();
    // 80 000 caracteres de tres bytes superan los 128 KiB del cuerpo aunque respeten el contrato.
    expect(await requestLearningLiveNotes({ ...ref, operation: { type: 'update', note_id: noteId, content_html: '€'.repeat(80_000) } }, rejected)).toEqual({ success: false, code: 'access_denied', error: 'La nota supera el límite permitido.' });
    expect(rejected.fetcher).not.toHaveBeenCalled();
  });

  it.each([
    [401, { error: 'UNAUTHENTICATED' }, 'unavailable', 'La integración de notas aún no está habilitada en Learning.'],
    [401, { error: 'Token expirado' }, 'not_ready', 'Learning no pudo validar tu sesión. Vuelve a iniciar sesión en Hub.'],
    [403, { error: 'detalle privado' }, 'access_denied', 'Learning no autorizó guardar notas en esta sesión.'],
    [404, {}, 'unavailable', 'La integración de notas aún no está habilitada en Learning.'],
    [405, {}, 'unavailable', 'La integración de notas aún no está habilitada en Learning.'],
    [422, { error: 'lesson_id fuera del curso' }, 'access_denied', 'Revisa la lección y el contenido de la nota.'],
    [429, {}, 'rate_limited', 'Espera un momento antes de guardar otra nota.'],
    [500, { error: 'stack privado' }, 'unavailable', 'Learning no pudo procesar tus notas. Reintenta.'],
    [503, {}, 'unavailable', 'Learning no pudo procesar tus notas. Reintenta.'],
  ])('traduce HTTP %i sin filtrar el detalle remoto', async (status, body, code, error) => {
    const result = await requestLearningLiveNotes({ ...ref, operation: { type: 'context' } }, deps(json(status, body)));
    expect(result).toEqual({ success: false, code, error });
  });

  it('no hace red sin identidad y descarta la respuesta si la cuenta cambió', async () => {
    const d = deps(); d.getIdentity.mockResolvedValueOnce(null);
    expect(await requestLearningLiveNotes({ ...ref, operation: { type: 'context' } }, d)).toMatchObject({ success: false, code: 'not_ready' });
    expect(d.fetcher).not.toHaveBeenCalled();
    d.getIdentity.mockResolvedValueOnce({ userId: 'alumno', accessToken: 't' }).mockResolvedValueOnce({ userId: 'otra-cuenta', accessToken: 't2' });
    expect(await requestLearningLiveNotes({ ...ref, operation: { type: 'list' } }, d)).toMatchObject({ success: false, code: 'not_ready' });
  });

  it('rechaza respuestas malformadas, con campos ajenos o mayores a 1 MiB', async () => {
    for (const body of [{ notes: [{ ...note, owner: 'otro' }] }, { notes: [{ ...note, tags: undefined }] }, { token: 'x' }, { notes: 'no-lista' }, { notebook_url: 'no es url' }]) {
      expect(await requestLearningLiveNotes({ ...ref, operation: { type: 'list' } }, deps(json(200, body)))).toMatchObject({ success: false, code: 'unavailable' });
    }
    // Una respuesta válida de 600 KiB ya cabe en el nuevo límite.
    const padded = () => new Response(JSON.stringify({ notes: [note] }) + ' '.repeat(600 * 1024));
    expect(await requestLearningLiveNotes({ ...ref, operation: { type: 'list' } }, deps(padded))).toEqual({ success: true, notes: [note] });
    const huge = () => new Response(new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array(1025 * 1024)); controller.close(); } }));
    expect(await requestLearningLiveNotes({ ...ref, operation: { type: 'list' } }, deps(huge))).toMatchObject({ success: false, code: 'unavailable' });
    const failing = deps(); failing.fetcher.mockRejectedValueOnce(new Error('token secreto'));
    const result = await requestLearningLiveNotes({ ...ref, operation: { type: 'context' } }, failing);
    expect(JSON.stringify(result)).not.toContain('secreto');
  });
});
