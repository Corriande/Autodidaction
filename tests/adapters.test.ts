import { afterEach, describe, expect, it, vi } from 'vitest';
import { createServer, type Server } from 'node:http';
import { once } from 'node:events';
import { createAdapter, testConnection } from '../server/adapters';
import { parseTutorOutput } from '../server/provider';
import type { TutorRequest } from '../src/domain';
import { sampleBundle } from './sampleBundle';

const subscription = { respond: vi.fn() };
const apiKey = 'synthetic-provider-key';
const settings = { model: 'chosen-model', apiKey, vision: true };
const answer = {
  message: 'Consider two independent directions.',
  proposals: [
    { type: 'learning-note', body: 'Each vector adds a direction.', suggestedSourcePages: [6] },
    {
      type: 'review',
      topic: 'Independence',
      reason: 'Practice the definition.',
      priority: 0.8,
      sourcePages: [6],
    },
  ],
};
const text = JSON.stringify(answer);
const pageImage = 'data:image/png;base64,YQ==';
const crop = 'data:image/webp;base64,Yg==';
async function question(): Promise<TutorRequest> {
  const { state } = await sampleBundle();
  return {
    userMessage: 'What do these arrows mean?',
    purpose: 'chat',
    pageContext: { pageNumber: 6, text: 'Independent directions', image: pageImage },
    sourceContext: { title: state.book.title, neighborhood: [], indexEntries: [] },
    recentChat: state.chat,
    learnerContext: { notes: state.notes, preferences: state.preferences, reviews: state.reviews },
    selectedHighlights: [{ highlight: state.highlights[0], image: crop }],
  };
}
const servers: Server[] = [];
afterEach(async () => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  for (const server of servers.splice(0)) {
    server.closeAllConnections();
    await new Promise<void>((done) => server.close(() => done()));
  }
});
function mockHttp(response: Response) {
  const http = vi.fn<typeof fetch>().mockResolvedValue(response);
  return {
    http,
    sent: () => {
      const [url, options] = http.mock.calls[0];
      expect(String(options?.body)).not.toContain(apiKey);
      return {
        url,
        headers: new Headers(options?.headers),
        body: JSON.parse(String(options?.body)),
      };
    },
  };
}
describe('API adapters', () => {
  it('uses the configured OpenAI key with Responses streaming and native JSON, passing each image once', async () => {
    const { http, sent } = mockHttp(
      new Response(
        [{ type: 'response.output_text.delta', delta: text }, { type: 'response.completed' }]
          .map((e) => 'data: ' + JSON.stringify(e) + '\n\n')
          .join(''),
      ),
    );
    const provider = createAdapter(
      { ...settings, id: 'openai' },
      { subscription, http, environmentKey: 'unused-env' },
    );
    expect(await provider.respond(await question())).toEqual(answer);
    const { url, headers, body } = sent();
    expect(url).toBe('https://api.openai.com/v1/responses');
    expect(headers.get('authorization')).toBe('Bearer ' + apiKey);
    expect(body).toMatchObject({
      model: settings.model,
      stream: true,
      store: false,
      text: { format: { type: 'json_object' } },
    });
    const [message, ...images] = body.input[0].content;
    expect(JSON.parse(message.text).learnerContext.preferences[0].text).toContain('geometric');
    expect(message.text).not.toContain('base64');
    expect(images).toMatchObject([
      { type: 'input_image', image_url: pageImage },
      { type: 'input_image', image_url: crop },
    ]);
  });
  it('maps Claude system/user content, image media types and multipart output', async () => {
    const { http, sent } = mockHttp(
      Response.json({
        stop_reason: 'end_turn',
        content: [
          { type: 'thinking', thinking: 'ignored' },
          { type: 'text', text: text.slice(0, 15) },
          { type: 'text', text: text.slice(15) },
        ],
      }),
    );
    expect(
      await createAdapter({ ...settings, id: 'claude' }, { subscription, http }).respond(
        await question(),
      ),
    ).toEqual(answer);
    const { url, headers, body } = sent();
    expect(url).toBe('https://api.anthropic.com/v1/messages');
    expect(headers.get('x-api-key')).toBe(apiKey);
    expect(headers.get('authorization')).toBeNull();
    expect(body.model).toBe(settings.model);
    expect(body.system).toContain('textbook tutor');
    expect(body.messages[0].role).toBe('user');
    const [message, ...images] = body.messages[0].content;
    expect(JSON.parse(message.text).recentChat).toHaveLength(2);
    expect(images).toEqual([
      { type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'YQ==' } },
      { type: 'image', source: { type: 'base64', media_type: 'image/webp', data: 'Yg==' } },
    ]);
  });
  it('initializes the real Google SDK for the Gemini Developer API and maps text, images, JSON and output', async () => {
    let sent: Request | undefined;
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
      sent = new Request(input, init);
      return Response.json({
        id: 'int_test',
        object: 'interaction',
        model: 'chosen-model',
        status: 'completed',
        steps: [{ type: 'model_output', content: [{ type: 'text', text }] }],
      });
    });
    const result = await createAdapter({ ...settings, id: 'gemini' }, { subscription }).respond(
      await question(),
    );
    expect(result).toEqual(answer);
    expect(new URL(sent!.url).hostname).toBe('generativelanguage.googleapis.com');
    expect(sent!.url).toContain('/interactions');
    expect(sent!.headers.get('x-goog-api-key')).toBe(apiKey);
    expect(sent!.headers.get('authorization')).toBeNull();
    const body = await sent!.json();
    expect(body).toMatchObject({
      model: settings.model,
      store: false,
      response_format: { type: 'text', mime_type: 'application/json' },
    });
    expect(body.system_instruction).toContain('textbook tutor');
    expect(JSON.parse(body.input[0].text).pageContext.text).toBe('Independent directions');
    expect(body.input.slice(1)).toEqual([
      { type: 'image', mime_type: 'image/png', data: 'YQ==' },
      { type: 'image', mime_type: 'image/webp', data: 'Yg==' },
    ]);
    expect(JSON.stringify(body)).not.toContain(apiKey);
  });
  it('normalizes Gemini SDK errors without leaking SDK details or keys', async () => {
    vi.stubGlobal('fetch', async () =>
      Response.json(
        {
          error: { code: 400, message: 'API key not valid ' + apiKey, status: 'INVALID_ARGUMENT' },
        },
        { status: 400 },
      ),
    );
    await expect(
      testConnection(createAdapter({ ...settings, id: 'gemini' }, { subscription })),
    ).rejects.toMatchObject({
      message: 'The API key was rejected. Check the key for this provider.',
    });
  });
  it.each([
    ['openai', 401, 'invalid_api_key', 'key was rejected'],
    ['claude', 429, 'rate_limit_error', 'rate limit'],
    ['openai', 429, 'insufficient_quota', 'billing'],
    ['claude', 404, 'not_found_error', 'Model or endpoint'],
    ['claude', 400, 'image input unsupported', 'rejected image'],
  ] as const)(
    'normalizes %s HTTP %i errors without exposing the provider body',
    async (id, status, code, reason) => {
      const { http } = mockHttp(Response.json({ error: { code, message: apiKey } }, { status }));
      const provider = createAdapter({ ...settings, id }, { subscription, http });
      const failure = await provider.respond(await question()).catch((e: Error) => e);
      expect(failure).toBeInstanceOf(Error);
      expect((failure as Error).message).toContain(reason);
      expect((failure as Error).message).not.toContain(apiKey);
    },
  );
  it('preserves valid prose and proposals while discarding malformed state, including model-owned dates', () => {
    expect(
      parseTutorOutput(
        JSON.stringify({
          ...answer,
          proposals: [
            ...answer.proposals,
            { ...answer.proposals[1], nextReviewAt: 'tomorrow' },
            { type: 'learning-note', body: 42 },
          ],
        }),
        {},
      ),
    ).toEqual(answer);
    expect(() => parseTutorOutput('{"message":"broken"', { allowProse: true })).toThrow(
      'invalid response',
    );
    expect(() => parseTutorOutput(JSON.stringify({ message: apiKey }), { secret: apiKey })).toThrow(
      'invalid response',
    );
  });
  it('uses the subscription adapter with the intended account and a synthetic empty-context test', async () => {
    subscription.respond.mockResolvedValue({ message: 'Ready' });
    await testConnection(
      createAdapter(
        { id: 'chatgpt', clientId: 'registration', model: 'catalog-model', vision: true },
        { subscription },
      ),
    );
    expect(subscription.respond).toHaveBeenCalledWith(
      expect.objectContaining({
        recentChat: [],
        learnerContext: { preferences: [], notes: [], reviews: [] },
      }),
      'catalog-model',
      'registration',
      true,
    );
  });
});
async function localServer(handler: import('node:http').RequestListener) {
  const server = createServer(handler);
  servers.push(server);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('missing test port');
  return 'http://127.0.0.1:' + address.port + '/custom/v1/';
}
describe('OpenAI-compatible localhost', () => {
  it('sends text with no authorization by default and sends only the explicitly configured optional key and images', async () => {
    const seen: { path: string | undefined; auth: string | undefined; body: string }[] = [];
    const baseUrl = await localServer(async (req, res) => {
      let body = '';
      for await (const part of req) body += part;
      seen.push({ path: req.url, auth: req.headers.authorization, body });
      res.end(
        JSON.stringify({
          choices: [
            { message: { content: seen.length === 1 ? 'Ready.' : text }, finish_reason: 'stop' },
          ],
        }),
      );
    });
    const local = createAdapter(
      { id: 'compatible', baseUrl, model: 'local-text', vision: false },
      { subscription, environmentKey: 'other-secret' },
    );
    expect(await testConnection(local)).toEqual({ ok: true });
    expect(seen[0].auth).toBeUndefined();
    expect(seen[0].path).toBe('/custom/v1/chat/completions');
    const body = JSON.parse(seen[0].body);
    expect(body.model).toBe('local-text');
    expect(body.messages[0].role).toBe('system');
    expect(JSON.parse(body.messages[1].content).recentChat).toEqual([]);
    expect(body.response_format).toBeUndefined();
    const request = await question();
    delete request.pageContext.image;
    await local.respond(request);
    expect(seen[1].body).not.toContain('base64');
    expect(seen[1].body).toContain('Independent directions');
    await expect(local.respond({ ...request, purpose: 'highlight-description' })).rejects.toThrow(
      'cannot inspect',
    );
    expect(seen).toHaveLength(2);
    const other = createAdapter({ id: 'compatible', baseUrl, ...settings }, { subscription });
    expect(await other.respond(await question())).toEqual(answer);
    expect(seen[2].auth).toBe('Bearer ' + apiKey);
    expect(JSON.parse(seen[2].body).messages[1].content[2]).toEqual({
      type: 'image_url',
      image_url: { url: crop },
    });
    expect(seen[2].body).not.toContain(apiKey);
  });
  it('rejects malformed responses, expired timeouts and unreachable endpoints', async () => {
    let pending = false;
    const baseUrl = await localServer((_req, res) => {
      if (!pending) res.end('{"choices":[]}');
    });
    const config = { id: 'compatible', baseUrl, model: 'slow', vision: false };
    const local = createAdapter(config, { subscription });
    await expect(testConnection(local)).rejects.toThrow('Invalid or incomplete');
    pending = true;
    await expect(
      testConnection(createAdapter(config, { subscription, timeoutMs: 80 })),
    ).rejects.toThrow('timed out');
    await new Promise<void>((resolve) => servers.pop()!.close(() => resolve()));
    await expect(testConnection(local)).rejects.toThrow('Cannot reach');
  });
  it('does not follow redirects or send a configured key to a second server', async () => {
    const leaked = vi.fn();
    const target = await localServer((_req, res) => {
      leaked();
      res.end();
    });
    const baseUrl = await localServer((_req, res) => {
      res.writeHead(307, { location: target });
      res.end();
    });
    await expect(
      testConnection(createAdapter({ ...settings, id: 'compatible', baseUrl }, { subscription })),
    ).rejects.toThrow('Redirect refused');
    expect(leaked).not.toHaveBeenCalled();
  });
  it.each([
    'javascript:alert(1)',
    'file:///tmp/a',
    'https://user:pass@remote.example/v1',
    'https://remote.example?token=secret',
    'http://remote.example/v1',
  ])('rejects unsafe endpoint %s', (baseUrl) => {
    expect(() =>
      createAdapter({ ...settings, id: 'compatible', baseUrl }, { subscription }),
    ).toThrow('base URL');
  });
});
