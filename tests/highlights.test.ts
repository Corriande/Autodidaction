import { afterEach, describe, expect, it, vi } from 'vitest';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { Environment } from '../src/app/Environment';
import { HighlightRepository } from '../src/learning/HighlightRepository';
import { createHighlightCrop, extractRegionText, type CanvasFactory } from '../src/reader/crop';
import { WorkingRepository } from '../src/persistence/WorkingRepository';
import { deleteDatabase } from '../src/persistence/database';
import { exportBundle, importBundle } from '../src/bundle/bundle';
import { buildTutorRequest } from '../src/tutor/context';
import { MockTutorProvider } from '../src/tutor/MockTutorProvider';
import { newId, type Region } from '../src/domain';
import { FIXED_TIME, sampleBundle } from './sampleBundle';
import regions from '../phase2_harness/harness/fixtures/basic-book/highlight-regions.json';

const nativeCanvas: CanvasFactory = () => createCanvas(1, 1) as unknown as HTMLCanvasElement;
const names: string[] = [],
  environments: Environment[] = [];
async function setup() {
  const name = `highlights-${newId()}`;
  names.push(name);
  const env = new Environment(new WorkingRepository(name));
  environments.push(env);
  const data = await sampleBundle(false);
  data.state.reader.pageNumber = 6;
  await env.replace(data);
  return {
    env,
    reader: env.getSnapshot().reader!,
    repository: new HighlightRepository(env, () => FIXED_TIME, nativeCanvas),
  };
}
afterEach(async () => {
  for (const env of environments.splice(0)) await env.getSnapshot().reader?.destroy();
  for (const name of names.splice(0)) await deleteDatabase(name);
});

describe('canonical original visual highlight crops', () => {
  it('renders actual Page6 equation pixels at2x and extracts only intersecting Page4 definition text', async () => {
    const { reader } = await setup();
    const crop = await createHighlightCrop(reader, 6, regions.visualHighlight.region, nativeCanvas);
    const image = await loadImage(Buffer.from(crop.bytes));
    expect(image.width).toBe(Math.ceil(612 * 2 * regions.visualHighlight.region.width));
    expect(image.height).toBe(Math.ceil(792 * 2 * regions.visualHighlight.region.height));
    const inspect = createCanvas(image.width, image.height),
      context = inspect.getContext('2d');
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, image.width, image.height).data;
    let ink = 0;
    for (let offset = 0; offset < pixels.length; offset += 4)
      if (pixels[offset] < 150 && pixels[offset + 3] > 200) ink++;
    expect(ink).toBeGreaterThan(1500);
    expect(crop.extractedText).toContain('a = 0 and b = 0');
    expect(crop.extractedText).not.toContain('Dependent example');
    const text = await extractRegionText(reader, 4, regions.textHighlight.region);
    for (const fragment of regions.textHighlight.expectedTextFragments)
      expect(text).toContain(fragment);
    expect(text).not.toContain('2. Linear Combinations');
  });

  it('preserves diagram crops with no extracted text and survives optional extraction failure', async () => {
    const { reader } = await setup();
    const diagram: Region = { x: 0.22, y: 0.49, width: 0.19, height: 0.2 };
    const crop = await createHighlightCrop(reader, 8, diagram, nativeCanvas);
    expect(crop.extractedText).toBe('');
    expect(crop.bytes.byteLength).toBeGreaterThan(200);
    const page = await reader.getPage(8);
    const extraction = vi
      .spyOn(page, 'getTextContent')
      .mockRejectedValueOnce(new Error('Text unavailable'));
    const withoutText = await createHighlightCrop(reader, 8, diagram, nativeCanvas);
    extraction.mockRestore();
    expect(withoutText.extractedText).toBe('');
    expect(withoutText.bytes).toEqual(crop.bytes);
  });

  it('previews without writing and saves exactly one approved crop with its note', async () => {
    const { env, reader, repository } = await setup();
    const draft = await repository.prepare(6, regions.visualHighlight.region, reader);
    expect((await env.repository.load())!.assets).toEqual({});
    expect(repository.list()).toEqual([]);
    const expected = draft.preview.slice();
    draft.preview.fill(0);
    const saved = await draft.save('Look again here.');
    await expect(draft.save('Another note')).rejects.toThrow('already saved');
    const restored = (await env.repository.load())!;
    expect(restored.state.highlights).toEqual([saved]);
    expect(saved.userNote).toBe('Look again here.');
    expect(restored.assets[saved.assetId]).toEqual(expected);
  });

  it('rejects an old preview after replacing state even for the same PDF', async () => {
    const { env, reader, repository } = await setup();
    const draft = await repository.prepare(6, regions.visualHighlight.region, reader);
    await env.replace(await sampleBundle(false));
    await expect(draft.save()).rejects.toThrow('textbook changed');
    expect(repository.list()).toEqual([]);
    expect((await env.repository.load())!.assets).toEqual({});
  });

  it('creates binary+metadata atomically, edits secondary fields only, and sends the selected original crop', async () => {
    const { env, reader, repository } = await setup();
    const highlight = await repository.create(6, regions.visualHighlight.region, reader);
    expect(repository.get(highlight.id)).toEqual(highlight);
    expect(repository.getHighlightsForPage(6)).toEqual([highlight]);
    expect(repository.getHighlightsForPage(4)).toEqual([]);
    expect(highlight.aiDescription).toBeUndefined();
    const original = new Uint8Array(env.getSnapshot().data!.assets[highlight.assetId]);
    const edited = await repository.update(highlight.id, {
      userNote: regions.visualHighlight.canonicalUserNote,
    });
    expect(edited.id).toBe(highlight.id);
    expect(edited.createdAt).toBe(highlight.createdAt);
    expect(edited.region).toEqual(highlight.region);
    expect(edited.assetId).toBe(highlight.assetId);
    const request = await buildTutorRequest({
      data: env.getSnapshot().data!,
      reader,
      userMessage: 'Why is this step necessary?',
      highlightId: highlight.id,
    });
    expect(request.selectedHighlights![0].highlight.userNote).toBe(
      regions.visualHighlight.canonicalUserNote,
    );
    expect(
      new Uint8Array(Buffer.from(request.selectedHighlights![0].image.split(',')[1], 'base64')),
    ).toEqual(original);
    const mock = new MockTutorProvider();
    const description = await mock.respond({ ...request, purpose: 'highlight-description' });
    await repository.update(highlight.id, { aiDescription: description.message });
    expect(repository.get(highlight.id)!.aiDescription).toContain('AI-derived');
    mock.failNextRequest();
    await expect(mock.respond({ ...request, purpose: 'highlight-description' })).rejects.toThrow();
    expect(env.getSnapshot().data!.assets[highlight.assetId]).toEqual(original);
    expect((await env.repository.load())!.assets[highlight.assetId]).toEqual(original);
  });

  it('restores exact crop bytes and normalized metadata after refresh and bundle-only import', async () => {
    const { env, reader, repository } = await setup();
    const highlight = await repository.create(6, regions.visualHighlight.region, reader);
    await repository.update(highlight.id, { userNote: regions.visualHighlight.canonicalUserNote });
    const expected = (await env.repository.load())!;
    await reader.destroy();
    const refreshed = new Environment(new WorkingRepository(env.repository.name));
    environments.push(refreshed);
    await refreshed.hydrate();
    expect(refreshed.getSnapshot().data!.state.highlights).toEqual(expected.state.highlights);
    expect(refreshed.getSnapshot().data!.assets).toEqual(expected.assets);
    const bundle = await exportBundle(refreshed.getSnapshot().data!);
    await refreshed.clear();
    expect(Object.values(await refreshed.repository.counts()).every((count) => count === 0)).toBe(
      true,
    );
    await refreshed.replace(await importBundle(bundle));
    expect(refreshed.getSnapshot().data!.state.highlights).toEqual(expected.state.highlights);
    expect(refreshed.getSnapshot().data!.assets).toEqual(expected.assets);
    const restored = new HighlightRepository(refreshed, () => FIXED_TIME, nativeCanvas);
    await restored.update(highlight.id, { userNote: 'Writable after import' });
    expect((await refreshed.repository.load())!.state.highlights[0].userNote).toBe(
      'Writable after import',
    );
    expect((await refreshed.repository.load())!.assets).toEqual(expected.assets);
  });

  it('deletes the original asset and detaches references without deleting learning evidence', async () => {
    const { env, reader, repository } = await setup();
    const highlight = await repository.create(6, regions.visualHighlight.region, reader);
    await env.update((state) => {
      const chatId = newId(),
        noteId = newId();
      state.chat.push({
        id: chatId,
        bookId: state.book.id,
        role: 'user',
        content: 'Important source',
        pageNumber: 6,
        highlightIds: [highlight.id],
        createdAt: FIXED_TIME,
      });
      state.notes.push({
        id: noteId,
        bookId: state.book.id,
        body: 'Keep this insight.',
        sourcePages: [6],
        chatMessageIds: [chatId],
        highlightIds: [highlight.id],
        createdAt: FIXED_TIME,
        updatedAt: FIXED_TIME,
      });
      state.reviews.push({
        id: newId(),
        bookId: state.book.id,
        topic: 'Independence',
        priority: 0.82,
        reason: 'Return',
        sourcePages: [6],
        relatedHighlightIds: [highlight.id],
        relatedNoteIds: [noteId],
        relatedChatMessageIds: [chatId],
        reviewCount: 0,
        history: [],
        createdAt: FIXED_TIME,
        updatedAt: FIXED_TIME,
      });
    });
    await repository.delete(highlight.id);
    const data = (await env.repository.load())!;
    expect(data.state.highlights).toEqual([]);
    expect(data.assets).toEqual({});
    expect(data.state.chat[0]).toMatchObject({
      content: 'Important source',
      highlightIds: [],
      pageNumber: 6,
    });
    expect(data.state.notes[0]).toMatchObject({
      body: 'Keep this insight.',
      highlightIds: [],
      sourcePages: [6],
    });
    expect(data.state.reviews[0]).toMatchObject({
      topic: 'Independence',
      relatedHighlightIds: [],
      sourcePages: [6],
    });
    expect((await importBundle(await exportBundle(data))).assets).toEqual({});
  });

  it('rolls back metadata if binary persistence fails and rejects invalid geometry before writes', async () => {
    const { env, reader, repository } = await setup();
    const originalPut = IDBObjectStore.prototype.put;
    const failure = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (
      this: IDBObjectStore,
      value,
      key,
    ) {
      if (this.name === 'highlightAssets')
        throw new DOMException('Crop storage full', 'QuotaExceededError');
      return originalPut.call(this, value, key);
    });
    try {
      await expect(repository.create(6, regions.visualHighlight.region, reader)).rejects.toThrow(
        'Crop storage full',
      );
    } finally {
      failure.mockRestore();
    }
    expect(repository.list()).toEqual([]);
    expect((await env.repository.load())!.state.highlights).toEqual([]);
    expect((await env.repository.load())!.assets).toEqual({});
    await expect(
      repository.create(6, { x: 0.9, y: 0, width: 0.2, height: 0.2 }, reader),
    ).rejects.toThrow();
    await expect(
      repository.create(6, { x: 0, y: 0, width: 0, height: 0.2 }, reader),
    ).rejects.toThrow();
    await expect(repository.create(11, regions.visualHighlight.region, reader)).rejects.toThrow(
      'Page must',
    );
    expect(repository.list()).toEqual([]);
  });
});
