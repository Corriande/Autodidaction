import { afterEach, expect, it, vi } from 'vitest';
import type { TOCNode } from '../src/domain';
import type { ExtractionResult } from '../src/extraction/service';
import { PdfReader } from '../src/reader/PdfReader';
import { BoundarySchema, INSPECTION_PAGES, resolveBoundary } from '../src/reading/boundary';
import { FIXED_TIME, sampleBundle } from './sampleBundle';

const readers: PdfReader[] = [];
afterEach(async () => {
  for (const reader of readers.splice(0)) await reader.destroy();
});
const node = (
  id: string,
  title: string,
  pageStart: number,
  pageEnd: number,
  children: TOCNode[] = [],
): TOCNode => ({ id, title, pageStart, pageEnd, children });
async function setup(toc?: TOCNode[], pages?: Record<number, string>) {
  const { state, pdf } = await sampleBundle();
  const reader = await PdfReader.open(pdf, state.book.fileName);
  readers.push(reader);
  if (toc) state.sourceMap.toc = toc;
  const read = vi.fn(async (page: number): Promise<ExtractionResult> => ({
    bookId: state.book.id,
    page,
    at: FIXED_TIME,
    version: 1,
    method: 'embedded',
    status: 'ready',
    fidelity: 'PDF text',
    text: pages ? (pages[page] ?? 'Continuation of the text.') : await reader.getText(page),
  }));
  const resolve = (target: Parameters<typeof resolveBoundary>[2]) =>
    resolveBoundary(state, reader, target, read);
  return { state, reader, read, resolve };
}

it('finds a nested subsection on its first and middle pages, preserves the parent intro and honors the full parent on request', async () => {
  const { resolve, read, reader } = await setup([
    node('chapter', 'Geometry', 1, 9, [
      node('vectors', 'Vectors', 3, 7, [node('span', 'Span', 4, 6)]),
      node('bases', 'Bases', 8, 9),
    ]),
    node('index', 'Index', 10, 10),
  ]);
  vi.spyOn(reader.doc, 'getPageLabels').mockResolvedValue([
    'i',
    'ii',
    '1',
    '2',
    '3',
    '4',
    '5',
    '6',
    '7',
    '8',
  ]);
  const initial = await resolve({ anchor: 1 });
  expect(initial).toMatchObject({
    title: 'Geometry',
    start: 1,
    end: 2,
    startLabel: 'i',
    endLabel: 'ii',
    provisional: false,
  });
  const vectors = await resolve({ anchor: 10, next: initial });
  expect(vectors).toMatchObject({ title: 'Vectors', start: 3, end: 3 });
  const span = await resolve({ anchor: 4 });
  expect(span).toMatchObject({ title: 'Span', start: 4, end: 6, startLabel: '2', endLabel: '4' });
  expect(await resolve({ anchor: 5 })).toEqual(span);
  expect(await resolve({ anchor: 3, next: vectors })).toEqual(span);
  const tail = await resolve({ anchor: 10, next: span });
  expect(tail).toMatchObject({ title: 'Vectors', start: 7, end: 7 });
  expect(tail?.id).not.toBe(vectors?.id);
  const entire = await resolve({ anchor: 8, title: '  GEOMETRY  ' });
  expect(entire).toMatchObject({ title: 'Geometry', start: 1, end: 9 });
  const index = await resolve({ anchor: 9, next: entire });
  expect(index).toMatchObject({ title: 'Index', start: 10, end: 10 });
  expect(await resolve({ anchor: 10, next: index })).toBeUndefined();
  expect(read).not.toHaveBeenCalled();
});

it('keeps all same-page TOC neighbors distinct, including a shared final page', async () => {
  const { resolve } = await setup([
    node('a', 'Left', 3, 10),
    node('b', 'Middle', 10, 10),
    node('c', 'Right', 10, 10),
  ]);
  const first = await resolve({ anchor: 7 });
  const middle = await resolve({ anchor: 1, next: first });
  const last = await resolve({ anchor: 1, next: middle });
  expect([first, middle, last].map((b) => [b?.title, b?.start, b?.end])).toEqual([
    ['Left', 3, 10],
    ['Middle', 10, 10],
    ['Right', 10, 10],
  ]);
  expect(new Set([first?.id, middle?.id, last?.id]).size).toBe(3);
  expect(await resolve({ anchor: 10, title: 'Middle' })).toEqual(middle);
  expect(await resolve({ anchor: 1, next: last })).toBeUndefined();
});

it('corrects a bookmark-derived end when text precedes a following heading', async () => {
  const { state, resolve, read } = await setup(
    [node('a', 'Vectors', 3, 4), node('b', 'Bases', 5, 9)],
    { 5: 'End of the vector example.\n2. Bases\nFirst paragraph.' },
  );
  state.sourceMap.provenance = 'embedded-outline';
  const first = await resolve({ anchor: 3 });
  expect(first).toMatchObject({ start: 3, end: 5, nextSourceId: 'b' });
  expect(await resolve({ anchor: 5, next: first })).toMatchObject({
    title: 'Bases',
    start: 5,
    end: 9,
  });
  expect(read.mock.calls).toEqual([[5]]);
});

it('asks for clarification on overlapping ranges and repeated titles, while a valid explicit range still wins', async () => {
  const { resolve, state, read } = await setup([
    node('a', 'Review', 1, 6),
    node('b', 'Review', 4, 9),
  ]);
  await expect(resolve({ anchor: 4 })).rejects.toThrow('conflicting');
  const range = await resolve({ anchor: 9, range: [1, 4] });
  expect(range).toMatchObject({ start: 1, end: 4, provisional: false });
  state.sourceMap.toc[0].pageEnd = 3;
  await expect(resolve({ anchor: 1, title: 'Review' })).rejects.toThrow('more than once');
  expect(await resolve({ anchor: 1, next: range })).toMatchObject({ start: 5, end: 9 });
  expect(read).not.toHaveBeenCalled();
});

it('uses actual numbered source headings in a sparse map and never treats the index as section evidence', async () => {
  const { resolve, read } = await setup([]);
  const current = await resolve({ anchor: 6 });
  expect(current).toMatchObject({
    title: '4. Linear Independence',
    start: 6,
    end: 6,
    provisional: false,
  });
  expect(read.mock.calls).toEqual([[6], [7]]);
  expect(await resolve({ anchor: 8, next: current })).toMatchObject({
    title: '4.1 A Dependent Pair',
    start: 7,
    end: 7,
  });
  await expect(resolve({ anchor: 8, title: 'Invented chapter' })).rejects.toThrow('locate');
});

it('retains both heading anchors for a shared page with no TOC', async () => {
  const { resolve, read } = await setup([], {
    4: 'Section 1: Lengths\nFirst paragraph.\nSection 2: Angles\nSecond paragraph.',
    5: 'Section 3: Arcs\nAnother paragraph.',
  });
  const first = await resolve({ anchor: 4 });
  expect(first).toMatchObject({
    title: 'Section 1: Lengths',
    start: 4,
    end: 4,
    nextHeading: 'Section 2: Angles',
    provisional: false,
  });
  const second = await resolve({ anchor: 4, next: first });
  expect(second).toMatchObject({
    title: 'Section 2: Angles',
    start: 4,
    end: 4,
    provisional: false,
  });
  expect(second?.id).not.toEqual(first?.id);
  expect(read.mock.calls).toEqual([[4], [4], [5]]);
});

it('bounds uncertain discovery to three inspected pages and labels the interval as provisional, including at book end', async () => {
  const { resolve, read } = await setup([], {});
  const unknown = await resolve({ anchor: 3 });
  expect(unknown).toMatchObject({ start: 3, end: 5, provisional: true });
  expect(unknown?.evidence).toMatch(/unknown/);
  expect(read).toHaveBeenCalledTimes(INSPECTION_PAGES);
  expect(read.mock.calls).toEqual([[3], [4], [5]]);
  expect(await resolve({ anchor: 3, next: unknown })).toMatchObject({
    start: 6,
    end: 8,
    provisional: true,
  });
  const final = await resolve({ anchor: 10 });
  expect(final).toMatchObject({ start: 10, end: 10, provisional: true });
  expect(await resolve({ anchor: 10, next: final })).toBeUndefined();
});

it('rejects mismatched, invented or out-of-book references before reading source material', async () => {
  const { resolve, read, state } = await setup();
  const actual = (await resolve({ anchor: 4 }))!;
  for (const range of [
    [0, 2],
    [9, 3],
    [3, 11],
    [1.5, 3],
  ] as [number, number][]) {
    await expect(resolve({ anchor: 1, range })).rejects.toThrow('PDF pages');
  }
  expect(BoundarySchema.safeParse({ ...actual, start: 9, end: 4 }).success).toBe(false);
  await expect(resolve({ anchor: 0 })).rejects.toThrow('PDF pages');
  await expect(resolve({ anchor: 3, next: { ...actual, title: 'Invented' } })).rejects.toThrow(
    'does not match',
  );
  await expect(resolve({ anchor: 3, next: actual, range: [3, 4] })).rejects.toThrow('Choose one');
  state.book.sha256 = 'f'.repeat(64);
  await expect(resolve({ anchor: 3 })).rejects.toThrow('changed');
  expect(read).not.toHaveBeenCalled();
});

it('does not elevate a visual description to a verified heading or accept a different source page', async () => {
  const { resolve, read } = await setup([], {
    3: 'Section 1: An invented heading\nSection 2: Another guess',
  });
  const source = await read(3);
  read.mockResolvedValueOnce({ ...source, method: 'vision' });
  expect(await resolve({ anchor: 3 })).toMatchObject({
    provisional: true,
    title: 'Provisional reading range',
  });
  read.mockResolvedValueOnce({ ...source, page: 4 });
  await expect(resolve({ anchor: 3 })).rejects.toThrow('does not match');
});
