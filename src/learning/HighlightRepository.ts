import { unlinkReceipt, type CommitReceipt } from './proposalSchema';
import {
  HighlightSchema,
  RegionSchema,
  newId,
  nowISO,
  type Highlight,
  type Region,
} from '../domain';
import type { Environment } from '../app/Environment';
import type { PdfReader } from '../reader/PdfReader';
import { browserCanvas, createHighlightCrop, type CanvasFactory } from '../reader/crop';

/** Metadata and original crop are created/deleted in the same working-state transaction. */
export class HighlightRepository {
  constructor(
    private readonly environment: Environment,
    private readonly clock: () => string = nowISO,
    private readonly canvasFactory: CanvasFactory = browserCanvas,
  ) {}

  list(): Highlight[] {
    return structuredClone(this.environment.getSnapshot().data?.state.highlights ?? []);
  }
  get(id: string): Highlight | undefined {
    return this.list().find((highlight) => highlight.id === id);
  }
  getHighlightsForPage(pageNumber: number): Highlight[] {
    return this.list().filter((highlight) => highlight.pageNumber === pageNumber);
  }

  async create(
    pageNumber: number,
    region: Region,
    reader: PdfReader,
    userNote?: string,
  ): Promise<Highlight> {
    return (await this.prepare(pageNumber, region, reader)).save(userNote);
  }

  /** Capture once from the PDF. Nothing is persisted until the learner approves this exact crop. */
  async prepare(pageNumber: number, region: Region, reader: PdfReader) {
    const snapshot = this.environment.getSnapshot();
    const bookId = snapshot.data?.state.book.id;
    if (!bookId || reader.book.id !== bookId || reader !== snapshot.reader)
      throw new Error('Open the matching textbook before highlighting.');
    const normalized = RegionSchema.parse(region);
    const crop = await createHighlightCrop(reader, pageNumber, normalized, this.canvasFactory);
    const id = newId();
    const save = async (userNote?: string, receipt?: CommitReceipt): Promise<Highlight> => {
      const at = this.clock();
      const highlight = HighlightSchema.parse({
        id,
        bookId,
        pageNumber,
        region: normalized,
        assetId: newId(),
        ...(crop.extractedText ? { extractedText: crop.extractedText } : {}),
        ...(userNote?.trim() ? { userNote } : {}),
        createdAt: at,
        updatedAt: at,
      });
      await this.environment.update((state, data) => {
        if (state.book.id !== bookId || this.environment.getSnapshot().reader !== reader)
          throw new Error('The active textbook changed. Select the region again.');
        if (state.highlights.some((item) => item.id === id))
          throw new Error('This highlight was already saved.');
        receipt?.(state, id);
        state.highlights.push(highlight);
        data.assets[highlight.assetId] = crop.bytes;
      });
      return structuredClone(highlight);
    };
    return { preview: crop.bytes.slice(), save };
  }

  async update(
    id: string,
    changes: { userNote?: string; aiDescription?: string },
  ): Promise<Highlight> {
    const bookId = this.environment.getSnapshot().data?.state.book.id;
    const result = await this.environment.update((state) => {
      if (state.book.id !== bookId) throw new Error('The active textbook changed.');
      const index = state.highlights.findIndex((highlight) => highlight.id === id);
      if (index < 0) throw new Error('This highlight no longer exists.');
      // Explicitly allowlist derived/learner representations: geometry and crop cannot be overwritten.
      state.highlights[index] = HighlightSchema.parse({
        ...state.highlights[index],
        ...('userNote' in changes ? { userNote: changes.userNote } : {}),
        ...('aiDescription' in changes ? { aiDescription: changes.aiDescription } : {}),
        updatedAt: this.clock(),
      });
    });
    return structuredClone(result.state.highlights.find((highlight) => highlight.id === id)!);
  }

  async delete(id: string): Promise<void> {
    const bookId = this.environment.getSnapshot().data?.state.book.id;
    await this.environment.update((state, data) => {
      if (state.book.id !== bookId) throw new Error('The active textbook changed.');
      const highlight = state.highlights.find((item) => item.id === id);
      if (!highlight) throw new Error('This highlight no longer exists.');
      state.highlights = state.highlights.filter((item) => item.id !== id);
      unlinkReceipt(state, id);
      delete data.assets[highlight.assetId];
      for (const message of state.chat)
        if (message.highlightIds?.includes(id)) {
          message.highlightIds = message.highlightIds.filter((reference) => reference !== id);
        }
      for (const note of state.notes)
        if (note.highlightIds?.includes(id)) {
          note.highlightIds = note.highlightIds.filter((reference) => reference !== id);
          note.updatedAt = this.clock();
        }
      for (const review of state.reviews)
        if (review.relatedHighlightIds?.includes(id)) {
          review.relatedHighlightIds = review.relatedHighlightIds.filter(
            (reference) => reference !== id,
          );
          review.updatedAt = this.clock();
        }
    });
  }
}
