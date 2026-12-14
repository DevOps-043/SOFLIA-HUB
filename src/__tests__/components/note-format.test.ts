import { describe, expect, it } from 'vitest';
import { markdownToNoteHtml, noteSourceLabel, sanitizeNoteHtml } from '../../components/learning-live/participant/notes/note-format';

describe('formato de notas de la clase', () => {
  it('sanea el HTML de Learning: sin scripts, eventos, estilos ni enlaces locales', () => {
    const html = sanitizeNoteHtml('<p style="color:red;text-align:center" onclick="x()">Hola <a href="javascript:alert(1)">mal</a> <a href="https://soflia.ai">bien</a></p><script>alert(1)</script><img src=x onerror=alert(1)><iframe src="https://x.test"></iframe>');
    expect(html).toBe('<p style="text-align: center">Hola <a rel="noopener noreferrer nofollow" target="_blank">mal</a> <a href="https://soflia.ai/" rel="noopener noreferrer nofollow" target="_blank">bien</a></p>');
  });

  it('convierte el Markdown de SofLIA en HTML del editor escapando el texto', () => {
    const html = markdownToNoteHtml('# Resumen\nTexto con **negrita**, *cursiva* y `código <b>`\n\n- uno\n- [dos](https://soflia.ai)\n\n1. primero\n- [x] hecho\n> cita\n\n```\n<script>\n```\n<img src=x onerror=alert(1)>');
    expect(html).toContain('<h2>Resumen</h2>');
    expect(html).toContain('<p>Texto con <strong>negrita</strong>, <em>cursiva</em> y <code>código &lt;b&gt;</code></p>');
    expect(html).toContain('<ul><li><p>uno</p></li><li><p><a href="https://soflia.ai/"');
    expect(html).toContain('<ol><li><p>primero</p></li></ol>');
    expect(html).toContain('<ul data-type="taskList"><li data-type="taskItem" data-checked="true"><p>hecho</p></li></ul>');
    expect(html).toContain('<blockquote><p>cita</p></blockquote>');
    expect(html).toContain('<pre><code>&lt;script&gt;</code></pre>');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(html).not.toContain('<img');
  });

  it('distingue el origen SofLIA o clase en vivo', () => {
    expect(noteSourceLabel({ source: 'import', tags: ['Clase en vivo', 'SofLIA'] })).toBe('SofLIA');
    expect(noteSourceLabel({ source: 'live_session', tags: [] })).toBe('Clase en vivo');
    expect(noteSourceLabel({ source: 'manual', tags: ['repaso'] })).toBeNull();
  });
});
