import { readFile } from 'node:fs/promises';
import { createEmptyState, newId, SourceMapSchema, type BundleData } from '../src/domain';
import { bookIdFromHash, sha256 } from '../src/reader/hash';
import preparedMap from '../autodidaction_dev_harness/harness/fixtures/basic-book/expected-source-map.json';

export const FIXED_TIME = '2026-01-15T12:00:00.000Z';
export const SAMPLE_PNG = new Uint8Array(
  Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a2XcAAAAASUVORK5CYII=',
    'base64',
  ),
);
export async function sampleBundle(populated = true): Promise<BundleData> {
  const pdf = new Uint8Array(
    await readFile('autodidaction_dev_harness/harness/fixtures/basic-book/fixture.pdf'),
  );
  const hash = await sha256(pdf),
    id = bookIdFromHash(hash),
    at = FIXED_TIME;
  const state = createEmptyState(
    {
      id,
      title: preparedMap.metadata.title,
      author: preparedMap.metadata.author,
      fileName: 'fixture.pdf',
      pageCount: 10,
      byteSize: pdf.byteLength,
      sha256: hash,
      createdAt: at,
      updatedAt: at,
    },
    at,
  );
  const assets: Record<string, Uint8Array> = {};
  if (populated) {
    const highlightId = newId(),
      assetId = newId(),
      chatId = newId(),
      noteId = newId();
    state.sourceMap = SourceMapSchema.parse({ ...preparedMap, bookId: id });
    state.reader = { ...state.reader, pageNumber: 6, zoom: 1.25 };
    state.preferences.push({
      id: newId(),
      bookId: id,
      text: 'Use geometric explanations before symbolic ones.',
      createdAt: at,
      updatedAt: at,
    });
    state.highlights.push({
      id: highlightId,
      bookId: id,
      pageNumber: 6,
      assetId,
      region: { x: 0.2, y: 0.2, width: 0.4, height: 0.3 },
      userNote: 'This matters.',
      createdAt: at,
      updatedAt: at,
    });
    state.chat.push(
      {
        id: chatId,
        bookId: id,
        role: 'user',
        content: 'Explain this.',
        pageNumber: 6,
        highlightIds: [highlightId],
        createdAt: at,
      },
      {
        id: newId(),
        bookId: id,
        role: 'assistant',
        content: 'A nonzero coefficient would reveal redundancy.',
        pageNumber: 6,
        createdAt: at,
      },
    );
    state.notes.push({
      id: noteId,
      bookId: id,
      title: 'Direction',
      body: 'An independent direction adds information.',
      sourcePages: [6],
      chatMessageIds: [chatId],
      highlightIds: [highlightId],
      createdAt: at,
      updatedAt: at,
    });
    state.reviews.push({
      id: newId(),
      bookId: id,
      topic: 'Linear independence',
      priority: 0.82,
      reason: 'Return soon.',
      sourcePages: [6],
      relatedHighlightIds: [highlightId],
      relatedNoteIds: [noteId],
      relatedChatMessageIds: [chatId],
      createdAt: at,
      updatedAt: at,
      reviewCount: 0,
      history: [],
      nextReviewAt: '2026-01-16T12:00:00.000Z',
    });
    state.history.push({ id: newId(), at, action: 'Book opened' });
    assets[assetId] = new Uint8Array(SAMPLE_PNG);
  }
  return { state, pdf, assets };
}
