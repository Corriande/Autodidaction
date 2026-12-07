import { afterEach, describe, expect, it, vi } from 'vitest';
import { PDFDocument, PDFName, PDFString } from 'pdf-lib';
import {
  attachPreparedSourceMap,
  fromEmbeddedOutline,
  getPagesForIndexTerm,
  getSectionForPage,
  getSourceMap,
  getTOCNeighborhood,
  getTOCNode,
  lookupIndexTerm,
} from '../src/source/sourceMap';
import preparedMap from '../autodidaction_dev_harness/harness/fixtures/basic-book/expected-source-map.json';
import { newId, SourceMapSchema } from '../src/domain';
import { sampleBundle } from './sampleBundle';
import { PdfReader } from '../src/reader/PdfReader';
import { WorkingRepository } from '../src/persistence/WorkingRepository';
import { deleteDatabase } from '../src/persistence/database';
import { exportBundle, importBundle } from '../src/bundle/bundle';

const names: string[] = [],
  readers: PdfReader[] = [];
afterEach(async () => {
  for (const name of names.splice(0)) await deleteDatabase(name);
  for (const reader of readers.splice(0)) await reader.destroy();
});
const map = SourceMapSchema.parse(preparedMap);

describe('lightweight source structure', () => {
  it('normalizes exact and partial lexical lookup, including nested entries', () => {
    expect(getPagesForIndexTerm(map, '  LINEAR INDEPENDENCE  ')).toEqual([6, 7, 9]);
    expect(getPagesForIndexTerm(map, 'span')).toEqual([5]);
    expect(lookupIndexTerm(map, 'linear').map((entry) => entry.term)).toEqual([
      'linear combinations',
      'linear independence',
    ]);
    expect(lookupIndexTerm(map, 'independ', 'exact')).toEqual([]);
    expect(lookupIndexTerm(map, 'independ').map((entry) => entry.term)).toEqual([
      'linear independence',
    ]);
    expect(lookupIndexTerm(map, '  ')).toEqual([]);
    const nested = structuredClone(map);
    nested.index[0].subentries = [{ id: 'nested', term: 'Nonzero coefficients', pages: [6, 7] }];
    expect(getPagesForIndexTerm(nested, 'coefficients', 'partial')).toEqual([6, 7]);
  });

  it('returns the most specific nested section and bounded neighboring context', () => {
    expect(getSectionForPage(map, 6)?.title).toBe('Linear Independence');
    expect(getSectionForPage(map, 7)?.title).toBe('A Dependent Pair');
    expect(getTOCNode(map, 'sec-dependent-pair')?.pageStart).toBe(7);
    expect(getTOCNode(map, 'missing')).toBeUndefined();
    expect(getTOCNeighborhood(map, 6).map((node) => node.title)).toEqual([
      'Span',
      'Linear Independence',
      'Geometric Interpretation',
    ]);
    expect(getTOCNeighborhood(map, 7).map((node) => node.title)).toEqual([
      'Linear Independence',
      'A Dependent Pair',
    ]);
    expect(getTOCNeighborhood(map, 6).every((node) => node.children.length === 0)).toBe(true);
    expect(getSectionForPage(map, 1)).toBeUndefined();
    expect(getSectionForPage(map, 11)).toBeUndefined();
  });

  it('attaches prepared identifiers to the verified book and rejects identity/page drift', async () => {
    const data = await sampleBundle(false),
      original = structuredClone(preparedMap);
    const attached = attachPreparedSourceMap(original, data.state.book);
    expect(attached.bookId).toBe(data.state.book.id);
    expect(attached.provenance).toBe('prepared-fixture');
    expect(original.bookId).toBe('basic-book');
    expect(() => attachPreparedSourceMap({ ...original, pageCount: 11 }, data.state.book)).toThrow(
      'page count',
    );
    expect(() =>
      attachPreparedSourceMap(
        { ...original, metadata: { ...original.metadata, title: 'Another textbook' } },
        data.state.book,
      ),
    ).toThrow('different textbook');
    expect(() =>
      attachPreparedSourceMap(
        { ...original, metadata: { ...original.metadata, author: 'Another author' } },
        data.state.book,
      ),
    ).toThrow('author');
  });

  it('derives nested structure from real PDF outlines, resolving named destinations without page scanning', async () => {
    const pdf = await PDFDocument.create();
    pdf.setTitle('Outlined book');
    const pages = [pdf.addPage(), pdf.addPage(), pdf.addPage()];
    const context = pdf.context;
    const outlines = context.obj({ Type: 'Outlines', Count: 3 });
    const outlinesRef = context.register(outlines);
    const first = context.obj({
      Title: PDFString.of('First section'),
      Parent: outlinesRef,
      Dest: [pages[0].ref, PDFName.of('Fit')],
      Count: 1,
    });
    const firstRef = context.register(first);
    const child = context.obj({
      Title: PDFString.of('Nested explanation'),
      Parent: firstRef,
      Dest: PDFString.of('nested-target'),
    });
    const childRef = context.register(child);
    const second = context.obj({
      Title: PDFString.of('Last section'),
      Parent: outlinesRef,
      Dest: [pages[2].ref, PDFName.of('Fit')],
      Prev: firstRef,
    });
    const secondRef = context.register(second);
    first.set(PDFName.of('Next'), secondRef);
    first.set(PDFName.of('First'), childRef);
    first.set(PDFName.of('Last'), childRef);
    outlines.set(PDFName.of('First'), firstRef);
    outlines.set(PDFName.of('Last'), secondRef);
    pdf.catalog.set(PDFName.of('Outlines'), outlinesRef);
    pdf.catalog.set(
      PDFName.of('Dests'),
      context.obj({ 'nested-target': [pages[1].ref, PDFName.of('Fit')] }),
    );
    const reader = await PdfReader.open(await pdf.save(), 'outline.pdf');
    readers.push(reader);
    const scanned = vi.spyOn(reader.doc, 'getPage');
    const actual = (await fromEmbeddedOutline(reader))!;
    expect(actual.provenance).toBe('embedded-outline');
    expect(actual.bookId).toBe(reader.book.id);
    expect(actual.toc).toEqual([
      {
        id: 'outline-1',
        title: 'First section',
        pageStart: 1,
        pageEnd: 2,
        children: [
          {
            id: 'outline-1-1',
            title: 'Nested explanation',
            pageStart: 2,
            pageEnd: 2,
            children: [],
          },
        ],
      },
      { id: 'outline-2', title: 'Last section', pageStart: 3, pageEnd: 3, children: [] },
    ]);
    expect(scanned).not.toHaveBeenCalled();
    expect(actual.index).toEqual([]);
    const fixture = await sampleBundle(false);
    const noOutline = await PdfReader.open(fixture.pdf, 'fixture.pdf');
    readers.push(noOutline);
    expect(await fromEmbeddedOutline(noOutline)).toBeUndefined();
  });

  it('restores prepared structure and exact lookup after both persistence and bundle destruction/import', async () => {
    const data = await sampleBundle(false);
    data.state.sourceMap = attachPreparedSourceMap(preparedMap, data.state.book);
    const name = `source-map-${newId()}`;
    names.push(name);
    const repo = new WorkingRepository(name);
    await repo.save(data);
    expect(getSourceMap((await new WorkingRepository(name).load())!.state)).toEqual(
      data.state.sourceMap,
    );
    const bytes = await exportBundle((await repo.load())!);
    await repo.clearAllWorkingState();
    expect(await repo.load()).toBeUndefined();
    await repo.save(await importBundle(bytes));
    const restored = getSourceMap((await repo.load())!.state);
    expect(restored).toEqual(data.state.sourceMap);
    expect(getPagesForIndexTerm(restored, 'linear independence')).toEqual([6, 7, 9]);
    expect(getSectionForPage(restored, 7)?.title).toBe('A Dependent Pair');
  });
});
