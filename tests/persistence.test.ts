import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEmptyState, newId, type BundleData } from '../src/domain';
import { WorkingRepository } from '../src/persistence/WorkingRepository';
import { deleteDatabase, openDatabase, STORES } from '../src/persistence/database';

const at = '2026-01-15T12:00:00.000Z';
const dbNames: string[] = [];
const repository = () => {
  const name = `persistence-${newId()}`;
  dbNames.push(name);
  return new WorkingRepository(name);
};
const sample = (): BundleData => {
  const id = newId(),
    highlightId = newId(),
    assetId = newId(),
    chatId = newId(),
    noteId = newId();
  const state = createEmptyState(
    {
      id,
      title: 'Book',
      fileName: 'book.pdf',
      pageCount: 10,
      byteSize: 8,
      sha256: 'a'.repeat(64),
      createdAt: at,
      updatedAt: at,
    },
    at,
  );
  state.reader = { ...state.reader, pageNumber: 6, zoom: 1.5 };
  state.preferences.push({
    id: newId(),
    bookId: id,
    text: 'Geometry first.',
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
  state.chat.push({
    id: chatId,
    bookId: id,
    role: 'user',
    content: 'Explain this.',
    pageNumber: 6,
    highlightIds: [highlightId],
    createdAt: at,
  });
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
    topic: 'Independence',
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
  return {
    state,
    pdf: new Uint8Array([37, 80, 68, 70, 45, 49, 46, 55]),
    assets: { [assetId]: new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 255]) },
  };
};
afterEach(async () => {
  for (const name of dbNames.splice(0)) await deleteDatabase(name);
});

describe('working persistence behind repositories', () => {
  it('hydrates every category and exact Blob bytes through a fresh repository/connection', async () => {
    const repo = repository(),
      data = sample();
    await repo.save(data);
    const recreated = new WorkingRepository(repo.name);
    expect(await recreated.load()).toEqual(data);
    const db = await openDatabase(repo.name);
    expect((await db.get('books', data.state.book.id)).pdf).toBeInstanceOf(Blob);
    expect(Object.values(await db.get('highlightAssets', data.state.book.id))[0]).toBeInstanceOf(
      Blob,
    );
    db.close();
    const restored = (await recreated.load())!;
    restored.state.chat[0].content = 'Only changed in RAM';
    restored.pdf[0] = 0;
    expect(await recreated.load()).toEqual(data);
  });

  it('replaces records on update and deletes a book with all associated data', async () => {
    const repo = repository(),
      data = sample();
    await repo.save(data);
    data.state.reader.pageNumber = 9;
    data.state.preferences[0].text = 'Hints first.';
    data.state.notes[0].body = 'Edited insight';
    await repo.save(data);
    expect(await repo.load()).toEqual(data);
    expect(await repo.listBooks()).toEqual([data.state.book]);
    await repo.deleteBook(data.state.book.id);
    expect(await repo.load()).toBeUndefined();
    expect(await repo.listBooks()).toEqual([]);
    expect(Object.values(await repo.counts())).toEqual(STORES.map(() => 0));
  });

  it('isolates books even if a portable document reuses record IDs', async () => {
    const repo = repository(),
      first = sample();
    await repo.save(first);
    const second = structuredClone(first);
    second.state.book.id = newId();
    second.state.book.title = 'Second book';
    second.state.reader.bookId = second.state.book.id;
    second.state.sourceMap.bookId = second.state.book.id;
    for (const records of [
      second.state.chat,
      second.state.preferences,
      second.state.notes,
      second.state.reviews,
      second.state.highlights,
    ])
      for (const record of records) record.bookId = second.state.book.id;
    second.state.chat[0].content = 'Second book conversation';
    await repo.save(second);
    expect(await repo.load()).toEqual(second);
    expect(await repo.load(first.state.book.id)).toEqual(first);
    expect(await repo.listBooks()).toHaveLength(2);
    await repo.deleteBook(first.state.book.id);
    expect(await repo.load()).toEqual(second);
  });

  it('rejects invalid data before writes and preserves prior state', async () => {
    const repo = repository(),
      data = sample();
    await repo.save(data);
    const invalid = structuredClone(data);
    invalid.state.reader.pageNumber = 11;
    await expect(repo.save(invalid)).rejects.toThrow();
    expect(await repo.load()).toEqual(data);
    const missingCrop = structuredClone(data);
    missingCrop.assets = {};
    await expect(repo.save(missingCrop)).rejects.toThrow('binary assets');
    expect(await repo.load()).toEqual(data);
    await expect(repo.save({ ...data, pdf: new Uint8Array([1]) })).rejects.toThrow('PDF bytes');
    expect(await repo.load()).toEqual(data);
  });

  it('rolls back a real IndexedDB transaction spanning categories when aborted', async () => {
    const repo = repository(),
      data = sample();
    await repo.save(data);
    const db = await openDatabase(repo.name);
    const tx = db.transaction([...STORES], 'readwrite');
    const writes = [
      tx.objectStore('chatMessages').put([], data.state.book.id),
      tx.objectStore('highlightAssets').put({}, data.state.book.id),
    ];
    // Capture request/transaction rejections before abort to avoid unhandled rejections.
    const outcomes = Promise.allSettled([...writes, tx.done]);
    tx.abort();
    expect((await outcomes).some((outcome) => outcome.status === 'rejected')).toBe(true);
    db.close();
    expect(await new WorkingRepository(repo.name).load()).toEqual(data);
  });

  it('rolls back the repository save itself when a later store write fails', async () => {
    const repo = repository(),
      data = sample();
    await repo.save(data);
    const changed = structuredClone(data);
    changed.state.reader.pageNumber = 8;
    changed.state.chat[0].content = 'Must not partially persist';
    const nativePut = IDBObjectStore.prototype.put;
    const failure = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (
      this: IDBObjectStore,
      value,
      key,
    ) {
      if (this.name === 'reviews')
        throw new DOMException('Injected storage failure', 'QuotaExceededError');
      return nativePut.call(this, value, key);
    });
    try {
      await expect(repo.save(changed)).rejects.toThrow('Injected storage failure');
    } finally {
      failure.mockRestore();
    }
    expect(await new WorkingRepository(repo.name).load()).toEqual(data);
  });

  it('clears every explicit store and active association, then remains writable', async () => {
    const repo = repository(),
      data = sample();
    await repo.save(data);
    expect(Object.values(await repo.counts()).every((count) => count > 0)).toBe(true);
    await repo.clearAllWorkingState();
    expect(await new WorkingRepository(repo.name).load()).toBeUndefined();
    expect(Object.values(await repo.counts()).every((count) => count === 0)).toBe(true);
    await repo.save(data);
    expect(await repo.load()).toEqual(data);
  });
});
