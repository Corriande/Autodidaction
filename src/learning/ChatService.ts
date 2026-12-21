import { checkQuery } from '../search/contracts';
import { webSearch } from '../search/client';
import { searchTurn } from '../search/orchestrate';
import {
  InteractionSchema,
  validEvent,
  eventSummary,
  findComponent,
} from '../interactive/contracts';
import { recordAttempt } from './practice';
import { ConsentService, createProposal } from './consent';
import { DraftSchema, type Proposal } from './proposalSchema';
import { localTurn, type LocalTurn } from './conversation';
import type { Region } from '../domain';
import {
  ChatMessageSchema,
  newId,
  nowISO,
  type ChatMessage,
  type TutorProvider,
  type TutorResponse,
} from '../domain';
import { prepareTurn } from '../tutor/prepareTurn';
import { extraction } from '../extraction/service';
import type { Environment } from '../app/Environment';
import { buildTutorRequest, validateTutorResponse, type BuildTutorOptions } from '../tutor/context';
import { ChatRepository, findChatAnswer } from './ChatRepository';

export type ChatOptions = Omit<BuildTutorOptions, 'data' | 'reader' | 'userMessage'> & {
  selectedRegion?: Region;
};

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
    const route = extraction.getSnapshot().version;
    const { reader: initiatingReader, data: initiatingData } = this.environment.getSnapshot();
    const initiatingBookId = initiatingData?.state.book.id;
    const initiatingPage = initiatingData?.state.reader.pageNumber;
    // A slow preceding turn must not move a selection onto another page or a replacement book.
    options = structuredClone(options);
    return this.serialize(async () => {
      const snapshot = this.environment.getSnapshot();
      if (!snapshot.data || !snapshot.reader)
        throw new Error('Open a textbook before asking the tutor.');
      if (
        !initiatingBookId ||
        snapshot.data.state.book.id !== initiatingBookId ||
        snapshot.reader !== initiatingReader
      ) {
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
      const pageNumber =
        highlight?.pageNumber ?? review?.sourcePages[0] ?? notePage ?? initiatingPage;
      if ((options.selectedRegion || options.selectedText) && pageNumber !== initiatingPage)
        throw Error('Select the passage on the referenced page and try again.');
      const user = ChatMessageSchema.parse({
        id: newId(),
        bookId: state.book.id,
        role: 'user',
        content: text,
        createdAt: this.clock(),
        sessionId: this.sessionId,
        pageNumber,
        ...(highlight ? { highlightIds: [highlight.id] } : {}),
      });
      await this.repository.append(user);
      this.optionsByMessage.set(user.id, structuredClone(options));
      if (!options.purpose || options.purpose === 'chat') {
        if (/^stop suggesting (?:memory|notes|preferences)[.!]?$/i.test(text)) {
          this.suggestions = false;
          return this.localReply(user, {
            message: 'Suggestions paused. Say “Resume suggestions” to turn them back on.',
          });
        }
        if (/^resume suggestions[.!]?$/i.test(text)) {
          this.suggestions = true;
          return this.localReply(user, { message: 'Suggestions enabled.' });
        }
        const local = await localTurn(this.environment, user, options.selectedRegion);
        if (local) return this.localReply(user, local);
      }
      return this.respondTo(user, selection, route);
    });
  }

  search(input: string) {
    const version = webSearch.getSnapshot().version,
      selection = this.provider.selectionVersion;
    const { reader, data } = this.environment.getSnapshot();
    const current = () =>
      !!reader &&
      this.environment.getSnapshot().reader === reader &&
      version === webSearch.getSnapshot().version &&
      selection === this.provider.selectionVersion;
    return this.serialize(async () => {
      const unavailable = webSearch.unavailable();
      if (!data || !reader || !current() || unavailable || !this.provider.getCapabilities?.().tools)
        throw Error(
          unavailable || 'Search is unavailable. Check Models before confirming a new search.',
        );
      const page = data.state.reader.pageNumber;
      const query = checkQuery(input, data.state, await reader.getText(page));
      if (!current()) throw Error('The textbook or connection changed. Confirm a new query.');
      const user: ChatMessage = {
        id: newId(),
        bookId: data.state.book.id,
        pageNumber: page,
        sessionId: this.sessionId,
        role: 'user',
        createdAt: this.clock(),
        content: 'Search web for ' + query,
      };
      await this.repository.append(user);
      const controller = (this.active = new AbortController());
      const cancel = () => {
        if (!current()) controller.abort();
      };
      const off = [webSearch.subscribe(cancel), this.environment.subscribe(cancel)];
      const result = await (async () => {
        try {
          if (!current()) throw Error('The book or connection changed.');
          const request = await buildTutorRequest({
            data,
            reader,
            userMessage: user.content,
            visual: false,
          });
          return await searchTurn(
            request,
            query,
            this.provider,
            (q, n, signal) => webSearch.run(q, n, signal),
            controller.signal,
            current,
          );
        } catch (error) {
          const reason =
            controller.signal.aborted || !current()
              ? 'Search cancelled.'
              : error instanceof Error && !('issues' in error)
                ? error.message.slice(0, 300)
                : 'Search returned invalid evidence.';
          return {
            message: reason + ' No new citation was saved. You can continue with the textbook.',
          };
        } finally {
          for (const stop of off) stop();
          this.active = undefined;
        }
      })();
      if (this.environment.getSnapshot().reader !== reader)
        throw Error('The active book changed. Search discarded.');
      const answer = await this.repository.appendReply(user.id, {
        id: newId(),
        bookId: user.bookId,
        role: 'assistant',
        createdAt: this.clock(),
        replyToMessageId: user.id,
        content: result.message,
        ...('web' in result ? { web: result.web } : {}),
      });
      return { message: answer.content };
    });
  }

  submit(
    componentId: string,
    attempt: number,
    choice: { answer?: string; values?: Record<string, number> },
  ) {
    const selection = this.provider.selectionVersion,
      route = extraction.getSnapshot().version;
    const reader = this.environment.getSnapshot().reader;
    return this.serialize(async () => {
      const id = newId(),
        at = this.clock();
      const saved = await this.environment.update((state) => {
        const component = findComponent(state.chat, componentId);
        if (
          !reader ||
          this.environment.getSnapshot().reader !== reader ||
          !component ||
          state.book.id !== component.bookId
        )
          throw Error('This activity is no longer available in the selected book.');
        const prior = state.chat.filter((m) => m.interaction?.componentId === componentId);
        if (
          prior.length + 1 !== attempt ||
          (prior.length && !findChatAnswer(state.chat, prior.at(-1)!.id))
        )
          throw Error('Already submitted. Check the existing answer or retry its feedback.');
        const event = InteractionSchema.parse({
          id: newId(),
          at,
          componentId,
          version: 1,
          attempt,
          kind: component.spec.kind,
          answer: choice.answer,
          values: choice.values,
        });
        if (!validEvent(component, event)) throw Error('Invalid selection for this activity.');
        const content = eventSummary(component, event);
        state.chat.push(
          ChatMessageSchema.parse({
            id,
            role: 'user',
            createdAt: at,
            content,
            sessionId: this.sessionId,
            pageNumber: component.page,
            bookId: state.book.id,
            interaction: event,
          }),
        );
        if (component.practiceId) {
          const exercise = state.practice?.find((e) => e.id === component.practiceId);
          if (!exercise) throw Error('This practice question is no longer available.');
          recordAttempt(state, exercise, content, id);
        }
      });
      return this.respondTo(
        saved.state.chat.find((m) => m.id === id)!,
        selection,
        route,
      );
    });
  }

  retry(userMessageId: string): Promise<TutorResponse> {
    const selection = this.provider.selectionVersion;
    const route = extraction.getSnapshot().version;
    return this.serialize(async () => {
      const user = this.repository.get(userMessageId);
      if (!user || user.role !== 'user')
        throw new Error('The original user message is not available in this textbook.');
      const existing = findChatAnswer(this.repository.list(), userMessageId);
      if (existing) return { message: existing.content, proposals: [] };
      return this.respondTo(user, selection, route);
    });
  }

  private suggestions = true;

  private async localReply(user: ChatMessage, turn: LocalTurn): Promise<TutorResponse> {
    const state = this.environment.getSnapshot().data!.state;
    const draft =
      turn.draft &&
      createProposal(
        state,
        user,
        turn.draft,
        'Requested in your message on PDF page ' + user.pageNumber + '.',
      );
    const answer = await this.repository.appendReply(user.id, {
      role: 'assistant',
      bookId: user.bookId,
      content: turn.message,
      id: newId(),
      createdAt: this.clock(),
      replyToMessageId: user.id,
      ...(draft ? { proposals: [draft] } : {}),
    });
    if (draft && turn.direct && answer.proposals?.[0]?.id === draft.id)
      await new ConsentService(this.environment).accept(answer.id, draft.id, draft.revision);
    this.optionsByMessage.delete(user.id);
    return { message: answer.content };
  }

  private active?: AbortController;
  cancel() {
    this.active?.abort(new Error('Request cancelled. Retry when ready.'));
  }
  private async respondTo(user: ChatMessage, selection: number | undefined, route: number) {
    if (selection !== this.provider.selectionVersion || route !== extraction.getSnapshot().version)
      throw new Error('The tutor changed before sending. Retry to use the selected connection.');
    const controller = new AbortController();
    this.active = controller;
    const reader = this.environment.getSnapshot().reader;
    const generation = extraction.getSnapshot().version;
    const unsubscribe = this.environment.subscribe(() => {
      if (this.environment.getSnapshot().reader !== reader)
        controller.abort(
          new Error('The learning environment changed. Retry in the original book.'),
        );
    });
    const stop = extraction.subscribe(() => {
      if (generation !== extraction.getSnapshot().version)
        controller.abort(new Error('Extraction settings changed. Retry when ready.'));
    });
    try {
      return await this.runTurn(user, selection, controller.signal);
    } finally {
      unsubscribe();
      stop();
      this.active = undefined;
    }
  }

  private async runTurn(
    user: ChatMessage,
    selection: number | undefined,
    signal: AbortSignal,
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
    const { request, source } = await prepareTurn(
      {
        ...remembered,
        data,
        reader: snapshot.reader,
        userMessage: currentUser.content,
        ...(highlightId ? { highlightId } : {}),
      },
      this.provider.getCapabilities?.().vision ?? true,
      signal,
    );
    if (selection !== this.provider.selectionVersion) {
      throw new Error(
        'The tutor changed before sending. Retry to send this question to the selected provider.',
      );
    }
    if (currentUser.interaction) {
      const component = findComponent(data.state.chat, currentUser.interaction.componentId);
      if (!component) throw Error('The original activity is missing.');
      request.interaction = { component, event: currentUser.interaction };
    }
    if (!this.suggestions) request.allowSuggestions = false;
    const response = validateTutorResponse(await this.provider.respond(request, signal));
    signal.throwIfAborted();
    if (selection !== this.provider.selectionVersion)
      throw new Error('The tutor changed. Retry when ready.');
    if (source.method === 'ocr' || source.method === 'vision') {
      const provenance = source.method === 'ocr' ? 'OCR transcription' : 'Derived vision analysis';
      const prefix =
        provenance +
        ' · PDF page ' +
        source.page +
        (source.warning ? ' · ' + source.warning : '') +
        '\n\n';
      response.message = prefix + response.message;
      if (response.parts) {
        const first = response.parts.find((p) => p.kind === 'text');
        if (first) first.text = prefix + first.text;
      }
    }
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
    const proposals: Proposal[] = [];
    if (request.purpose === 'chat' && this.suggestions) {
      const existing = current.state.chat.flatMap((m) => m.proposals ?? []);
      for (const raw of (response.proposals ?? []).slice(0, 5)) {
        const draft = DraftSchema.safeParse(raw);
        if (!draft.success) continue;
        if (
          [...existing, ...proposals].some(
            (p) => JSON.stringify(p.draft) === JSON.stringify(draft.data),
          )
        )
          continue;
        try {
          proposals.push(
            createProposal(current.state, currentUser, draft.data, response.message.slice(0, 500)),
          );
        } catch {
          /* An invalid suggestion cannot invalidate usable conversational text. */
        }
      }
    }
    const answer = ChatMessageSchema.parse({
      ...(proposals.length ? { proposals } : {}),
      ...(response.parts ? { parts: response.parts } : {}),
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
