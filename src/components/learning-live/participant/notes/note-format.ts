import DOMPurify from 'dompurify';
import { browsableUrl } from '../../LearningShellContext';
import type { LiveNote } from '../../../../shared/live-notes.contract';

/** Límites del contrato v2 de notas de Learning. */
export const NOTE_HTML_LIMIT = 80_000;
export const NOTE_TITLE_LIMIT = 256;
export const NOTE_TAG_LIMIT = 64;
export const NOTE_MAX_TAGS = 20;

const dateFormat = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
export function formatNoteDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : dateFormat.format(date);
}

/** Etiquetas que Learning agrega solo; se muestran como insignia de origen, no como etiqueta repetida. */
export const SOURCE_TAGS = { soflia: 'SofLIA', live: 'Clase en vivo' } as const;

/** Insignia de origen al estilo del cuaderno de Academy: SofLIA o clase en vivo. */
export function noteSourceLabel(note: Pick<LiveNote, 'source' | 'tags'>): string | null {
  const source = note.source.toLowerCase();
  if (/tutor|soflia|assist|ai_/.test(source) || note.tags.includes(SOURCE_TAGS.soflia)) return SOURCE_TAGS.soflia;
  if (/live|import|class/.test(source) || note.tags.includes(SOURCE_TAGS.live)) return SOURCE_TAGS.live;
  return null;
}

/** Normaliza una etiqueta escrita por el participante al formato del contrato. */
export function normalizeTag(value: string) {
  return value.replace(/\s+/g, ' ').trim().slice(0, NOTE_TAG_LIMIT);
}

const ALLOWED_TAGS = ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'strike', 'mark', 'code', 'pre', 'blockquote', 'h1', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'a', 'hr', 'section', 'label', 'input', 'div', 'span', 'sub', 'sup'];
const ALLOWED_ATTR = ['href', 'target', 'rel', 'data-type', 'data-checked', 'type', 'checked', 'disabled', 'style', 'data-color'];

/** HTML recibido de Learning: solo el formato que el editor entiende, sin scripts, eventos ni protocolos locales. */
export function sanitizeNoteHtml(html: string): string {
  const clean = DOMPurify.sanitize(html, { ALLOWED_TAGS, ALLOWED_ATTR, ALLOW_DATA_ATTR: false, RETURN_TRUSTED_TYPE: false });
  const template = document.createElement('template');
  template.innerHTML = clean;
  template.content.querySelectorAll('a').forEach(anchor => {
    const url = browsableUrl(anchor.getAttribute('href'));
    if (url) anchor.setAttribute('href', url); else anchor.removeAttribute('href');
    anchor.setAttribute('rel', 'noopener noreferrer nofollow');
    anchor.setAttribute('target', '_blank');
  });
  template.content.querySelectorAll('input').forEach(input => { if (input.getAttribute('type') !== 'checkbox') input.remove(); });
  // Solo la alineación sobrevive del atributo style (la usa el editor).
  template.content.querySelectorAll('[style]').forEach(element => {
    const align = /text-align:\s*(left|center|right|justify)/i.exec(element.getAttribute('style') ?? '')?.[1];
    if (align) element.setAttribute('style', `text-align: ${align.toLowerCase()}`); else element.removeAttribute('style');
  });
  return template.innerHTML;
}

const escapeHtml = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** Negritas, cursivas, código y enlaces web; todo lo demás se escapa como texto. */
function inline(value: string) {
  // El código en línea se aparta con un marcador de uso privado para no aplicarle otros formatos.
  const codes: string[] = [];
  let text = escapeHtml(value).replace(/`([^`]+)`/g, (_, code: string) => `${codes.push(code) - 1}`);
  text = text
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/__([^_]+)__/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_match, label: string, href: string) => {
      const url = browsableUrl(href.replace(/&amp;/g, '&'));
      return url ? `<a href="${escapeHtml(url)}">${label}</a>` : label;
    });
  return text.replace(/(\d+)/g,(_, index: string) => `<code>${codes[Number(index)]}</code>`);
}

/** Convierte la respuesta en Markdown de SofLIA a HTML del editor para insertarla en la nota. */
export function markdownToNoteHtml(markdown: string): string {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
  const html: string[] = [];
  let paragraph: string[] = [];
  // Lista abierta; se guarda en un objeto para que el cierre desde las funciones auxiliares no confunda al compilador.
  const open: { list: { kind: 'ul' | 'ol' | 'task'; items: string[] } | null } = { list: null };
  const flushParagraph = () => { if (paragraph.length) html.push(`<p>${paragraph.map(inline).join('<br>')}</p>`); paragraph = []; };
  const flushList = () => {
    const list = open.list;
    if (!list) return;
    if (list.kind === 'task') html.push(`<ul data-type="taskList">${list.items.join('')}</ul>`);
    else html.push(`<${list.kind}>${list.items.join('')}</${list.kind}>`);
    open.list = null;
  };
  const flush = () => { flushParagraph(); flushList(); };
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    const trimmed = line.trim();
    if (trimmed.startsWith('```')) {
      flush();
      const code: string[] = [];
      for (index++; index < lines.length && !lines[index].trim().startsWith('```'); index++) code.push(lines[index]);
      html.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`);
      continue;
    }
    if (!trimmed) { flush(); continue; }
    const heading = /^(#{1,6})\s+(.*)$/.exec(trimmed);
    if (heading) { flush(); const level = heading[1].length <= 2 ? 2 : 3; html.push(`<h${level}>${inline(heading[2])}</h${level}>`); continue; }
    if (/^(-{3,}|\*{3,})$/.test(trimmed)) { flush(); html.push('<hr>'); continue; }
    if (trimmed.startsWith('>')) { flush(); html.push(`<blockquote><p>${inline(trimmed.replace(/^>\s?/, ''))}</p></blockquote>`); continue; }
    const task = /^[-*]\s+\[( |x|X)\]\s+(.*)$/.exec(trimmed);
    const bullet = /^[-*•]\s+(.*)$/.exec(trimmed);
    const ordered = /^\d+[.)]\s+(.*)$/.exec(trimmed);
    if (task || bullet || ordered) {
      flushParagraph();
      const kind = task ? 'task' : bullet ? 'ul' : 'ol';
      if (open.list?.kind !== kind) { flushList(); open.list = { kind, items: [] }; }
      const item = task
        ? `<li data-type="taskItem" data-checked="${task[1].trim() ? 'true' : 'false'}"><p>${inline(task[2])}</p></li>`
        : `<li><p>${inline((bullet ?? ordered)![1])}</p></li>`;
      open.list?.items.push(item);
      continue;
    }
    flushList();
    paragraph.push(trimmed);
  }
  flush();
  return sanitizeNoteHtml(html.join(''));
}

/** Texto plano del HTML del editor (para saber si la nota tiene contenido). */
export function noteHtmlText(html: string) {
  const template = document.createElement('template');
  template.innerHTML = html;
  return (template.content.textContent ?? '').trim();
}
