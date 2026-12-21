import { z } from 'zod';
import type { BundleState, TOCNode } from '../domain';
import type { ExtractionResult } from '../extraction/service';
import type { PdfReader } from '../reader/PdfReader';
import { bookIdFromHash, sha256 } from '../reader/hash';

const text = (max: number) => z.string().trim().min(1).max(max);
const page = z.number().int().positive();
// Discovery is separate from the preparation batch size. It never walks the whole PDF.
export const INSPECTION_PAGES = 3;
export const BoundarySchema = z
  .strictObject({
    id: z.string().uuid(),
    bookId: z.string().uuid(),
    title: text(1000),
    start: page,
    end: page,
    provisional: z.boolean(),
    evidence: text(1000),
    startLabel: text(80).optional(),
    endLabel: text(80).optional(),
    sourceId: text(200).optional(),
    // Adjacent units may intentionally share the final physical page.
    nextSourceId: text(200).optional(),
    nextHeading: text(300).optional(),
  })
  .refine(
    (b) =>
      b.start <= b.end &&
      !(b.nextSourceId && b.nextHeading) &&
      (!b.nextSourceId || (!!b.sourceId && b.nextSourceId !== b.sourceId)),
    'Invalid section boundary.',
  );
export type Boundary = z.infer<typeof BoundarySchema>;
type Extent = Omit<Boundary, 'bookId' | 'id' | 'startLabel' | 'endLabel'>;
type Target = { anchor: number; next?: Boundary; title?: string; range?: [number, number] };
type Read = (page: number) => Promise<ExtractionResult>;
type Unit = { node: TOCNode; start: number; end: number };
const normalized = (s: string) => s.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
const conflict = 'The table of contents has conflicting sections. Choose a PDF page range.';

async function identity(hash: string, b: Extent) {
  const parts = [
    hash,
    b.sourceId,
    b.title,
    b.start,
    b.end,
    b.provisional,
    b.nextSourceId,
    b.nextHeading,
  ];
  return bookIdFromHash(await sha256(new TextEncoder().encode(JSON.stringify(parts))));
}

/** Partition a hierarchy into child sections and the parent's intervening material.
 * A named parent is still selectable at its full extent. Page ties retain TOC order. */
function structure(toc: TOCNode[], count: number) {
  const units: Unit[] = [];
  const entries = new Map<string, { node: TOCNode; after: number }>();
  function visit(nodes: TOCNode[], parent?: TOCNode) {
    let cursor = parent?.pageStart ?? 1;
    for (const node of nodes) {
      if (
        entries.has(node.id) ||
        node.pageStart < cursor - 1 ||
        node.pageStart < (parent?.pageStart ?? 1) ||
        node.pageStart > node.pageEnd ||
        node.pageEnd > (parent?.pageEnd ?? count)
      )
        throw new Error(conflict);
      if (parent && cursor < node.pageStart)
        units.push({ node: parent, start: cursor, end: node.pageStart - 1 });
      const entry = { node, after: 0 };
      entries.set(node.id, entry);
      visit(node.children, node);
      entry.after = units.length;
      cursor = node.pageEnd + 1;
    }
    if (parent && cursor <= parent.pageEnd)
      units.push({ node: parent, start: cursor, end: parent.pageEnd });
  }
  visit(toc);
  return { units, entries };
}

function sourceLines(result: ExtractionResult): string[] {
  // An interpreted visual description by itself cannot establish a printed heading.
  if (result.method === 'vision') return [];
  const raw =
    result.method === 'ocr'
      ? result.text
          .split('\n[Embedded page text]\n')[0]
          .replace(/^\[OCR transcription [^\n]*\]\n/, '')
      : result.text;
  return raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !/^(?:page\s+)?\d+$/i.test(l));
}

const prefix =
  /^(?:(?:chapter|unit|section|part|lesson|appendix)\s+(?:[\d.]+|[ivxlcdm]+|[a-z])(?:[.:–—-]?\s+|$)|(?:\d+\.)+\d*\s+|#{1,4}\s+)/i;
function sameHeading(line: string, title: string) {
  return (
    normalized(line) === normalized(title) ||
    normalized(line.replace(prefix, '')) === normalized(title)
  );
}
function isHeading(line: string) {
  return (
    line.length <= 300 &&
    prefix.test(line) &&
    !/[.?!]$|\.{2,}/.test(line) &&
    !/\s\d+$/.test(line.replace(prefix, ''))
  );
}

async function discover(
  anchor: number,
  limit: number,
  inspect: Read,
  title?: string,
): Promise<Extent> {
  const last = Math.min(anchor + INSPECTION_PAGES - 1, limit);
  let opening: string | undefined;
  let method = '';
  for (let p = anchor; p <= last; p++) {
    const result = await inspect(p);
    const lines = sourceLines(result);
    if (/^(?:table of )?contents$|^index$/i.test(lines[0] ?? '')) break;
    for (const [i, line] of lines.entries()) {
      if (!opening && p === anchor && (title ? sameHeading(line, title) : isHeading(line))) {
        opening = line;
        method = result.method;
        continue;
      }
      if (!isHeading(line) || (opening && normalized(opening) === normalized(line))) continue;
      if (p === anchor && !opening) continue;
      const shared = i > 0;
      const end = shared ? p : p - 1;
      return {
        start: anchor,
        end,
        title: opening ?? 'Provisional reading range',
        provisional: !opening,
        evidence: opening
          ? `Heading on PDF page ${anchor} (${method}) and the next heading on page ${p} (${result.method}).`
          : `Starting heading unknown. Provisional PDF pages ${anchor}–${end} stop at a heading on page ${p}.`,
        ...(shared ? { nextHeading: line } : {}),
      };
    }
    if (title && !opening) break;
  }
  if (title && !opening)
    throw new Error('I could not locate that heading. Choose a PDF page range.');
  return {
    title: opening ?? 'Provisional reading range',
    start: anchor,
    end: last,
    provisional: true,
    evidence: `Provisional PDF pages ${anchor}–${last}. The full section boundary is unknown.`,
  };
}

export async function resolveBoundary(
  state: BundleState,
  reader: PdfReader,
  target: Target,
  read: Read,
): Promise<Boundary | undefined> {
  const { book, sourceMap } = state;
  const count = book.pageCount;
  const valid = (p: number) => Number.isInteger(p) && p >= 1 && p <= count;
  if (
    reader.book.sha256 !== book.sha256 ||
    reader.book.id !== book.id ||
    reader.book.pageCount !== count ||
    state.reader.bookId !== book.id ||
    sourceMap.bookId !== book.id ||
    sourceMap.pageCount !== count
  )
    throw new Error('The textbook or Source Map changed. Choose the section again.');
  const { range, next, title } = target;
  if (
    !valid(target.anchor) ||
    (range && (range.length !== 2 || !range.every(valid) || range[1] < range[0]))
  )
    throw new Error(`Choose PDF pages from 1 to ${count}, in order.`);
  if (
    [next, title, range].filter((x) => x !== undefined).length > 1 ||
    (title !== undefined && (!title.trim() || title.length > 1000))
  )
    throw new Error('Choose one section title, continuation, or PDF page range.');
  if (
    next &&
    (!BoundarySchema.safeParse(next).success ||
      next.bookId !== book.id ||
      !valid(next.end) ||
      next.id !== (await identity(book.sha256, next)))
  )
    throw new Error('This boundary does not match the current textbook or section.');

  async function seal(extent: Extent) {
    const labels = await reader.doc.getPageLabels().catch(() => null);
    const label = (p: number) => {
      const value = labels?.[p - 1]?.trim();
      return value && value.length <= 80 && !/\p{Cc}/u.test(value) ? value : undefined;
    };
    return BoundarySchema.parse({
      ...extent,
      id: await identity(book.sha256, extent),
      bookId: book.id,
      startLabel: label(extent.start),
      endLabel: label(extent.end),
    });
  }
  if (range)
    return seal({
      title: `PDF pages ${range[0]}–${range[1]}`,
      start: range[0],
      end: range[1],
      provisional: false,
      evidence: 'Learner-selected physical PDF page range.',
    });
  const anchor = next ? next.end + (next.nextSourceId || next.nextHeading ? 0 : 1) : target.anchor;
  if (anchor > count) return undefined;
  const { units, entries } = structure(sourceMap.toc, count);
  const inspect: Read = async (p) => {
    const result = await read(p);
    if (result.bookId !== book.id || result.page !== p || result.assetId || result.region)
      throw new Error('Extraction does not match this textbook page.');
    return result;
  };
  const nearby = (heading?: string) => {
    const following = units.find((u) => u.start > anchor);
    return discover(anchor, following ? following.start - 1 : count, inspect, heading);
  };
  if (next?.nextHeading) return seal(await nearby(next.nextHeading));
  let selected: Unit | undefined;
  let after = 0;
  if (title) {
    const found = [...entries.values()].filter(
      (entry) => normalized(entry.node.title) === normalized(title),
    );
    if (found.length > 1)
      throw new Error('That heading occurs more than once. Choose a PDF page range.');
    if (found.length) {
      const { node } = found[0];
      selected = { node, start: node.pageStart, end: node.pageEnd };
      after = found[0].after;
    }
  } else {
    const index = units.findIndex(
      ({ node, start, end }) =>
        start <= anchor && anchor <= end && (!next?.nextSourceId || node.id === next.nextSourceId),
    );
    selected = units[index];
    after = index + 1;
    if (!selected && next?.nextSourceId) throw new Error(conflict);
  }
  if (!selected) return seal(await nearby(title));
  const { node } = selected;
  const start = next ? Math.max(anchor, selected.start) : selected.start;
  let { end } = selected;
  const following = units[after];
  if (following && following.start === end + 1 && sourceMap.provenance === 'embedded-outline') {
    // PDF.js bookmarks give starts only. Preserve any text above the following heading.
    const lines = sourceLines(await inspect(following.start));
    if (lines.findIndex((l) => sameHeading(l, following.node.title)) > 0) end = following.start;
  }
  const shared = following?.start === end;
  return seal({
    title: node.title,
    sourceId: node.id,
    start,
    end,
    provisional: false,
    evidence: `Source Map · ${sourceMap.provenance.slice(0, 150)} · PDF pages ${start}–${end}.${shared ? ' Final page shared with the following heading.' : ''}`,
    ...(shared ? { nextSourceId: following.node.id } : {}),
  });
}

export { identity as boundaryIdentity };
