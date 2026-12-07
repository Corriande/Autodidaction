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

  async create(pageNumber: number, region: Region, reader: PdfReader): Promise<Highlight> {
    const bookId = this.environment.getSnapshot().data?.state.book.id;
    if (!bookId || reader.book.id !== bookId)
      throw new Error('Open the matching textbook before highlighting.');
    const normalized = RegionSchema.parse(region);
    const crop = await createHighlightCrop(reader, pageNumber, normalized, this.canvasFactory);
    const at = this.clock();
    const highlight = HighlightSchema.parse({
      id: newId(),
      bookId,
      pageNumber,
      region: normalized,
      assetId: newId(),
      ...(crop.extractedText ? { extractedText: crop.extractedText } : {}),
      createdAt: at,
      updatedAt: at,
    });
    await this.environment.update((state, data) => {
      if (state.book.id !== bookId)
        throw new Error('The active textbook changed while the crop was rendering.');
      state.highlights.push(highlight);
      data.assets[highlight.assetId] = crop.bytes;
    });
    return structuredClone(highlight);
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
