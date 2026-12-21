import { unlinkReceipt, type CommitReceipt } from './proposalSchema';
import {
  ReviewItemSchema,
  ReviewProposalSchema,
  ReviewReassessmentProposalSchema,
  newId,
  nowISO,
  type BundleState,
  type ReviewItem,
  type ReviewProposal,
  type ReviewReassessmentProposal,
} from '../domain';
import type { Environment } from '../app/Environment';
import { getDueReviews, scheduleReview } from './scheduler';
import { getSectionForPage } from '../source/sourceMap';

function validateProposal(value: unknown, state: BundleState): ReviewProposal {
  const proposal = ReviewProposalSchema.parse(value);
  if (!proposal.sourcePages.length)
    throw new Error('Choose at least one textbook page for this review.');
  if (proposal.sourcePages.some((page) => page > state.book.pageCount))
    throw new Error('A review source page is outside this textbook.');
  if (
    proposal.relatedHighlightIds?.some(
      (id) => !state.highlights.some((highlight) => highlight.id === id),
    )
  )
    throw new Error('A review highlight reference no longer exists.');
  if (proposal.relatedNoteIds?.some((id) => !state.notes.some((note) => note.id === id)))
    throw new Error('A review learning-note reference no longer exists.');
  if (
    proposal.relatedChatMessageIds?.some((id) => !state.chat.some((message) => message.id === id))
  )
    throw new Error('A review chat reference no longer exists.');
  return {
    ...proposal,
    sourcePages: [...new Set(proposal.sourcePages)],
    ...(proposal.relatedHighlightIds
      ? { relatedHighlightIds: [...new Set(proposal.relatedHighlightIds)] }
      : {}),
    ...(proposal.relatedNoteIds ? { relatedNoteIds: [...new Set(proposal.relatedNoteIds)] } : {}),
    ...(proposal.relatedChatMessageIds
      ? { relatedChatMessageIds: [...new Set(proposal.relatedChatMessageIds)] }
      : {}),
  };
}

/** Review priority means worth returning to soon. Only application code sets scheduling fields. */
export class ReviewRepository {
  constructor(
    private readonly environment: Environment,
    private readonly clock: () => string = nowISO,
  ) {}

  list(): ReviewItem[] {
    return structuredClone(this.environment.getSnapshot().data?.state.reviews ?? []);
  }
  get(id: string): ReviewItem | undefined {
    return this.list().find((review) => review.id === id);
  }
  due(at = this.clock()): ReviewItem[] {
    return getDueReviews(this.list(), at);
  }

  private activeState(): BundleState {
    const state = this.environment.getSnapshot().data?.state;
    if (!state) throw new Error('Open a textbook before creating a review.');
    return state;
  }
  draftFromProposal(value: unknown): ReviewProposal {
    return validateProposal(value, this.activeState());
  }
  manualDraft(highlightId?: string): ReviewProposal {
    const state = this.activeState(),
      pageNumber = state.reader.pageNumber;
    return validateProposal(
      {
        type: 'review',
        topic: getSectionForPage(state.sourceMap, pageNumber)?.title ?? `Page ${pageNumber}`,
        priority: 0.6,
        reason: 'Worth returning to after reading.',
        sourcePages: [pageNumber],
        relatedHighlightIds: highlightId ? [highlightId] : [],
        relatedNoteIds: state.notes
          .filter((note) => note.sourcePages?.includes(pageNumber))
          .slice(0, 20)
          .map((note) => note.id),
        relatedChatMessageIds: state.chat.slice(-8).map((message) => message.id),
      },
      state,
    );
  }

  async create(value: ReviewProposal, receipt?: CommitReceipt): Promise<ReviewItem> {
    const bookId = this.activeState().book.id,
      at = this.clock(),
      id = newId();
    const result = await this.environment.update((state) => {
      if (state.book.id !== bookId) throw new Error('The active textbook changed.');
      const proposal = validateProposal(value, state);
      receipt?.(state, id);
      state.reviews.push(
        ReviewItemSchema.parse({
          ...proposal,
          id,
          bookId,
          createdAt: at,
          updatedAt: at,
          nextReviewAt: scheduleReview(proposal.priority, at),
          reviewCount: 0,
          history: [],
        }),
      );
    });
    return structuredClone(result.state.reviews.find((review) => review.id === id)!);
  }

  async update(id: string, value: ReviewProposal): Promise<ReviewItem> {
    const bookId = this.activeState().book.id,
      at = this.clock();
    const result = await this.environment.update((state) => {
      if (state.book.id !== bookId) throw new Error('The active textbook changed.');
      const index = state.reviews.findIndex((review) => review.id === id);
      if (index < 0) throw new Error('This review no longer exists.');
      const proposal = validateProposal(value, state),
        existing = state.reviews[index];
      state.reviews[index] = ReviewItemSchema.parse({
        ...existing,
        ...proposal,
        updatedAt: at,
        nextReviewAt:
          existing.priority === proposal.priority
            ? existing.nextReviewAt
            : scheduleReview(proposal.priority, at),
      });
    });
    return structuredClone(result.state.reviews.find((review) => review.id === id)!);
  }

  async reassess(id: string, value: ReviewReassessmentProposal): Promise<ReviewItem> {
    const bookId = this.activeState().book.id,
      proposal = ReviewReassessmentProposalSchema.parse(value),
      at = this.clock();
    const result = await this.environment.update((state) => {
      if (state.book.id !== bookId) throw new Error('The active textbook changed.');
      const index = state.reviews.findIndex((review) => review.id === id);
      if (index < 0) throw new Error('This review no longer exists.');
      const existing = state.reviews[index];
      if (Date.parse(at) < Date.parse(existing.lastReviewedAt ?? existing.createdAt))
        throw new Error('Review time cannot precede its existing history.');
      const nextReviewAt = scheduleReview(proposal.priority, at);
      state.reviews[index] = ReviewItemSchema.parse({
        ...existing,
        priority: proposal.priority,
        reason: proposal.reason,
        updatedAt: at,
        lastReviewedAt: at,
        nextReviewAt,
        reviewCount: existing.reviewCount + 1,
        history: [
          ...(existing.history ?? []),
          {
            reviewedAt: at,
            previousPriority: existing.priority,
            priority: proposal.priority,
            reason: proposal.reason,
            nextReviewAt,
          },
        ],
      });
    });
    return structuredClone(result.state.reviews.find((review) => review.id === id)!);
  }

  async delete(id: string): Promise<void> {
    const bookId = this.activeState().book.id;
    await this.environment.update((state) => {
      if (state.book.id !== bookId) throw new Error('The active textbook changed.');
      if (!state.reviews.some((review) => review.id === id))
        throw new Error('This review no longer exists.');
      unlinkReceipt(state, id);
      state.reviews = state.reviews.filter((review) => review.id !== id);
    });
  }
}
