import { ChatMessageSchema, type ChatMessage } from '../domain';
import type { Environment } from '../app/Environment';

/** Append-only transcript boundary. WorkingRepository commits the full related state atomically. */
export class ChatRepository {
  constructor(private readonly environment: Environment) {}

  list(): ChatMessage[] {
    return structuredClone(this.environment.getSnapshot().data?.state.chat ?? []);
  }

  get(id: string): ChatMessage | undefined {
    return this.list().find((message) => message.id === id);
  }

  /** Resolve reply provenance inside the same transaction as the append. */
  async appendReply(userMessageId: string, value: ChatMessage): Promise<ChatMessage> {
    const proposed = ChatMessageSchema.parse(value);
    if (proposed.role !== 'assistant' || proposed.replyToMessageId !== userMessageId) {
      throw new Error('An assistant reply must identify its original user message.');
    }
    const data = await this.environment.update((state) => {
      if (state.book.id !== proposed.bookId)
        throw new Error('The active textbook changed before this reply could be saved.');
      const user = state.chat.find(
        (message) => message.id === userMessageId && message.role === 'user',
      );
      if (!user) throw new Error('The original user message is no longer available.');
      if (findChatAnswer(state.chat, userMessageId)) return;
      if (state.chat.some((message) => message.id === proposed.id))
        throw new Error('Chat message IDs must be unique.');
      state.chat.push(
        ChatMessageSchema.parse({
          ...proposed,
          pageNumber: user.pageNumber,
          sessionId: user.sessionId,
          highlightIds: user.highlightIds ? [...user.highlightIds] : undefined,
        }),
      );
    });
    return structuredClone(findChatAnswer(data.state.chat, userMessageId)!);
  }

  async append(value: ChatMessage): Promise<void> {
    const message = ChatMessageSchema.parse(value);
    await this.environment.update((state) => {
      if (state.book.id !== message.bookId)
        throw new Error('The active textbook changed before this message could be saved.');
      if (state.chat.some((item) => item.id === message.id))
        throw new Error('Chat message IDs must be unique.');
      state.chat.push(message);
    });
  }
}

/** Older v0.1 bundles may have adjacent user/assistant pairs without an explicit reply ID. */
export function findChatAnswer(
  chat: ChatMessage[],
  userMessageId: string,
): ChatMessage | undefined {
  const direct = chat.find(
    (message) => message.role === 'assistant' && message.replyToMessageId === userMessageId,
  );
  if (direct) return direct;
  const index = chat.findIndex(
    (message) => message.id === userMessageId && message.role === 'user',
  );
  const next = index >= 0 ? chat[index + 1] : undefined;
  return next?.role === 'assistant' && !next.replyToMessageId ? next : undefined;
}
