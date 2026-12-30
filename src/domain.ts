import { WebEvidenceSchema, validateWeb, type RetrievalSchema } from './search/contracts';
import {
  PartsSchema,
  InteractionSchema,
  validateInteractions,
  type FeedbackSchema,
} from './interactive/contracts';
import { ReadingSchema, validateReading } from './reading/schema';
import { MapToolSchema, type SectionContext } from './reading/contracts';
import { ProposalSchema, validateProposals } from './learning/proposalSchema';
import { PracticeSchema, validatePractice } from './learning/practiceSchema';
import { z } from 'zod';

export const VERSION = '0.1.0' as const;
export const IdSchema = z.string().uuid();
export const TimestampSchema = z.string().datetime({ offset: false });
export const PageNumberSchema = z.number().int().positive();
export const PrioritySchema = z.number().finite().min(0).max(1);
const text = (max: number) => z.string().trim().min(1).max(max);
const ids = z.array(IdSchema);
const pages = z.array(PageNumberSchema);
const timestamps = { createdAt: TimestampSchema, updatedAt: TimestampSchema };

export const BookMetadataSchema = z.object({
  id: IdSchema,
  fileName: text(500),
  title: text(1000),
  author: z.string().max(1000).optional(),
  byteSize: z.number().int().positive(),
  pageCount: PageNumberSchema,
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  ...timestamps,
});
export type BookMetadata = z.infer<typeof BookMetadataSchema>;

export interface TOCNode {
  id: string;
  title: string;
  pageStart: number;
  pageEnd: number;
  children: TOCNode[];
}
export const TOCNodeSchema: z.ZodType<TOCNode> = z.lazy(() =>
  z
    .object({
      id: text(200),
      title: text(1000),
      pageStart: PageNumberSchema,
      pageEnd: PageNumberSchema,
      children: z.array(TOCNodeSchema),
    })
    .refine((node) => node.pageEnd >= node.pageStart, 'Section end precedes its start'),
);

export interface IndexEntry {
  id: string;
  term: string;
  pages: number[];
  subentries?: IndexEntry[];
}
export const IndexEntrySchema: z.ZodType<IndexEntry> = z.lazy(() =>
  z.object({
    id: text(200),
    term: text(1000),
    pages,
    subentries: z.array(IndexEntrySchema).optional(),
  }),
);

export const SourceMapSchema = z
  .object({
    schemaVersion: z.literal(VERSION),
    // Authored input identifiers are retained until attachment to a verified book.
    bookId: text(200),
    provenance: text(1000),
    metadata: z.object({ title: text(1000), author: z.string().max(1000).optional() }),
    pageCount: PageNumberSchema,
    toc: z.array(TOCNodeSchema),
    index: z.array(IndexEntrySchema),
  })
  .superRefine((map, ctx) => {
    const seen = new Set<string>();
    const issue = (message: string) => ctx.addIssue({ code: z.ZodIssueCode.custom, message });
    const visitToc = (nodes: TOCNode[], parent?: TOCNode) => {
      for (const node of nodes) {
        if (seen.has(node.id)) issue(`Duplicate Source Map ID: ${node.id}`);
        seen.add(node.id);
        if (node.pageEnd > map.pageCount) issue(`Section exceeds book pages: ${node.id}`);
        if (parent && (node.pageStart < parent.pageStart || node.pageEnd > parent.pageEnd)) {
          issue(`Child section lies outside parent: ${node.id}`);
        }
        visitToc(node.children, node);
      }
    };
    const visitIndex = (entries: IndexEntry[]) => {
      for (const entry of entries) {
        if (seen.has(entry.id)) issue(`Duplicate Source Map ID: ${entry.id}`);
        seen.add(entry.id);
        if (entry.pages.some((page) => page > map.pageCount))
          issue(`Index page exceeds book: ${entry.id}`);
        visitIndex(entry.subentries ?? []);
      }
    };
    visitToc(map.toc);
    visitIndex(map.index);
  });
export type SourceMap = z.infer<typeof SourceMapSchema>;

export const ReaderStateSchema = z.object({
  bookId: IdSchema,
  pageNumber: PageNumberSchema,
  zoom: z.number().finite().min(0.25).max(4),
  lastOpenedAt: TimestampSchema,
});
export type ReaderState = z.infer<typeof ReaderStateSchema>;

export const RegionSchema = z
  .object({
    x: z.number().finite().min(0).max(1),
    y: z.number().finite().min(0).max(1),
    width: z.number().finite().min(0.002).max(1),
    height: z.number().finite().min(0.002).max(1),
  })
  .refine(
    (r) => r.x + r.width <= 1.000001 && r.y + r.height <= 1.000001,
    'Highlight must lie within the page',
  );
export type Region = z.infer<typeof RegionSchema>;

export const PageContextSchema = z.object({
  pageNumber: PageNumberSchema,
  text: z.string().optional(),
  image: z.string().optional(),
  selectedText: z.string().optional(),
});
export type PageContext = z.infer<typeof PageContextSchema>;

export const ChatMessageSchema = z.object({
  id: IdSchema,
  bookId: IdSchema,
  role: z.enum(['user', 'assistant']),
  content: text(100000),
  createdAt: TimestampSchema,
  sessionId: IdSchema.optional(),
  pageNumber: PageNumberSchema.optional(),
  highlightIds: ids.optional(),
  replyToMessageId: IdSchema.optional(),
  proposals: z.array(ProposalSchema).max(5).optional(),
  web: WebEvidenceSchema.optional(),
  parts: PartsSchema.optional(),
  interaction: InteractionSchema.optional(),
});
export type ChatMessage = z.infer<typeof ChatMessageSchema>;

export const LearnerPreferenceSchema = z.object({
  id: IdSchema,
  bookId: IdSchema,
  text: text(2000),
  ...timestamps,
});
export const PreferenceSchema = LearnerPreferenceSchema;
export type LearnerPreference = z.infer<typeof LearnerPreferenceSchema>;

export const LearningNoteSchema = z.object({
  id: IdSchema,
  bookId: IdSchema,
  title: z.string().max(500).optional(),
  body: text(20000),
  sourcePages: pages.optional(),
  chatMessageIds: ids.optional(),
  highlightIds: ids.optional(),
  ...timestamps,
});
export const NoteSchema = LearningNoteSchema;
export type LearningNote = z.infer<typeof LearningNoteSchema>;

export const ReviewEventSchema = z.object({
  reviewedAt: TimestampSchema,
  previousPriority: PrioritySchema,
  priority: PrioritySchema,
  reason: text(5000),
  nextReviewAt: TimestampSchema.optional(),
});
export type ReviewEvent = z.infer<typeof ReviewEventSchema>;
export const ReviewItemSchema = z.object({
  id: IdSchema,
  bookId: IdSchema,
  topic: text(500),
  priority: PrioritySchema,
  reason: text(5000),
  sourcePages: pages,
  relatedHighlightIds: ids.optional(),
  relatedNoteIds: ids.optional(),
  relatedChatMessageIds: ids.optional(),
  ...timestamps,
  lastReviewedAt: TimestampSchema.optional(),
  nextReviewAt: TimestampSchema.optional(),
  reviewCount: z.number().int().nonnegative(),
  history: z.array(ReviewEventSchema).optional(),
});
export const ReviewSchema = ReviewItemSchema;
export type ReviewItem = z.infer<typeof ReviewItemSchema>;

export const HighlightSchema = z.object({
  id: IdSchema,
  bookId: IdSchema,
  pageNumber: PageNumberSchema,
  region: RegionSchema,
  assetId: IdSchema,
  extractedText: z.string().max(50000).optional(),
  aiDescription: z.string().max(20000).optional(),
  userNote: z.string().max(20000).optional(),
  ...timestamps,
});
export type Highlight = z.infer<typeof HighlightSchema>;

export const LearningNoteProposalSchema = z
  .object({
    type: z.literal('learning-note'),
    title: z.string().max(500).optional(),
    body: text(20000),
    suggestedSourcePages: pages.optional(),
    suggestedChatMessageIds: ids.optional(),
    suggestedHighlightIds: ids.optional(),
  })
  .strict();
export type LearningNoteProposal = z.infer<typeof LearningNoteProposalSchema>;
export const ReviewProposalSchema = z
  .object({
    type: z.literal('review'),
    topic: text(500),
    priority: PrioritySchema,
    reason: text(5000),
    sourcePages: pages.min(1).max(10),
    relatedHighlightIds: ids.max(5).optional(),
    relatedNoteIds: ids.max(20).optional(),
    relatedChatMessageIds: ids.max(30).optional(),
  })
  .strict();
export type ReviewProposal = z.infer<typeof ReviewProposalSchema>;
export const ReviewReassessmentProposalSchema = z
  .object({
    type: z.literal('review-reassessment'),
    priority: PrioritySchema,
    reason: text(5000),
  })
  .strict();
export type ReviewReassessmentProposal = z.infer<typeof ReviewReassessmentProposalSchema>;
export const TutorStateProposalSchema = z.discriminatedUnion('type', [
  LearningNoteProposalSchema,
  z.strictObject({ type: z.literal('preference'), text: text(2000) }),
  z.strictObject({
    type: z.literal('highlight'),
    pageNumber: PageNumberSchema,
    region: RegionSchema,
    note: text(20000).optional(),
  }),
  ReviewProposalSchema,
  ReviewReassessmentProposalSchema,
]);
export type TutorStateProposal = z.infer<typeof TutorStateProposalSchema>;

export interface SelectedHighlight {
  highlight: Highlight;
  image: string;
}
// A projection for subject turns. It contains no storage handles or editable records.
export const SubjectContextSchema = z
  .strictObject({
    target: z.enum(['pdf', 'passage', 'subject', 'analysis']),
    concept: text(300).optional(),
    goals: z.array(text(300)).max(2),
    usageCorrections: z.array(text(1000)).max(4).optional(),
    observations: z
      .array(
        z.strictObject({
          kind: z.enum(['learner', 'interpretation', 'sentence']),
          text: text(4000),
          location: text(400),
          corrected: z.boolean(),
        }),
      )
      .max(6),
  })
  .refine((value) => JSON.stringify(value).length <= 4000, 'Reduce subject evidence.');
export interface TutorRequest {
  guidance?: import('./workspace/promptRegistry').Guidance;
  subjectContext?: z.infer<typeof SubjectContextSchema>;
  bookId?: string;
  pageCount?: number;
  requestId?: string;
  retrieval?: z.infer<typeof RetrievalSchema>;
  interaction?: z.infer<typeof FeedbackSchema>;
  practiceContext?: {
    id: string;
    page: number;
    number: string;
    question: string;
    attempts: number;
    completed: boolean;
  }[];
  dueReviewIds?: string[];
  allowSuggestions?: boolean;
  sectionContext?: SectionContext;
  userMessage: string;
  pageContext: PageContext;
  sourceContext: {
    title: string;
    section?: TOCNode;
    neighborhood: TOCNode[];
    indexEntries: IndexEntry[];
  };
  learnerContext: {
    preferences: LearnerPreference[];
    notes: LearningNote[];
    reviews: ReviewItem[];
  };
  recentChat: ChatMessage[];
  selectedHighlights?: SelectedHighlight[];
  purpose?:
    | 'chat'
    | 'subject'
    | 'note'
    | 'review-proposal'
    | 'review-practice'
    | 'review-reassessment'
    | 'section-map'
    | 'highlight-description';
  reviewContext?: {
    reviewId: string;
    pages: PageContext[];
    highlights: SelectedHighlight[];
    notes: LearningNote[];
    chat: ChatMessage[];
  };
}
export const TutorResponseSchema = z
  .object({
    message: text(100000),
    proposals: z.array(TutorStateProposalSchema).optional(),
    mapping: MapToolSchema.optional(),
    parts: PartsSchema.optional(),
  })
  .strict();
export type TutorResponse = z.infer<typeof TutorResponseSchema>;
export interface TutorProvider {
  readonly selectionVersion?: number;
  getCapabilities?(): import('./tutor/providers').ProviderCapabilities;
  respond(request: TutorRequest, signal?: AbortSignal): Promise<TutorResponse>;
}
export type ConnectionState = 'not-connected' | 'connecting' | 'connected' | 'error';

export const HistoryEntrySchema = z.object({
  id: IdSchema,
  at: TimestampSchema,
  action: text(1000),
});
export type HistoryEntry = z.infer<typeof HistoryEntrySchema>;

export const BundleStateSchema = z
  .object({
    schemaVersion: z.literal(VERSION),
    book: BookMetadataSchema,
    reader: ReaderStateSchema,
    sourceMap: SourceMapSchema,
    chat: z.array(ChatMessageSchema),
    preferences: z.array(LearnerPreferenceSchema),
    notes: z.array(LearningNoteSchema),
    reviews: z.array(ReviewItemSchema),
    highlights: z.array(HighlightSchema),
    history: z.array(HistoryEntrySchema),
    practice: PracticeSchema.optional(),
    reading: ReadingSchema.optional(),
  })
  .superRefine((state, ctx) => {
    const issue = (message: string) => ctx.addIssue({ code: z.ZodIssueCode.custom, message });
    validateProposals(state, issue);
    validateReading(state, issue);
    validateInteractions(state, issue);
    validateWeb(state, issue);
    try {
      validatePractice(state);
    } catch {
      issue('Invalid practice references.');
    }
    const allIds = new Set<string>();
    for (const record of [
      ...state.chat,
      ...state.preferences,
      ...state.notes,
      ...state.reviews,
      ...state.highlights,
    ]) {
      if (allIds.has(record.id)) issue(`Duplicate record ID: ${record.id}`);
      allIds.add(record.id);
      if (record.bookId !== state.book.id) issue(`Wrong book association: ${record.id}`);
    }
    if (state.reader.bookId !== state.book.id || state.sourceMap.bookId !== state.book.id) {
      issue('Reader and Source Map must belong to the current book');
    }
    if (state.sourceMap.pageCount !== state.book.pageCount)
      issue('Source Map page count does not match PDF');
    const checkPages = (values: number[]) => {
      if (values.some((page) => page > state.book.pageCount))
        issue('Page reference exceeds book page count');
    };
    checkPages([state.reader.pageNumber]);
    const highlightIds = new Set(state.highlights.map((item) => item.id));
    const noteIds = new Set(state.notes.map((item) => item.id));
    const chatIds = new Set(state.chat.map((item) => item.id));
    const chatPositions = new Map(state.chat.map((item, index) => [item.id, index]));
    const references = (values: string[] | undefined, set: Set<string>, label: string) => {
      if (values?.some((id) => !set.has(id))) issue(`Unresolved ${label} reference`);
    };
    for (const message of state.chat) {
      checkPages(message.pageNumber ? [message.pageNumber] : []);
      references(message.highlightIds, highlightIds, 'highlight');
      if (message.replyToMessageId) {
        const targetIndex = chatPositions.get(message.replyToMessageId) ?? -1;
        const messageIndex = chatPositions.get(message.id) ?? -1;
        if (
          message.role !== 'assistant' ||
          targetIndex < 0 ||
          targetIndex >= messageIndex ||
          state.chat[targetIndex].role !== 'user'
        )
          issue('Assistant reply must reference an earlier user message');
      }
    }
    const replies = state.chat.flatMap((message) =>
      message.replyToMessageId ? [message.replyToMessageId] : [],
    );
    if (new Set(replies).size !== replies.length)
      issue('A user message cannot have duplicate assistant replies');
    for (const note of state.notes) {
      checkPages(note.sourcePages ?? []);
      references(note.chatMessageIds, chatIds, 'chat');
      references(note.highlightIds, highlightIds, 'highlight');
    }
    for (const review of state.reviews) {
      checkPages(review.sourcePages);
      references(review.relatedHighlightIds, highlightIds, 'highlight');
      references(review.relatedNoteIds, noteIds, 'note');
      references(review.relatedChatMessageIds, chatIds, 'chat');
      if ((review.history?.length ?? 0) !== review.reviewCount)
        issue('Review count and history disagree');
      if (review.reviewCount === 0 && review.lastReviewedAt)
        issue('An unreviewed item cannot have a last-reviewed date');
      if (review.reviewCount > 0 && review.lastReviewedAt !== review.history?.at(-1)?.reviewedAt) {
        issue('Last-reviewed date does not match review history');
      }
      let previousTime = Date.parse(review.createdAt);
      for (const event of review.history ?? []) {
        const eventTime = Date.parse(event.reviewedAt);
        if (eventTime < previousTime) issue('Review history must be chronological');
        previousTime = eventTime;
      }
    }
    const assetIds = new Set<string>();
    for (const highlight of state.highlights) {
      checkPages([highlight.pageNumber]);
      if (assetIds.has(highlight.assetId))
        issue('A canonical crop asset must belong to one highlight');
      assetIds.add(highlight.assetId);
    }
    if (
      new Set(state.preferences.map((preference) => preference.text)).size !==
      state.preferences.length
    ) {
      issue('Duplicate preference text');
    }
  });
export type BundleState = z.infer<typeof BundleStateSchema>;
export interface BundleData {
  detached?:boolean;
  state: BundleState;
  pdf: Uint8Array;
  assets: Record<string, Uint8Array>;
}

const archivePath = z
  .string()
  .min(1)
  .max(500)
  .refine(
    (value) => !value.startsWith('/') && !value.includes('\\') && !value.split('/').includes('..'),
    'Invalid archive path',
  );
export const ManifestSchema = z.object({
  format: z.literal('autodidaction'),
  // Version support is checked separately, after a readable manifest is parsed.
  schemaVersion: z.string().min(1).max(30),
  ...timestamps,
  book: BookMetadataSchema,
  files: z.object({
    pdf: archivePath,
    sourceMap: archivePath,
    chat: archivePath,
    reviews: archivePath,
    preferences: archivePath,
    notes: archivePath,
    highlights: archivePath,
    history: archivePath,
  }),
  assets: z.array(
    z.object({
      id: IdSchema,
      path: archivePath,
      sha256: z.string().regex(/^[a-f0-9]{64}$/),
      byteSize: z.number().int().positive(),
      mimeType: z.enum(['image/png', 'image/webp']),
    }),
  ),
});
export type Manifest = z.infer<typeof ManifestSchema>;

export const newId = (): string => crypto.randomUUID();
export const nowISO = (): string => new Date().toISOString();

export function createEmptyState(book: BookMetadata, at = nowISO()): BundleState {
  return {
    schemaVersion: VERSION,
    book,
    reader: { bookId: book.id, pageNumber: 1, zoom: 1, lastOpenedAt: at },
    sourceMap: {
      schemaVersion: VERSION,
      bookId: book.id,
      provenance: 'empty',
      metadata: { title: book.title, author: book.author },
      pageCount: book.pageCount,
      toc: [],
      index: [],
    },
    chat: [],
    preferences: [],
    notes: [],
    reviews: [],
    highlights: [],
    history: [],
  };
}
