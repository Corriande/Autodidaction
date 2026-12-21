import { createCanvas } from '@napi-rs/canvas';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import {
  BundleStateSchema,
  newId,
  type TutorProvider,
  type TutorRequest,
  type TutorResponse,
} from '../src/domain';
import { ChatRepository, findChatAnswer } from '../src/learning/ChatRepository';
import { ChatService } from '../src/learning/ChatService';
import { HighlightRepository } from '../src/learning/HighlightRepository';
import { Environment } from '../src/app/Environment';
import { WorkingRepository } from '../src/persistence/WorkingRepository';
import { deleteDatabase } from '../src/persistence/database';
import { MockTutorProvider } from '../src/tutor/MockTutorProvider';
import { exportBundle, importBundle } from '../src/bundle/bundle';
import { FIXED_TIME, sampleBundle } from './sampleBundle';

const environments: Environment[] = [],
  names: string[] = [];
async function setup(populated = false) {
  const name = `chat-${newId()}`;
  names.push(name);
  const env = new Environment(new WorkingRepository(name));
  environments.push(env);
  const data = await sampleBundle(populated);
  data.state.reader.pageNumber = 6;
  await env.replace(data);
  return { env, data };
}
afterEach(async () => {
  for (const env of environments.splice(0)) await env.getSnapshot().reader?.destroy();
  for (const name of names.splice(0)) await deleteDatabase(name);
});

describe('append-oriented durable chat', () => {
  it('persists each user before provider invocation and each answer afterward with UUIDs and fixed timestamps', async () => {
    const { env } = await setup();
    const requests: TutorRequest[] = [];
    const provider: TutorProvider = {
      async respond(request) {
        requests.push(request);
        const persisted = (await new WorkingRepository(env.repository.name).load())!.state.chat;
        expect(persisted.at(-1)).toMatchObject({ role: 'user', content: request.userMessage });
        expect(request.recentChat.some((item) => item.id === persisted.at(-1)!.id)).toBe(false);
        return { message: `Answer ${requests.length}`, proposals: [] };
      },
    };
    const service = new ChatService(env, provider, () => FIXED_TIME);
    await service.send('First question');
    await service.send('Second question');
    const chat = service.repository.list();
    expect(chat.map((item) => item.role)).toEqual(['user', 'assistant', 'user', 'assistant']);
    expect(chat.map((item) => item.createdAt)).toEqual(Array(4).fill(FIXED_TIME));
    expect(new Set(chat.map((item) => item.id)).size).toBe(4);
    expect(chat[1].replyToMessageId).toBe(chat[0].id);
    expect(chat[3].replyToMessageId).toBe(chat[2].id);
    expect(chat[1].sessionId).toBe(chat[0].sessionId);
    expect(requests[1].recentChat.map((item) => item.content)).toEqual([
      'First question',
      'Answer 1',
    ]);
    expect((await env.repository.load())!.state.chat).toEqual(chat);
    await expect(service.repository.append(chat[0])).rejects.toThrow('unique');
    expect(service.repository.list()).toEqual(chat);
  });

  it('preserves the full archive independently from reduced request context and restores JSONL after clearing', async () => {
    const { env } = await setup();
    let lastRequest: TutorRequest | undefined;
    const service = new ChatService(
      env,
      {
        async respond(request) {
          lastRequest = request;
          return { message: `Answer to ${request.userMessage}` };
        },
      },
      () => FIXED_TIME,
    );
    for (let index = 0; index < 12; index++) await service.send(`Question ${index}`);
    const data = (await env.repository.load())!;
    expect(data.state.chat).toHaveLength(24);
    expect(lastRequest!.recentChat).toHaveLength(8);
    expect(lastRequest!.recentChat.some((item) => item.content === 'Question 0')).toBe(false);
    expect(data.state.chat[0].content).toBe('Question 0');
    const bytes = await exportBundle(data);
    await env.clear();
    expect(await env.repository.load()).toBeUndefined();
    await env.replace(await importBundle(bytes));
    expect(new ChatRepository(env).list()).toEqual(data.state.chat);
    await new ChatService(env, new MockTutorProvider(), () => FIXED_TIME).send('Still writable');
    expect((await env.repository.load())!.state.chat).toHaveLength(26);
  });

  it('uses extracted text for equations and waits for a vision model to inspect an image', async () => {
    const { env } = await setup();
    const image = vi
      .spyOn(env.getSnapshot().reader!, 'image')
      .mockResolvedValue('data:image/png;base64,YQ==');
    let vision = false;
    const requests: TutorRequest[] = [];
    const service = new ChatService(env, {
      getCapabilities: () => ({ text: true, vision, structuredOutput: false }),
      async respond(request) {
        requests.push(request);
        return { message: 'Answer.' };
      },
    });
    await service.send('Explain this equation.');
    expect(requests[0].pageContext.text).toBeTruthy();
    expect(requests[0].pageContext.image).toBeUndefined();
    await expect(service.send('Describe this image.')).rejects.toThrow('cannot inspect');
    expect(requests).toHaveLength(1);
    expect(image).not.toHaveBeenCalled();
    vision = true;
    await service.retry(service.repository.list().at(-1)!.id);
    expect(requests[1].pageContext.image).toBe('data:image/png;base64,YQ==');
    expect(image).toHaveBeenCalledOnce();
  });

  it('discards a cancelled late answer and lets the original user retry once', async () => {
    const { env } = await setup();
    let finish: (r: TutorResponse) => void;
    const provider = {
      respond: vi
        .fn()
        .mockImplementationOnce(
          () =>
            new Promise<TutorResponse>((resolve) => {
              finish = resolve;
            }),
        )
        .mockResolvedValue({ message: 'Retry succeeded' }),
    };
    const chat = new ChatService(env, provider);
    const pending = chat.send('Stop this request.');
    await vi.waitFor(() => expect(provider.respond).toHaveBeenCalledOnce());
    chat.cancel();
    finish!({ message: 'Late answer' });
    await expect(pending).rejects.toThrow('cancelled');
    expect(chat.repository.list()).toHaveLength(1);
    await chat.retry(chat.repository.list()[0].id);
    expect(chat.repository.list().map((m) => m.content)).toEqual([
      'Stop this request.',
      'Retry succeeded',
    ]);
  });

  it('does not reroute a pending question during a switch, and retries with the new provider explicitly', async () => {
    const { env } = await setup();
    const provider = {
      selectionVersion: 1,
      respond: vi.fn(async () => ({ message: 'New answer.' })),
    };
    const service = new ChatService(env, provider);
    const pending = service.send('Keep my question local.');
    provider.selectionVersion++;
    await expect(pending).rejects.toThrow('tutor changed');
    expect(provider.respond).not.toHaveBeenCalled();
    const [user] = service.repository.list();
    await service.retry(user.id);
    expect(provider.respond).toHaveBeenCalledTimes(1);
    expect(service.repository.list().map((m) => m.content)).toEqual([
      'Keep my question local.',
      'New answer.',
    ]);
  });

  it('retains failed users and retries from a fresh environment without duplicating users or answers', async () => {
    const { env } = await setup(true),
      before = new ChatRepository(env).list();
    const mock = new MockTutorProvider();
    mock.failNextRequest();
    const service = new ChatService(env, mock, () => FIXED_TIME);
    const highlightId = env.getSnapshot().data!.state.highlights[0].id;
    await expect(service.send('Why is this step necessary?', { highlightId })).rejects.toThrow(
      'Intentional mock provider failure',
    );
    const persisted = (await env.repository.load())!.state.chat;
    expect(persisted).toHaveLength(before.length + 1);
    const user = persisted.at(-1)!;
    expect(user).toMatchObject({ role: 'user', pageNumber: 6, highlightIds: [highlightId] });
    await env.update((state) => {
      state.reader.pageNumber = 4;
    });
    await env.getSnapshot().reader!.destroy();
    const refreshed = new Environment(new WorkingRepository(env.repository.name));
    environments.push(refreshed);
    await refreshed.hydrate();
    const provider = {
      respond: vi.fn(async (request: TutorRequest) => {
        expect(request.pageContext.pageNumber).toBe(6);
        expect(request.selectedHighlights?.[0].highlight.id).toBe(highlightId);
        expect(request.recentChat.some((message) => message.id === user.id)).toBe(false);
        return mock.respond(request);
      }),
    };
    const retry = new ChatService(refreshed, provider, () => FIXED_TIME);
    const response = await retry.retry(user.id);
    expect(retry.repository.list()).toHaveLength(before.length + 2);
    expect(retry.repository.list().filter((item) => item.id === user.id)).toHaveLength(1);
    expect(findChatAnswer(retry.repository.list(), user.id)?.content).toBe(response.message);
    await retry.retry(user.id);
    expect(provider.respond).toHaveBeenCalledTimes(1);
    expect(retry.repository.list()).toHaveLength(before.length + 2);
  });

  it('serializes concurrent sends into complete ordered turns', async () => {
    const { env } = await setup();
    const service = new ChatService(
      env,
      {
        async respond(request) {
          return { message: `Answer: ${request.userMessage}` };
        },
      },
      () => FIXED_TIME,
    );
    await Promise.all([service.send('One'), service.send('Two'), service.send('Three')]);
    expect(service.repository.list().map((item) => item.content)).toEqual([
      'One',
      'Answer: One',
      'Two',
      'Answer: Two',
      'Three',
      'Answer: Three',
    ]);
  });

  it('keeps a queued highlight on its original PDF page after a reader detour', async () => {
    const { env } = await setup();
    let finish!: (response: TutorResponse) => void;
    const service = new ChatService(env, {
      respond: () =>
        new Promise<TutorResponse>((resolve) => {
          finish = resolve;
        }),
    });
    const first = service.send('Take your time');
    await vi.waitFor(() => expect(finish).toBeDefined());
    const region = { x: 0.2, y: 0.2, width: 0.3, height: 0.1 };
    const queued = service.send('Save selected highlight', { selectedRegion: region });
    await env.update((s) => {
      s.reader.pageNumber = 7;
    });
    vi.stubGlobal('document', { createElement: () => createCanvas(1, 1) });
    try {
      finish({ message: 'Ready' });
      await Promise.all([first, queued]);
    } finally {
      vi.unstubAllGlobals();
    }
    const state = env.getSnapshot().data!.state;
    expect(state.reader.pageNumber).toEqual(7);
    expect(state.chat.at(-2)?.pageNumber).toEqual(6);
    expect(state.highlights).toMatchObject([{ pageNumber: 6, region }]);
  });

  it('never writes a delayed answer to a newly opened textbook', async () => {
    const { env, data } = await setup();
    let resolveResponse: ((response: TutorResponse) => void) | undefined;
    const service = new ChatService(
      env,
      {
        respond: () =>
          new Promise<TutorResponse>((resolve) => {
            resolveResponse = resolve;
          }),
      },
      () => FIXED_TIME,
    );
    const send = service.send('Pending question');
    const rejection = expect(send).rejects.toThrow('environment changed');
    await vi.waitFor(() => expect(resolveResponse).toBeDefined());
    const other = await PDFDocument.create();
    other.addPage();
    other.setTitle('Other textbook');
    await env.open(await other.save(), 'other.pdf');
    resolveResponse!({ message: 'Late answer' });
    await rejection;
    expect(env.getSnapshot().data!.state.book.id).not.toBe(data.state.book.id);
    expect(env.getSnapshot().data!.state.chat).toEqual([]);
    expect(
      (await env.repository.load(data.state.book.id))!.state.chat.map((item) => item.content),
    ).toEqual(['Pending question']);
  });

  it('rejects an old-book queued question after another surface switches the active book', async () => {
    const { env, data } = await setup();
    let resolveResponse: ((response: TutorResponse) => void) | undefined;
    const provider = {
      respond: vi.fn(
        () =>
          new Promise<TutorResponse>((resolve) => {
            resolveResponse = resolve;
          }),
      ),
    };
    const service = new ChatService(env, provider, () => FIXED_TIME);
    const first = service.send('First question from original book');
    const firstRejected = expect(first).rejects.toThrow('environment changed');
    await vi.waitFor(() => expect(resolveResponse).toBeDefined());
    const second = service.send('Queued question from original book');
    const secondRejected = expect(second).rejects.toThrow('queued question');
    const other = await PDFDocument.create();
    other.addPage();
    other.setTitle('Switched book');
    await env.open(await other.save(), 'switched.pdf');
    resolveResponse!({ message: 'Delayed original-book answer' });
    await Promise.all([firstRejected, secondRejected]);
    expect(provider.respond).toHaveBeenCalledTimes(1);
    expect(env.getSnapshot().data!.state.chat).toEqual([]);
    expect(
      (await env.repository.load(data.state.book.id))!.state.chat.map((item) => item.content),
    ).toEqual(['First question from original book']);
  });

  it('commits a delayed reply with current references when highlight deletion is already queued', async () => {
    const { env } = await setup(true);
    const highlight = env.getSnapshot().data!.state.highlights[0];
    let resolveResponse: ((response: TutorResponse) => void) | undefined;
    const provider = {
      respond: vi.fn(
        () =>
          new Promise<TutorResponse>((resolve) => {
            resolveResponse = resolve;
          }),
      ),
    };
    const service = new ChatService(env, provider, () => FIXED_TIME);
    const sending = service.send('Why is this step necessary?', { highlightId: highlight.id });
    await vi.waitFor(() => expect(resolveResponse).toBeDefined());
    const userId = service.repository.list().at(-1)!.id;
    // Do not await deletion: reply construction may still observe the older snapshot.
    const deleting = new HighlightRepository(env).delete(highlight.id);
    resolveResponse!({ message: 'The original condition checks for redundancy.' });
    await Promise.all([sending, deleting]);
    const data = (await env.repository.load())!;
    expect(data.state.chat.find((message) => message.id === userId)!.highlightIds).toEqual([]);
    expect(findChatAnswer(data.state.chat, userId)).toMatchObject({
      content: 'The original condition checks for redundancy.',
      highlightIds: [],
      pageNumber: 6,
    });
    expect(data.state.highlights).toEqual([]);
    expect(data.assets).toEqual({});
    await service.retry(userId);
    expect(provider.respond).toHaveBeenCalledTimes(1);
    expect((await env.repository.load())!.assets).toEqual({});
  });

  it("retries after deleting a failed turn's highlight without reviving transient references", async () => {
    const { env } = await setup(true);
    const highlight = env.getSnapshot().data!.state.highlights[0];
    const requests: TutorRequest[] = [];
    const mock = new MockTutorProvider();
    mock.failNextRequest();
    const service = new ChatService(
      env,
      {
        async respond(request) {
          requests.push(request);
          return mock.respond(request);
        },
      },
      () => FIXED_TIME,
    );
    await expect(
      service.send('Explain this condition.', {
        highlightId: highlight.id,
        selectedText: 'a = 0 and b = 0',
      }),
    ).rejects.toThrow('Intentional mock provider failure');
    const userId = service.repository.list().at(-1)!.id;
    await new HighlightRepository(env).delete(highlight.id);
    await service.retry(userId);
    expect(requests).toHaveLength(2);
    expect(requests[1].selectedHighlights).toBeUndefined();
    expect(requests[1].pageContext).toMatchObject({
      pageNumber: 6,
      selectedText: 'a = 0 and b = 0',
    });
    const data = (await env.repository.load())!;
    expect(data.state.chat.filter((message) => message.id === userId)).toHaveLength(1);
    expect(findChatAnswer(data.state.chat, userId)?.highlightIds).toEqual([]);
    expect(data.state.highlights).toEqual([]);
    expect(data.assets).toEqual({});
    expect(BundleStateSchema.safeParse(data.state).success).toBe(true);
  });

  it('retains the user if the provider response is invalid and rejects invalid input before appending', async () => {
    const { env } = await setup();
    const invalidProvider: TutorProvider = {
      respond: async () => ({ message: '', proposals: [] }),
    };
    const service = new ChatService(env, invalidProvider, () => FIXED_TIME);
    await expect(service.send('Explain this')).rejects.toThrow();
    expect(service.repository.list().map((item) => item.role)).toEqual(['user']);
    await expect(service.send('   ')).rejects.toThrow('Enter a message');
    await expect(service.retry(newId())).rejects.toThrow('not available');
    expect(service.repository.list()).toHaveLength(1);
  });

  it('validates reply references, rejects duplicate answers, and accepts legacy transcript pairs', async () => {
    const { env } = await setup();
    await new ChatService(env, new MockTutorProvider(), () => FIXED_TIME).send('Explain this');
    const data = structuredClone(env.getSnapshot().data!);
    expect(BundleStateSchema.safeParse(data.state).success).toBe(true);
    data.state.chat[1].replyToMessageId = newId();
    expect(BundleStateSchema.safeParse(data.state).success).toBe(false);
    data.state.chat[1].replyToMessageId = data.state.chat[0].id;
    data.state.chat.push({ ...data.state.chat[1], id: newId() });
    expect(BundleStateSchema.safeParse(data.state).success).toBe(false);
    data.state.chat.pop();
    delete data.state.chat[1].replyToMessageId;
    expect(BundleStateSchema.safeParse(data.state).success).toBe(true);
    expect(findChatAnswer(data.state.chat, data.state.chat[0].id)).toEqual(data.state.chat[1]);
  });
});
