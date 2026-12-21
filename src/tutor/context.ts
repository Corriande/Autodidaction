import { addReadingContext, protectAnswers } from '../reading/context';
import { appClock } from '../learning/clock';
import { getDueReviews } from '../learning/scheduler';
import {
  TutorResponseSchema,
  newId,
  type BundleData,
  type ChatMessage,
  type IndexEntry,
  type TutorRequest,
  type TutorResponse,
} from '../domain';
import type { PdfReader } from '../reader/PdfReader';
import { getSectionForPage, getTOCNeighborhood, normalizeIndexTerm } from '../source/sourceMap';

export const CONTEXT_LIMITS = {
  pageText: 18000,
  selectedText: 4000,
  chatMessages: 8,
  chatCharacters: 12000,
  notes: 6,
  reviews: 6,
  indexEntries: 6,
  reviewPages: 10,
  reviewHighlights: 5,
  reviewNotes: 20,
  reviewChat: 30,
} as const;

export interface BuildTutorOptions {
  data: BundleData;
  reader: PdfReader;
  userMessage: string;
  selectedText?: string;
  highlightId?: string;
  noteIds?: string[];
  reviewId?: string;
  purpose?: TutorRequest['purpose'];
  visual?: boolean;
}

/** Stored order remains canonical, including turns sharing a controlled timestamp. */
export function reduceChat(
  chat: ChatMessage[],
  maxMessages: number = CONTEXT_LIMITS.chatMessages,
  characterBudget: number = CONTEXT_LIMITS.chatCharacters,
): ChatMessage[] {
  if (
    !Number.isInteger(maxMessages) ||
    maxMessages < 1 ||
    !Number.isInteger(characterBudget) ||
    characterBudget < 1
  ) {
    throw new Error('Invalid chat context budget.');
  }
  let remaining = characterBudget;
  const result: ChatMessage[] = [];
  for (const message of chat.slice(-maxMessages).reverse()) {
    if (remaining === 0) break;
    const content = message.content.slice(-remaining);
    result.unshift({
      ...message,
      content,
      ...(message.highlightIds ? { highlightIds: [...message.highlightIds] } : {}),
    });
    remaining -= content.length;
  }
  return result;
}

export function bytesToImageDataUrl(bytes: Uint8Array): string {
  const mime = bytes[0] === 137 && bytes[1] === 80 ? 'image/png' : 'image/webp';
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  }
  return `data:${mime};base64,${btoa(binary)}`;
}

const flattenIndex = (entries: IndexEntry[]): IndexEntry[] =>
  entries.flatMap((entry) => [entry, ...flattenIndex(entry.subentries ?? [])]);

/** The same source retrieval powers the visible review evidence panel and model request. */
export async function buildReviewContext(
  data: BundleData,
  reader: PdfReader,
  reviewId: string,
): Promise<NonNullable<TutorRequest['reviewContext']>> {
  const state = data.state,
    review = state.reviews.find((item) => item.id === reviewId);
  if (!review) throw new Error('The selected review no longer exists.');
  if (reader.book.id !== state.book.id) throw new Error('Reader and review source do not match.');
  const pages = await Promise.all(
    [...new Set(review.sourcePages)].slice(0, CONTEXT_LIMITS.reviewPages).map(async (page) => {
      const context = await reader.pageContext(page);
      return { ...context, text: context.text?.slice(0, CONTEXT_LIMITS.pageText) };
    }),
  );
  const highlights = (review.relatedHighlightIds ?? [])
    .slice(0, CONTEXT_LIMITS.reviewHighlights)
    .map((id) => {
      const highlight = state.highlights.find((item) => item.id === id);
      if (!highlight) throw new Error('A review highlight reference no longer exists.');
      const bytes = data.assets[highlight.assetId];
      if (!bytes?.byteLength) throw new Error('A review highlight is missing its original crop.');
      return { highlight: structuredClone(highlight), image: bytesToImageDataUrl(bytes) };
    });
  const notes = (review.relatedNoteIds ?? []).slice(0, CONTEXT_LIMITS.reviewNotes).map((id) => {
    const note = state.notes.find((item) => item.id === id);
    if (!note) throw new Error('A review learning-note reference no longer exists.');
    return structuredClone(note);
  });
  const requestedChat = new Set(
    (review.relatedChatMessageIds ?? []).slice(0, CONTEXT_LIMITS.reviewChat),
  );
  const chat = state.chat
    .filter((message) => requestedChat.has(message.id))
    .map((message) => ({
      ...structuredClone(message),
      content: message.content.slice(0, CONTEXT_LIMITS.selectedText),
    }));
  if (chat.length !== requestedChat.size)
    throw new Error('A review chat reference no longer exists.');
  return { reviewId, pages, highlights, notes, chat };
}

export function requiresVisualInspection(message: string) {
  return /\b(?:this|the|that|in|attached|inspect|describe|explain|read|interpret|see)\s+(?:highlighted |selected )?(?:diagram|figure|graph|visual layout|image|picture|illustration|chart|plot)\b/i.test(
    message,
  );
}

/** Source-first request assembly. Providers receive no PDF bytes or mutable repositories. */
export async function buildTutorRequest(options: BuildTutorOptions): Promise<TutorRequest> {
  return (await assembleTutorRequest(options)).request;
}

export async function assembleTutorRequest(options: BuildTutorOptions) {
  const { data, reader, selectedText, highlightId, noteIds = [], reviewId } = options;
  const state = data.state,
    userMessage = options.userMessage.trim();
  if (!userMessage || userMessage.length > 20000)
    throw new Error('Enter a message of 1–20,000 characters.');
  if (reader.book.id !== state.book.id) throw new Error('Reader and tutor source do not match.');
  const highlight = highlightId
    ? state.highlights.find((item) => item.id === highlightId)
    : undefined;
  if (highlightId && !highlight) throw new Error('The selected highlight no longer exists.');
  const review = reviewId ? state.reviews.find((item) => item.id === reviewId) : undefined;
  if (reviewId && !review) throw new Error('The selected review no longer exists.');
  if (noteIds.some((id) => !state.notes.some((note) => note.id === id)))
    throw new Error('A selected learning note no longer exists.');
  const selectedNotePage = noteIds
    .map((id) => state.notes.find((note) => note.id === id)?.sourcePages?.[0])
    .find((page) => page !== undefined);
  const pageNumber =
    highlight?.pageNumber ?? review?.sourcePages[0] ?? selectedNotePage ?? state.reader.pageNumber;
  const needsPageImage =
    !highlight &&
    (options.visual ??
      (requiresVisualInspection(userMessage) ||
        /\b(equation|diagram|figure|table|graph|visual layout)\b/i.test(userMessage)));
  const context = await reader.pageContext(pageNumber, {
    image: needsPageImage,
    selectedText: selectedText?.slice(0, CONTEXT_LIMITS.selectedText),
  });
  const section = getSectionForPage(state.sourceMap, pageNumber);
  const lexicalContext = normalizeIndexTerm(
    `${userMessage} ${selectedText ?? ''} ${section?.title ?? ''}`,
  );
  const indexEntries = flattenIndex(state.sourceMap.index)
    .filter((entry) => lexicalContext.includes(normalizeIndexTerm(entry.term)))
    .slice(0, CONTEXT_LIMITS.indexEntries)
    .map((entry) => ({ ...entry, pages: [...entry.pages], subentries: [] }));
  const selectedNoteIds = new Set([...noteIds, ...(review?.relatedNoteIds ?? [])]);
  const notes = state.notes
    .filter(
      (note) =>
        selectedNoteIds.has(note.id) ||
        note.sourcePages?.includes(pageNumber) ||
        (highlight && note.highlightIds?.includes(highlight.id)),
    )
    .sort(
      (a, b) =>
        Number(selectedNoteIds.has(b.id)) - Number(selectedNoteIds.has(a.id)) ||
        b.updatedAt.localeCompare(a.updatedAt) ||
        a.id.localeCompare(b.id),
    )
    .slice(0, CONTEXT_LIMITS.notes);
  const relevantNoteIds = new Set(notes.map((note) => note.id));
  const reviews = state.reviews
    .filter(
      (item) =>
        item.id === reviewId ||
        item.sourcePages.includes(pageNumber) ||
        (highlight && item.relatedHighlightIds?.includes(highlight.id)) ||
        item.relatedNoteIds?.some((id) => relevantNoteIds.has(id)),
    )
    .sort(
      (a, b) =>
        Number(b.id === reviewId) - Number(a.id === reviewId) ||
        b.priority - a.priority ||
        a.id.localeCompare(b.id),
    )
    .slice(0, CONTEXT_LIMITS.reviews);
  const dueReviewIds = getDueReviews(reviews, appClock.now()).map((r) => r.id);
  const practiceContext = state.practice
    ?.filter((e) => e.page === pageNumber)
    .slice(-4)
    .map((e) => ({
      id: e.id,
      page: e.page,
      number: e.number,
      question: e.question.slice(0, 2000),
      attempts: e.attempts.length,
      completed: !!e.completedAt,
    }));
  const request: TutorRequest = {
    ...(dueReviewIds.length ? { dueReviewIds } : {}),
    ...(practiceContext?.length ? { practiceContext } : {}),
    bookId: state.book.id,
    pageCount: state.book.pageCount,
    requestId: newId(),
    userMessage,
    pageContext: { ...context, text: context.text?.slice(0, CONTEXT_LIMITS.pageText) },
    sourceContext: {
      title: state.book.title,
      ...(section ? { section: { ...section, children: [] } } : {}),
      neighborhood: getTOCNeighborhood(state.sourceMap, pageNumber),
      indexEntries,
    },
    learnerContext: {
      preferences: structuredClone(state.preferences),
      notes: structuredClone(notes),
      reviews: structuredClone(reviews),
    },
    recentChat: reduceChat(state.chat),
    purpose: options.purpose ?? 'chat',
  };
  if (highlight) {
    const crop = data.assets[highlight.assetId];
    if (!crop?.byteLength) throw new Error('The selected highlight is missing its original crop.');
    request.selectedHighlights = [
      { highlight: structuredClone(highlight), image: bytesToImageDataUrl(crop) },
    ];
  }
  if (review) request.reviewContext = await buildReviewContext(data, reader, review.id);
  for (const m of [...request.recentChat, ...(request.reviewContext?.chat ?? [])]) {
    delete m.proposals;
    delete m.parts;
    delete m.interaction;
    delete m.web;
  }
  addReadingContext(request, state);
  const answerWithheld = protectAnswers(request, state);
  return { request, answerWithheld };
}

export const validateTutorResponse = (value: unknown): TutorResponse =>
  TutorResponseSchema.parse(value);
