import fs from 'node:fs/promises';
import path from 'node:path';
import { TextDecoder } from 'node:util';
import { canEditArtifact, VIEWER_LIMITS, type ViewerFile } from '../../src/shared/artifact-viewer';

const utf8 = new TextDecoder('utf-8', { fatal: true });
const bom = Buffer.from([0xef, 0xbb, 0xbf]);
const invalidText = (text: string) => text.includes('\u0000') || /[\uD800-\uDFFF]/u.test(text);

export function editableSource(file: ViewerFile, buffer: Buffer): string {
  if (!canEditArtifact(file.extension)) throw new Error('Este formato se abre en modo lectura.');
  if (buffer.length > VIEWER_LIMITS.textChars * 4 + bom.length) throw new Error('El archivo supera el límite de edición.');
  let source: string;
  try { source = utf8.decode(buffer); } catch { throw new Error('El editor requiere texto UTF-8 válido.'); }
  if (invalidText(source)) throw new Error('El editor requiere texto UTF-8 válido.');
  if (source.length > VIEWER_LIMITS.textChars) throw new Error('El archivo supera el límite de edición.');
  return source;
}

export function editedBytes(file: ViewerFile, original: Buffer, text: string): Buffer {
  const source = editableSource(file, original);
  if (text.length > VIEWER_LIMITS.textChars) throw new Error('El archivo supera el límite de edición.');
  if (invalidText(text)) throw new Error('El editor requiere texto UTF-8 válido.');
  if (file.extension === 'json') {
    try { JSON.parse(text); } catch { throw new Error('Corrige el JSON antes de guardar.'); }
  }
  const newline = source.match(/\r\n|\n|\r/)?.[0] ?? '\n';
  const encoded = Buffer.from(text.replace(/\r\n|\n|\r/g, newline));
  return original.subarray(0, bom.length).equals(bom) ? Buffer.concat([bom, encoded]) : encoded;
}

export function editedPdfBytes(file: ViewerFile, original: Buffer, pdf: Uint8Array): Buffer {
  if (file.extension !== 'pdf') throw new Error('Este formato no admite anotaciones PDF.');
  if (pdf.byteLength > VIEWER_LIMITS.fileBytes) throw new Error('El archivo supera el límite de 20 MB.');
  const bytes = Buffer.from(pdf);
  const tail = bytes.subarray(Math.max(original.length, bytes.length - 1024)).toString('latin1');
  const offset = Number(/startxref\s+(\d+)\s+%%EOF\s*$/.exec(tail)?.[1]);
  const xref = bytes.subarray(offset, offset + 32).toString('latin1');
  if (!bytes.subarray(0, original.length).equals(original) || !original.subarray(0, 1024).includes('%PDF-')
    || !Number.isSafeInteger(offset) || offset < original.length || offset >= bytes.length
    || !/^(?:xref\s|\d+\s+\d+\s+obj\b)/.test(xref)) {
    throw new Error('El PDF editado no es una revisión válida del archivo original.');
  }
  return bytes;
}

export async function publishEditedCopy(destination: string, extension: string, bytes: Buffer, guard: () => Promise<unknown>): Promise<string> {
  if (path.extname(destination).toLowerCase() !== '.' + extension) throw new Error('Conserva la extensión .' + extension + ' al guardar.');
  const parent = await fs.realpath(path.dirname(destination));
  const target = path.join(parent, path.basename(destination));
  const staging = await fs.mkdtemp(path.join(parent, '.soflia-edicion-'));
  const temporary = path.join(staging, 'contenido');
  try {
    await fs.writeFile(temporary, bytes, { flag: 'wx', mode: 0o600, flush: true });
    await guard();
    // El enlace publica los bytes completos y falla si el destino ya existe.
    await fs.link(temporary, target);
    return target;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') throw Object.assign(new Error('Ya existe un archivo con ese nombre. Elige otro para guardar la copia.'), { cause: error });
    if (['ENOTSUP', 'EOPNOTSUPP', 'EXDEV', 'EPERM'].includes((error as NodeJS.ErrnoException).code ?? '')) throw Object.assign(new Error('Elige otra carpeta para guardar la copia.'), { cause: error });
    throw error;
  } finally {
    // Tras publicar, un error de limpieza no convierte el guardado en un fallo.
    await fs.unlink(temporary).catch(() => undefined);
    await fs.rmdir(staging).catch(() => undefined);
  }
}
