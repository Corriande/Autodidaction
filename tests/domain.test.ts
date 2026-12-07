import { describe, expect, it } from 'vitest';
import {
  BookMetadataSchema,
  BundleStateSchema,
  createEmptyState,
  HighlightSchema,
  LearnerPreferenceSchema,
  LearningNoteSchema,
  ManifestSchema,
  RegionSchema,
  ReviewItemSchema,
  SourceMapSchema,
  TutorStateProposalSchema,
  VERSION,
} from '../src/domain';
import fixtureSourceMap from '../autodidaction_dev_harness/harness/fixtures/basic-book/expected-source-map.json';

const id = 'e6a7e381-f369-47bc-895c-cfa5c6f37660';
const otherId = 'd38a0c2b-8b25-4fd1-918c-ecba74b63234';
const time = '2026-01-15T12:00:00.000Z';
const book = {
  id,
  fileName: 'fixture.pdf',
  title: 'Tiny guide',
  byteSize: 100,
  pageCount: 10,
  sha256: 'a'.repeat(64),
  createdAt: time,
  updatedAt: time,
};

describe('validated serializable domain foundation', () => {
  it('accepts a complete empty learning environment and rejects unknown ownership', () => {
    expect(BookMetadataSchema.parse(book)).toEqual(book);
    const state = createEmptyState(book, time);
    expect(BundleStateSchema.parse(state)).toEqual(state);
    expect(
      BundleStateSchema.safeParse({ ...state, reader: { ...state.reader, bookId: otherId } })
        .success,
    ).toBe(false);
  });

  it('accepts the prepared Source Map and rejects nested ranges outside the parent or book', () => {
    expect(SourceMapSchema.parse(fixtureSourceMap).pageCount).toBe(10);
    const invalid = structuredClone(fixtureSourceMap);
    invalid.toc[3].children[0].pageEnd = 8;
    expect(SourceMapSchema.safeParse(invalid).success).toBe(false);
    invalid.toc[3].children = [];
    invalid.index[0].pages = [11];
    expect(SourceMapSchema.safeParse(invalid).success).toBe(false);
  });

  it('rejects negligible, nonfinite, and off-page highlight rectangles', () => {
    expect(RegionSchema.parse({ x: 0.2, y: 0.2, width: 0.4, height: 0.3 }).width).toBe(0.4);
    for (const region of [
      { x: 0, y: 0, width: 0, height: 0.5 },
      { x: 0.9, y: 0, width: 0.2, height: 0.5 },
      { x: 0, y: 0, width: Infinity, height: 0.5 },
    ])
      expect(RegionSchema.safeParse(region).success).toBe(false);
    expect(
      HighlightSchema.safeParse({
        id,
        bookId: id,
        pageNumber: 6,
        region: { x: 0.1, y: 0.1, width: 0.4, height: 0.3 },
        assetId: otherId,
        createdAt: time,
        updatedAt: time,
      }).success,
    ).toBe(true);
  });

  it('validates user-authored preferences, notes, priority, timestamps, and UUIDs', () => {
    const preference = {
      id,
      bookId: id,
      text: 'Use geometry first.',
      createdAt: time,
      updatedAt: time,
    };
    expect(LearnerPreferenceSchema.parse(preference).text).toBe(preference.text);
    for (const text of ['', '   ', 'x'.repeat(2001)]) {
      expect(LearnerPreferenceSchema.safeParse({ ...preference, text }).success).toBe(false);
    }
    expect(LearnerPreferenceSchema.safeParse({ ...preference, id: 'fixture-id' }).success).toBe(
      false,
    );
    expect(
      LearnerPreferenceSchema.safeParse({ ...preference, updatedAt: 'yesterday' }).success,
    ).toBe(false);
    expect(
      LearningNoteSchema.safeParse({
        id,
        bookId: id,
        body: 'A direction adds information.',
        createdAt: time,
        updatedAt: time,
      }).success,
    ).toBe(true);
    const review = {
      id,
      bookId: id,
      topic: 'Independence',
      priority: 0.82,
      reason: 'Return soon',
      sourcePages: [6],
      createdAt: time,
      updatedAt: time,
      reviewCount: 0,
    };
    expect(ReviewItemSchema.parse(review).priority).toBe(0.82);
    expect(ReviewItemSchema.safeParse({ ...review, priority: 1.1 }).success).toBe(false);
  });

  it('rejects proposals that try to set application-owned review scheduling', () => {
    const proposal = {
      type: 'review',
      topic: 'Linear independence',
      priority: 0.82,
      reason: 'Return soon',
      sourcePages: [6],
    };
    expect(TutorStateProposalSchema.parse(proposal)).toEqual(proposal);
    expect(TutorStateProposalSchema.safeParse({ ...proposal, nextReviewAt: time }).success).toBe(
      false,
    );
  });

  it('rejects dangling provenance and duplicate message IDs in a full state', () => {
    const state = createEmptyState(book, time);
    state.notes.push({
      id: otherId,
      bookId: id,
      body: 'Remember this',
      chatMessageIds: [id],
      createdAt: time,
      updatedAt: time,
    });
    expect(BundleStateSchema.safeParse(state).success).toBe(false);
    state.notes = [];
    const message = {
      id: otherId,
      bookId: id,
      role: 'user' as const,
      content: 'Explain',
      createdAt: time,
    };
    state.chat.push(message, message);
    expect(BundleStateSchema.safeParse(state).success).toBe(false);
  });

  it('validates manifest structure and prevents unsafe archive paths', () => {
    const manifest = {
      format: 'autodidaction',
      schemaVersion: VERSION,
      createdAt: time,
      updatedAt: time,
      book,
      files: {
        pdf: 'source/textbook.pdf',
        sourceMap: 'source/source-map.json',
        chat: 'learning/chat.jsonl',
        reviews: 'learning/reviews.json',
        preferences: 'learning/preferences.json',
        notes: 'learning/notes.json',
        highlights: 'highlights/highlights.json',
        history: 'metadata/history.json',
      },
      assets: [],
    };
    expect(ManifestSchema.safeParse(manifest).success).toBe(true);
    expect(
      ManifestSchema.safeParse({ ...manifest, files: { ...manifest.files, pdf: '../outside.pdf' } })
        .success,
    ).toBe(false);
  });
});
