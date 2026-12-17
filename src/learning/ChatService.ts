import {
  ChatMessageSchema,
  newId,
  nowISO,
  type ChatMessage,
  type TutorProvider,
  type TutorResponse,
} from '../domain';
import { noVisionMessage } from '../tutor/providers';
import type { Environment } from '../app/Environment';
import {
  buildTutorRequest,
  requiresVisualInspection,
  validateTutorResponse,
  type BuildTutorOptions,
} from '../tutor/context';
import { ChatRepository, findChatAnswer } from './ChatRepository';

export type ChatOptions = Omit<BuildTutorOptions, 'data' | 'reader' | 'userMessage'>;

/** Persist-before-inference send flow; retries reuse durable user-message identity. */
export class ChatService {
  readonly repository: ChatRepository;
  private queue: Promise<unknown> = Promise.resolve();
  private readonly sessionId = newId();
  private readonly optionsByMessage = new Map<string, ChatOptions>();

  constructor(
    private readonly environment: Environment,
    private readonly provider: TutorProvider,
    private readonly clock: () => string = nowISO,
  ) {
    this.repository = new ChatRepository(environment);
  }

  private serialize<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.queue.then(operation);
    this.queue = result.catch(() => {});
    return result;
  }

  send(content: string, options: ChatOptions = {}): Promise<TutorResponse> {
    const selection = this.provider.selectionVersion;
    const initiatingBookId = this.environment.getSnapshot().data?.state.book.id;
    return this.serialize(async () => {
      const snapshot = this.environment.getSnapshot();
      if (!snapshot.data || !snapshot.reader)
        throw new Error('Open a textbook before asking the tutor.');
      if (!initiatingBookId || snapshot.data.state.book.id !== initiatingBookId) {
        throw new Error('The active textbook changed before this queued question could be sent.');
      }
      const text = content.trim();
      if (!text || text.length > 20000) throw new Error('Enter a message of 1–20,000 characters.');
      const state = snapshot.data.state;
      const highlight = options.highlightId
        ? state.highlights.find((item) => item.id === options.highlightId)
        : undefined;
      if (options.highlightId && !highlight)
        throw new Error('The selected highlight no longer exists.');
      const review = options.reviewId
        ? state.reviews.find((item) => item.id === options.reviewId)
        : undefined;
      if (options.reviewId && !review) throw new Error('The selected review no longer exists.');
      const notePage = options.noteIds
        ?.map((id) => state.notes.find((note) => note.id === id)?.sourcePages?.[0])
        .find((page) => page !== undefined);
      const user = ChatMessageSchema.parse({
        id: newId(),
        bookId: state.book.id,
        role: 'user',
        content: text,
        createdAt: this.clock(),
        sessionId: this.sessionId,
        pageNumber:
          highlight?.pageNumber ?? review?.sourcePages[0] ?? notePage ?? state.reader.pageNumber,
        ...(highlight ? { highlightIds: [highlight.id] } : {}),
      });
      await this.repository.append(user);
      this.optionsByMessage.set(user.id, structuredClone(options));
      return this.respondTo(user, selection);
    });
  }

  retry(userMessageId: string): Promise<TutorResponse> {
    const selection = this.provider.selectionVersion;
    return this.serialize(async () => {
      const user = this.repository.get(userMessageId);
      if (!user || user.role !== 'user')
        throw new Error('The original user message is not available in this textbook.');
      const existing = findChatAnswer(this.repository.list(), userMessageId);
      if (existing) return { message: existing.content, proposals: [] };
      return this.respondTo(user, selection);
    });
  }

  private async respondTo(
    user: ChatMessage,
    selection: number | undefined,
  ): Promise<TutorResponse> {
    const snapshot = this.environment.getSnapshot();
    if (!snapshot.data || !snapshot.reader || snapshot.data.state.book.id !== user.bookId) {
      throw new Error(
        'The active textbook changed. Return to the original book to retry this message.',
      );
    }
    const currentUser = snapshot.data.state.chat.find(
      (message) => message.id === user.id && message.role === 'user',
    );
    if (!currentUser) throw new Error('The original user message is no longer available.');
    const data = structuredClone(snapshot.data);
    data.state.reader.pageNumber = currentUser.pageNumber ?? data.state.reader.pageNumber;
    // The current question appears once as userMessage, never again in recentChat.
    data.state.chat = data.state.chat.filter((message) => message.id !== user.id);
    const remembered = { ...(this.optionsByMessage.get(user.id) ?? {}) };
    // A learner may delete source evidence while a failed turn waits for retry.
    // Its durable references are authoritative; transient options must not revive it.
    delete remembered.highlightId;
    if (
      remembered.reviewId &&
      !data.state.reviews.some((review) => review.id === remembered.reviewId)
    ) {
      delete remembered.reviewId;
      remembered.purpose = 'chat';
    }
    remembered.noteIds = remembered.noteIds?.filter((id) =>
      data.state.notes.some((note) => note.id === id),
    );
    const highlightId = currentUser.highlightIds?.find((id) =>
      data.state.highlights.some((highlight) => highlight.id === id),
    );
    if (this.provider.getCapabilities?.().vision === false) {
      if (remembered.visual || requiresVisualInspection(currentUser.content))
        throw new Error(noVisionMessage);
      remembered.visual = false;
    }
    const request = await buildTutorRequest({
      ...remembered,
      data,
      reader: snapshot.reader,
      userMessage: currentUser.content,
      ...(highlightId ? { highlightId } : {}),
    });
    if (selection !== this.provider.selectionVersion) {
      throw new Error(
        'The tutor changed before sending. Retry to send this question to the selected provider.',
      );
    }
    const response = validateTutorResponse(await this.provider.respond(request));
    const current = this.environment.getSnapshot().data;
    if (
      !current ||
      current.state.book.id !== user.bookId ||
      !current.state.chat.some((message) => message.id === user.id)
    ) {
      throw new Error(
        'The learning environment changed while the tutor was responding. The response was not saved to a different book.',
      );
    }
    const existing = findChatAnswer(current.state.chat, user.id);
    if (existing) return { message: existing.content, proposals: [] };
    const answer = ChatMessageSchema.parse({
      id: newId(),
      bookId: user.bookId,
      role: 'assistant',
      content: response.message,
      createdAt: this.clock(),
      sessionId: user.sessionId,
      pageNumber: user.pageNumber,
      replyToMessageId: user.id,
    });
    const saved = await this.repository.appendReply(user.id, answer);
    this.optionsByMessage.delete(user.id);
    return saved.id === answer.id ? response : { message: saved.content, proposals: [] };
  }
}
