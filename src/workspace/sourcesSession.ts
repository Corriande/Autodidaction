import { sha256 } from '../reader/hash';
import { PdfReader } from '../reader/PdfReader';
import type { BundleData } from '../domain';
import { SubjectSchema, type Subject } from '../subjects/model';
const available = new Map<string, { bytes: Uint8Array; text?: string; pages?: number }>();
export const connected = (version: string) => available.get(version);
export function disconnect(version: string) {
  if (available.delete(version) && typeof window !== 'undefined')
    window.dispatchEvent(new Event('wi:connections'));
}
export async function connectFile(
  file: File,
  versions: string[],
  replace = false,
  signal?: AbortSignal,
  subjects: Subject[] = [],
) {
  if (!/\.(pdf|txt)$/i.test(file.name) || file.size > 134217728)
    throw Error('Unsupported file. Use a PDF or UTF-8 text under 128 MiB.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const id = await sha256(bytes);
  if (!versions.includes(id))
    throw Error('Changed or unknown edition. Select the exact original or add it separately.');
  if (available.has(id) && !replace)
    throw Error('Duplicate file. The original is already connected.');
  let text: string | undefined, pages: number | undefined;
  if (/\.pdf$/i.test(file.name)) {
    const reader = await PdfReader.open(bytes, file.name);
    pages = reader.book.pageCount;
    await reader.destroy();
  } else {
    text = new TextDecoder('utf8', { fatal: true, ignoreBOM: true }).decode(bytes);
    if (text.length > 1000000) throw Error('Unsupported passage length.');
  }
  for (const s of subjects) {
    const matches = s.sources.filter((t) => t.enabled && !t.removed && t.version === id);
    if (!matches.length) continue;
    if (
      matches.some((t) =>
        t.kind === 'pdf'
          ? t.pages !== pages
          : text === undefined || (t.detached && t.units !== text.length),
      )
    )
      throw Error('The original does not match the saved locations.');
    if (
      text &&
      !SubjectSchema.safeParse({
        ...s,
        sources: s.sources.map((t) => (matches.includes(t) ? { ...t, text } : t)),
      }).success
    )
      throw Error('The saved passages differ from this file. Check the export and try again.');
  }
  signal?.throwIfAborted();
  available.set(id, { bytes, text, pages });
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('wi:connections'));
  return id;
}
export function resolveBook(b: BundleData) {
  if (!b.detached) return b;
  const match = connected(b.state.book.sha256);
  if (!match) return b;
  if (match.pages !== b.state.book.pageCount || match.bytes.length !== b.state.book.byteSize)
    throw Error('The PDF does not match the saved page or size information.');
  return { ...b, pdf: match.bytes };
}
