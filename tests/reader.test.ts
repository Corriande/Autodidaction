import { readFile } from 'node:fs/promises';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PdfReader } from '../src/reader/PdfReader';
import { bookIdFromHash, sha256 } from '../src/reader/hash';
import {
  clampPage,
  navigateReader,
  normalizedToPage,
  pageToNormalized,
  rectangleFromDrag,
  screenToNormalized,
  setReaderZoom,
} from '../src/reader/coordinates';
import { IdSchema, type ReaderState } from '../src/domain';
import expectedText from '../autodidaction_dev_harness/harness/fixtures/basic-book/expected-page-text.json';
import expectedMetadata from '../autodidaction_dev_harness/harness/fixtures/basic-book/expected-metadata.json';

const readers: PdfReader[] = [];
const open = async () => {
  const bytes = new Uint8Array(
    await readFile('autodidaction_dev_harness/harness/fixtures/basic-book/fixture.pdf'),
  );
  const reader = await PdfReader.open(bytes, 'fixture.pdf');
  readers.push(reader);
  return reader;
};
afterEach(async () => {
  for (const reader of readers.splice(0)) await reader.destroy();
});

describe('real PDF.js reader', () => {
  it('opens the canonical PDF with stable identity and exact original bytes', async () => {
    const reader = await open();
    expect(reader.book.pageCount).toBe(10);
    expect(reader.book.title).toBe(expectedMetadata.title);
    expect(reader.book.sha256).toBe(expectedMetadata.sha256);
    expect(reader.book.byteSize).toBe(expectedMetadata.byteSize);
    expect(await sha256(reader.bytes)).toBe(reader.book.sha256);
    expect(IdSchema.safeParse(reader.book.id).success).toBe(true);
    const renamed = await PdfReader.open(reader.bytes, 'renamed.pdf');
    readers.push(renamed);
    expect(renamed.book.id).toBe(reader.book.id);
    expect(renamed.bytes).toEqual(reader.bytes);
  });

  it('extracts known fixture text, bounds pages, and builds only requested page context', async () => {
    const reader = await open();
    const pageCalls = vi.spyOn(reader.doc, 'getPage');
    const context = await reader.pageContext(6, { selectedText: 'linearly independent' });
    expect(pageCalls.mock.calls).toEqual([[6]]);
    expect(context.image).toBeUndefined();
    expect(context.selectedText).toBe('linearly independent');
    for (const fragment of expectedText['6']) expect(context.text).toContain(fragment);
    const cached = await reader.getText(6);
    expect(cached).toBe(context.text);
    expect(pageCalls).toHaveBeenCalledTimes(1);
    for (const [page, fragments] of Object.entries(expectedText)) {
      const normalized = (await reader.getText(Number(page))).replace(/\s+/g, ' ');
      for (const fragment of fragments) expect(normalized).toContain(fragment);
    }
    for (const page of [0, -1, 11, 1.5]) expect(() => reader.getPage(page)).toThrow('Page must');
  });

  it('tears down old documents and fails invalid PDFs without damaging another reader', async () => {
    const first = await open();
    const second = await open();
    await first.destroy();
    expect(() => first.getPage(1)).toThrow('closed');
    expect(await second.getText(6)).toContain('linearly independent');
    await expect(PdfReader.open(new Uint8Array(), 'empty.pdf')).rejects.toThrow('empty');
    await expect(
      PdfReader.open(new TextEncoder().encode('this is not a PDF'), 'broken.pdf'),
    ).rejects.toThrow('Unable to open');
    expect(await second.getText(4)).toContain('linear combination');
  });
});

describe('reader state and normalized coordinates', () => {
  const state: ReaderState = {
    bookId: bookIdFromHash('a'.repeat(64)),
    pageNumber: 1,
    zoom: 1,
    lastOpenedAt: '2026-01-15T12:00:00.000Z',
  };
  it('bounds navigation and zoom without mutating serializable reader state', () => {
    expect(clampPage(-3, 10)).toBe(1);
    expect(clampPage(20, 10)).toBe(10);
    expect(navigateReader(state, 6, 10).pageNumber).toBe(6);
    expect(setReaderZoom(state, 10).zoom).toBe(4);
    expect(setReaderZoom(state, 0.01).zoom).toBe(0.25);
    expect(state).toMatchObject({ pageNumber: 1, zoom: 1 });
    expect(() => clampPage(NaN, 10)).toThrow();
    expect(() => setReaderZoom(state, Infinity)).toThrow();
  });
  it('round-trips regions across zoom, DPR, and viewport offsets', () => {
    const region = { x: 0.245098, y: 0.186869, width: 0.509804, height: 0.156566 };
    for (const scale of [0.4, 1, 1.5, 2, 3]) {
      const width = 612 * scale,
        height = 792 * scale;
      const local = normalizedToPage(region, width, height);
      const restored = pageToNormalized(local, width, height);
      for (const key of ['x', 'y', 'width', 'height'] as const)
        expect(restored[key]).toBeCloseTo(region[key], 10);
      const screen = screenToNormalized(
        { x: 47 + local.x, y: 81 + local.y },
        { left: 47, top: 81, width, height },
      );
      expect(screen.x).toBeCloseTo(region.x, 10);
      expect(screen.y).toBeCloseTo(region.y, 10);
    }
  });
  it('supports reverse drags, clips endpoints, and rejects tiny/outside gestures', () => {
    const bounds = { left: 10, top: 20, width: 100, height: 200 };
    expect(rectangleFromDrag({ x: 90, y: 180 }, { x: 30, y: 60 }, bounds)).toEqual({
      x: 0.2,
      y: 0.2,
      width: 0.6000000000000001,
      height: 0.6000000000000001,
    });
    expect(rectangleFromDrag({ x: 60, y: 120 }, { x: 500, y: 500 }, bounds)).toEqual({
      x: 0.5,
      y: 0.5,
      width: 0.5,
      height: 0.5,
    });
    expect(rectangleFromDrag({ x: 60, y: 120 }, { x: 60.01, y: 120.01 }, bounds)).toBeNull();
    expect(rectangleFromDrag({ x: 0, y: 0 }, { x: 60, y: 120 }, bounds)).toBeNull();
    expect(() => screenToNormalized({ x: 0, y: 0 }, { ...bounds, width: 0 })).toThrow();
  });
});
