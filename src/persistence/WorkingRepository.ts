import {
  BundleStateSchema,
  VERSION,
  type BookMetadata,
  type BundleData,
  type BundleState,
} from '../domain';
import { DATABASE_NAME, openDatabase, STORES, type StoreName } from './database';

const ACTIVE_BOOK_KEY = 'activeBookId';
type StoredBook = { metadata: BookMetadata; pdf: Blob };
type StoredMetadata = Pick<BundleState, 'schemaVersion' | 'history' | 'practice' | 'reading'>;

function binaryAssets(data: BundleData): Record<string, Blob> {
  const required = new Set(data.state.highlights.map((highlight) => highlight.assetId));
  const actual = Object.keys(data.assets);
  if (required.size !== actual.length || actual.some((id) => !required.has(id))) {
    throw new Error('Highlight metadata and binary assets do not match.');
  }
  return Object.fromEntries(
    actual.map((id) => {
      const bytes = data.assets[id];
      if (!(bytes instanceof Uint8Array) || !bytes.byteLength)
        throw new Error(`Missing highlight crop: ${id}`);
      return [id, new Blob([new Uint8Array(bytes)], { type: 'image/png' })];
    }),
  );
}

/** All IndexedDB access stays here; UI and providers receive only plain domain data. */
export class WorkingRepository {
  constructor(readonly name = DATABASE_NAME) {}

  async save(data: BundleData): Promise<void> {
    const state = BundleStateSchema.parse(data.state);
    if (
      !(data.pdf instanceof Uint8Array) ||
      (data.pdf.byteLength !== state.book.byteSize && !(data.detached && data.pdf.length === 0))
    ) {
      throw new Error('PDF bytes do not match the book metadata.');
    }
    // Create binaries before opening the transaction: no non-IDB awaits may expire it.
    const assets = binaryAssets({ ...data, state });
    const book: StoredBook = {
      metadata: state.book,
      pdf: new Blob([data.detached ? new Uint8Array() : new Uint8Array(data.pdf)], {
        type: 'application/pdf',
      }),
    };
    const metadata: StoredMetadata = {
      schemaVersion: state.schemaVersion,
      history: state.history,
      ...(state.reading ? { reading: state.reading } : {}),
      ...(state.practice ? { practice: state.practice } : {}),
    };
    const db = await openDatabase(this.name);
    try {
      const tx = db.transaction([...STORES], 'readwrite');
      const operations: Promise<unknown>[] = [];
      const completion = tx.done;
      try {
        const records: [StoreName, unknown][] = [
          ['books', book],
          ['readerState', state.reader],
          ['sourceMaps', state.sourceMap],
          ['chatMessages', state.chat],
          ['preferences', state.preferences],
          ['learningNotes', state.notes],
          ['reviews', state.reviews],
          ['highlights', state.highlights],
          ['highlightAssets', assets],
          ['metadata', metadata],
        ];
        for (const [store, value] of records)
          operations.push(tx.objectStore(store).put(value, state.book.id));
        operations.push(tx.objectStore('metadata').put(state.book.id, ACTIVE_BOOK_KEY));
        await Promise.all([...operations, completion]);
      } catch (error) {
        // Synchronous cloning/storage failures must also roll back earlier writes.
        try {
          tx.abort();
        } catch {
          /* An already-aborted transaction is settled below. */
        }
        await Promise.allSettled([...operations, completion]);
        throw error;
      }
    } finally {
      db.close();
    }
  }

  async load(bookId?: string): Promise<BundleData | undefined> {
    const db = await openDatabase(this.name);
    try {
      const tx = db.transaction([...STORES], 'readonly');
      const id =
        bookId ?? ((await tx.objectStore('metadata').get(ACTIVE_BOOK_KEY)) as string | undefined);
      if (!id) {
        await tx.done;
        return undefined;
      }
      const [
        book,
        reader,
        sourceMap,
        chat,
        preferences,
        notes,
        reviews,
        highlights,
        assets,
        metadata,
      ] = await Promise.all([
        tx.objectStore('books').get(id) as Promise<StoredBook | undefined>,
        tx.objectStore('readerState').get(id),
        tx.objectStore('sourceMaps').get(id),
        tx.objectStore('chatMessages').get(id),
        tx.objectStore('preferences').get(id),
        tx.objectStore('learningNotes').get(id),
        tx.objectStore('reviews').get(id),
        tx.objectStore('highlights').get(id),
        tx.objectStore('highlightAssets').get(id) as Promise<Record<string, Blob> | undefined>,
        tx.objectStore('metadata').get(id) as Promise<StoredMetadata | undefined>,
      ]);
      await tx.done;
      if (!book) return undefined;
      if (!metadata || metadata.schemaVersion !== VERSION)
        throw new Error('Unsupported local state version.');
      const state = BundleStateSchema.parse({
        schemaVersion: metadata.schemaVersion,
        book: book.metadata,
        reader,
        sourceMap,
        chat,
        preferences,
        notes,
        reviews,
        highlights,
        history: metadata.history,
        ...(metadata.reading ? { reading: metadata.reading } : {}),
        ...(metadata.practice !== undefined ? { practice: metadata.practice } : {}),
      });
      const decodedAssets = Object.fromEntries(
        await Promise.all(
          Object.entries(assets ?? {}).map(
            async ([assetId, blob]) => [assetId, new Uint8Array(await blob.arrayBuffer())] as const,
          ),
        ),
      );
      const result = {
        state,
        ...(book.pdf.size ? {} : { detached: true }),
        pdf: new Uint8Array(await book.pdf.arrayBuffer()),
        assets: decodedAssets,
      };
      binaryAssets(result);
      return result;
    } finally {
      db.close();
    }
  }

  async listBooks(): Promise<BookMetadata[]> {
    const db = await openDatabase(this.name);
    try {
      const books = (await db.getAll('books')) as StoredBook[];
      return books
        .map((book) => book.metadata)
        .sort((a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
    } finally {
      db.close();
    }
  }

  async deleteBook(bookId: string): Promise<void> {
    const db = await openDatabase(this.name);
    try {
      const tx = db.transaction([...STORES], 'readwrite');
      const activeId = await tx.objectStore('metadata').get(ACTIVE_BOOK_KEY);
      const operations = STORES.map((store) => tx.objectStore(store).delete(bookId));
      if (activeId === bookId) operations.push(tx.objectStore('metadata').delete(ACTIVE_BOOK_KEY));
      await Promise.all([...operations, tx.done]);
    } finally {
      db.close();
    }
  }

  async clearAllWorkingState(): Promise<void> {
    const db = await openDatabase(this.name);
    try {
      const tx = db.transaction([...STORES], 'readwrite');
      await Promise.all([...STORES.map((store) => tx.objectStore(store).clear()), tx.done]);
    } finally {
      db.close();
    }
  }

  async counts(): Promise<Record<StoreName, number>> {
    const db = await openDatabase(this.name);
    try {
      const tx = db.transaction([...STORES], 'readonly');
      const counts = await Promise.all(
        STORES.map(async (store) => [store, await tx.objectStore(store).count()] as const),
      );
      await tx.done;
      return Object.fromEntries(counts) as Record<StoreName, number>;
    } finally {
      db.close();
    }
  }
}

export const clearAllWorkingState = (name = DATABASE_NAME): Promise<void> =>
  new WorkingRepository(name).clearAllWorkingState();
