import { BundleStateSchema, createEmptyState, type BundleState } from '../domain';
import { sentences } from '../subjects/article';
import { SubjectSchema, type Subject } from '../subjects/model';

export const omitWarning =
  'Bulk material may be mixed with personal text. Keep the earlier file. Omit long passages in this export? Cancel to review or save your own shorter excerpts first.';
export async function withOmission(action: (approved: boolean) => Promise<Uint8Array>) {
  try {
    return await action(false);
  } catch (e) {
    if (e instanceof Error && e.message === omitWarning && confirm(omitWarning))
      return action(true);
    throw e;
  }
}
// Typed schemas are the boundary. Unknown fields are never copied. This last check
// handles suspicious material inside otherwise valid personal writing.
export function guardWriting(value: unknown) {
  const encoded = JSON.stringify(value);
  if (
    /(?:data:application\/pdf|JVBERi0|%PDF-|file:\/\/|\/(?:Users|home|private|Volumes)\/[^" ]+\/|[A-Za-z]:\\\\Users\\\\|\b(?:Bearer\s+|sk-(?:proj-)?)[\w.-]{12,}|(?:api[_-]?key|password)\s*[=:]\s*\S{5,})/i.test(
      encoded,
    )
  )
    throw Error(
      'Possible credentials, local path or encoded original. Remove sensitive text before exporting.',
    );
}
export function portableState(raw: BundleState, omit: boolean) {
  const s = BundleStateSchema.parse(raw);
  s.book.fileName = s.book.fileName.split(/[\\/]/).at(-1) || 'book.pdf';
  s.sourceMap = createEmptyState(s.book).sourceMap;
  if (s.reading) {
    const a = s.reading.active;
    a.pages = [];
    a.retiredThrough = a.boundary.start - 1;
    delete a.pause;
  }
  const filter = (text: string) => {
    if (
      text.length < 1600 &&
      !/^(\s*<html|\s*<!DOCTYPE|(?:source|article|ocr|attachment)\s*:)/i.test(text)
    )
      return text;
    if (!omit) throw Error(omitWarning);
    return '[Bulk material omitted from transfer]';
  };
  for (const m of s.chat) {
    if (m.parts) {
      for (const p of m.parts) if (p.kind === 'text') p.text = filter(p.text);
      m.content = m.parts
        .filter((p) => p.kind === 'text')
        .map((p) => p.text)
        .join('\n\n');
    } else m.content = filter(m.content);
  }
  guardWriting(s);
  return BundleStateSchema.parse(s);
}
export function guardArticleCopies(value: unknown, origins: Subject[], studyItems = false) {
  const articles = new Set(
    origins.flatMap((s) => s.sources.flatMap((t) => (t.text ? [t.text] : []))),
  );
  if (!articles.size) return;
  const plain = (text: string) => text.trim().replace(/\s+/g, ' ');
  const fields = new Set<string>();
  JSON.stringify(value, (_, v) => {
    if (typeof v === 'string' && !v.startsWith('data:image/')) fields.add(plain(v));
    return v;
  });
  const content = [...fields].join('\u0000');
  for (const text of articles) {
    const normalized = plain(text);
    const parts = sentences(text);
    // A single deliberate short study sentence may also be a micro-example.
    if (studyItems && text.length <= 300 && parts.length === 1) continue;
    if (
      fields.has(normalized) ||
      (normalized.length >= 12 && content.includes(normalized)) ||
      (parts.length > 1 &&
        parts.every(
          (p) =>
            fields.has(plain(p.quote)) || (p.quote.length >= 8 && content.includes(plain(p.quote))),
        ))
    )
      throw Error(
        'An article is repeated in learning records. Keep shorter excerpts before exporting.',
      );
  }
}
export function portableSubject(raw: Subject, omit: boolean) {
  const s = SubjectSchema.parse(raw);
  s.jobs = [];
  for (const t of s.sources) {
    if (t.removed) continue;
    t.detached = true;
    if (t.text) {
      const text = t.text;
      t.units = text.length;
      delete t.text;
      // A complete article is never a portable quotation, even across several selections.
      const spans: { start: number; end: number; quote?: string; locatorOnly?: true }[] = [];
      JSON.stringify(s, (_, v) => {
        if (v?.source === t.id && v.start !== undefined && v.end !== undefined) spans.push(v);
        return v;
      });
      const coversArticle = () => {
        let end = 0;
        for (const a of spans.sort((a, b) => a.start - b.start))
          if (a.quote && !text.slice(end, a.start).trim()) end = Math.max(end, a.end);
        return end > 0 && !text.slice(end).trim();
      };
      if ((text.length > 300 || sentences(text).length > 1) && coversArticle()) {
        // Card prompts and answers remain unchanged. Their automatic context may
        // duplicate an entire article. Preserve the exact version and offsets.
        const snapshots = [
          ...s.cards,
          ...s.attempts.flatMap((a) => (a.cardResult ? [a.cardResult.card] : [])),
        ];
        for (const c of snapshots)
          if (c.anchor?.source === t.id && c.origin?.startsWith('Generated from ')) {
            c.origin = c.origin.replace(/ · Evidence “[^]*”$/u, ' · Evidence on original');
          }
        const links = [
          ...s.cards.map((c) => c.anchor),
          ...s.attempts.flatMap((a) => (a.cardResult ? [a.cardResult.card.anchor, a.anchor] : [])),
        ];
        for (const a of links)
          if (a && a.source === t.id && a.quote) {
            delete a.quote;
            a.locatorOnly = true;
          }
        if (coversArticle())
          throw Error(
            'Selected passages cover an entire article. Retain shorter excerpts before exporting.',
          );
      }
    }
  }
  for (const n of s.notes)
    if (n.kind === 'sentence' && n.text.length >= 1600) {
      if (!omit) throw Error(omitWarning);
      throw Error('Shorten the long sentence before exporting.');
    }
  guardArticleCopies(s, [raw], true);
  guardWriting(s);
  return SubjectSchema.parse(s);
}
