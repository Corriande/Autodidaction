import { afterEach, describe, expect, it, vi } from 'vitest';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newId, type TutorRequest } from '../src/domain';
import { createAdapter, compatibleUrl } from '../server/adapters';
import { ProviderService, TransportRequestSchema, tutorContent } from '../server/provider';
import { sampleBundle } from './sampleBundle';

const request: TutorRequest = {
  bookId: newId(),
  requestId: newId(),
  pageCount: 10,
  purpose: 'chat',
  userMessage: 'Check this source.',
  pageContext: { pageNumber: 6, text: 'A bounded page excerpt.' },
  sourceContext: { title: 'Vectors', neighborhood: [], indexEntries: [] },
  learnerContext: { notes: [], preferences: [], reviews: [] },
  recentChat: [],
};
const name = 'get_current_page',
  id = 'source_call_42';
const args = { bookId: request.bookId, pageNumber: request.pageContext.pageNumber };
const result = { ...args, text: request.pageContext.text };
const answer = { message: 'This is page 6.', proposals: [] };
const text = JSON.stringify(answer);
const settings = { tools: true, vision: false, model: 'test-model' };
const apiKey = 'synthetic-key-for-transport';
const subscription = { respond: vi.fn() };
const sse = (...events: unknown[]) =>
  new Response(events.map((event) => 'data: ' + JSON.stringify(event) + '\n\n').join(''));
const finish = () =>
  sse({ type: 'response.output_text.delta', delta: text }, { type: 'response.completed' });
function invocation(delegated = false) {
  const data = JSON.stringify(args);
  const item = {
    type: 'function_call',
    call_id: id,
    name,
    arguments: data,
    ...(delegated ? { namespace: 'autodidaction' } : {}),
  };
  return [
    { type: 'response.output_item.added', output_index: 0, item: { ...item, arguments: '' } },
    { type: 'response.function_call_arguments.delta', output_index: 0, delta: data.slice(0, 6) },
    { type: 'response.function_call_arguments.delta', output_index: 0, delta: data.slice(6) },
    { type: 'response.function_call_arguments.done', output_index: 0, arguments: data },
    { type: 'response.output_item.done', output_index: 0, item },
    { type: 'response.completed', response: { status: 'completed', output: [item] } },
  ];
}

afterEach(() => vi.unstubAllGlobals());
describe('CF1 native tool protocol continuation', () => {
  it.each(['chatgpt', 'openai'])(
    'assembles fragmented %s calls and sends stateless input in order',
    async (route) => {
      const delegated = route === 'chatgpt';
      const http = vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(sse(...invocation(delegated)))
        .mockResolvedValueOnce(finish());
      const dir = await mkdtemp(join(tmpdir(), 'autodidaction-tool-test-'));
      try {
        const clientId = 'fixture';
        await writeFile(
          join(dir, 'credentials.json'),
          JSON.stringify({
            hostId: 'urn:uuid:' + newId(),
            activeClientId: clientId,
            mode: 'chatgpt',
            accounts: [
              {
                clientId,
                credentials: {
                  accessToken: 'fixture-bearer-token',
                  idToken: 'fixture-id-token',
                  scopes: ['chatgpt.tokens.use.direct'],
                  expiresAt: Date.now() + 3600_000,
                },
              },
            ],
          }),
          { mode: 0o600 },
        );
        const service = new ProviderService({ storageDir: dir, fetch: http });
        const adapter = createAdapter(
          { ...settings, id: route, ...(delegated ? { clientId } : { apiKey }) },
          { subscription: service, http },
        );
        expect(await adapter.respond(request)).toEqual(answer);
        expect(http).toHaveBeenCalledTimes(2);
        const [initial, next] = http.mock.calls.map(([, options]) =>
          JSON.parse(String(options?.body)),
        );
        const declaration = { type: 'function', name };
        expect(initial.tools[0]).toMatchObject(
          delegated
            ? {
                type: 'namespace',
                tools: [
                  declaration,
                  ...[
                    'propose_memory',
                    'present_multiple_choice',
                    'plot_functions',
                    'visualize_vectors',
                    'present_chart',
                  ].map((name) => ({ type: 'function', name })),
                ],
              }
            : declaration,
        );
        expect(initial.input).toHaveLength(1);
        expect(next).toMatchObject({ store: false, stream: true });
        expect(next.previous_response_id).toBeUndefined();
        expect(next.input[1]).toMatchObject({ type: 'function_call', call_id: id, name });
        expect(next.input[2]).toMatchObject({ type: 'function_call_output', call_id: id });
        expect(JSON.parse(next.input[2].output)).toEqual(result);
        expect(JSON.stringify(next)).not.toContain(apiKey);
        expect(JSON.stringify(next)).not.toContain('fixture-bearer-token');
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    },
  );
  it('never dispatches a truncated SSE call, or a complete event inconsistent with deltas', async () => {
    for (const events of [
      invocation().slice(0, 5),
      invocation().map((e, i) => (i === 2 ? { ...e, delta: 'bad' } : e)),
    ]) {
      const http = vi.fn<typeof fetch>().mockResolvedValue(sse(...events));
      await expect(
        createAdapter({ ...settings, id: 'openai', apiKey }, { subscription, http }).respond(
          request,
        ),
      ).rejects.toThrow();
      expect(http).toHaveBeenCalledOnce();
    }
  });
  it('maps Claude tool_use to immediately following user tool_result blocks', async () => {
    const block = { type: 'tool_use', id, name, input: args };
    const http = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        Response.json({
          content: [{ type: 'text', text: 'Checking.' }, block],
          stop_reason: 'tool_use',
        }),
      )
      .mockResolvedValueOnce(
        Response.json({ content: [{ type: 'text', text }], stop_reason: 'end_turn' }),
      );
    expect(
      await createAdapter({ ...settings, id: 'claude', apiKey }, { subscription, http }).respond(
        request,
      ),
    ).toEqual(answer);
    const next = JSON.parse(String(http.mock.calls[1][1]?.body));
    expect(next.tools[0]).toMatchObject({ name, input_schema: { type: 'object' } });
    expect(next.messages[1]).toMatchObject({
      role: 'assistant',
      content: [{ type: 'text' }, block],
    });
    expect(next.messages[2]).toMatchObject({
      role: 'user',
      content: [{ type: 'tool_result', tool_use_id: id, is_error: false }],
    });
    expect(JSON.parse(next.messages[2].content[0].content)).toEqual(result);
  });
  it('maps Gemini function_call to a stateless SDK interaction with all prior steps', async () => {
    const sent: Request[] = [];
    const block = { type: 'function_call', id, name, arguments: args };
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
      sent.push(new Request(input, init));
      return Response.json({
        id: 'int_fixture',
        object: 'interaction',
        model: settings.model,
        ...(sent.length === 1
          ? { status: 'requires_action', steps: [block] }
          : {
              status: 'completed',
              steps: [{ type: 'model_output', content: [{ type: 'text', text }] }],
            }),
      });
    });
    expect(
      await createAdapter({ ...settings, id: 'gemini', apiKey }, { subscription }).respond(request),
    ).toEqual(answer);
    const next = await sent[1].json();
    expect(next.store).toBe(false);
    expect(next.tools[0]).toMatchObject({ type: 'function', name });
    expect(next.input).toMatchObject([
      { type: 'user_input' },
      block,
      { type: 'function_result', call_id: id, name },
    ]);
    expect(JSON.parse(next.input[2].result[0].text)).toEqual(result);
  });
  it('relays multiple compatible calls with individual IDs and scoped validation failures', async () => {
    const tool_calls = [args, { ...args, pageNumber: 4 }].map((a, i) => ({
      id: id + i,
      type: 'function',
      function: { name, arguments: JSON.stringify(a) },
    }));
    const http = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        Response.json({
          choices: [{ message: { content: null, tool_calls }, finish_reason: 'tool_calls' }],
        }),
      )
      .mockResolvedValueOnce(
        Response.json({ choices: [{ message: { content: text }, finish_reason: 'stop' }] }),
      );
    expect(
      await createAdapter(
        { ...settings, id: 'compatible', baseUrl: 'http://192.168.0.15:9000/v1' },
        { subscription, http },
      ).respond(request),
    ).toEqual(answer);
    const next = JSON.parse(String(http.mock.calls[1][1]?.body));
    expect(next.tools[0]).toMatchObject({ type: 'function', function: { name } });
    expect(next.messages.slice(2)).toMatchObject([
      { role: 'assistant', tool_calls },
      { role: 'tool', tool_call_id: id + '0' },
      { role: 'tool', tool_call_id: id + '1' },
    ]);
    expect(JSON.parse(next.messages[3].content)).toEqual(result);
    expect(JSON.parse(next.messages[4].content).error).toContain('outside');
  });
  it('disables tools when not configured and honors abort before transport', async () => {
    const http = vi.fn<typeof fetch>().mockResolvedValueOnce(finish());
    const adapter = createAdapter(
      { ...settings, id: 'openai', tools: false, apiKey },
      { subscription, http },
    );
    expect(await adapter.respond(request)).toEqual(answer);
    expect(JSON.parse(String(http.mock.calls[0][1]?.body))).not.toHaveProperty('tools');
    await expect(adapter.respond(request, AbortSignal.abort())).rejects.toThrow('cancelled');
    expect(http).toHaveBeenCalledOnce();
  });
  it('accepts only loopback and RFC1918 for explicit HTTP connections', () => {
    for (const host of ['10.0.0.1', '172.16.0.1', '172.31.255.254', '192.168.0.1'])
      expect(compatibleUrl('http://' + host + '/v1')).toContain(host + '/v1/chat/completions');
    for (const host of [
      '172.32.0.1',
      '172.15.0.1',
      '169.254.169.254',
      '192.168.0.1.example.org',
      '10.0.0.1@evil.test',
    ])
      expect(() => compatibleUrl('http://' + host)).toThrow('base URL');
  });
  it('permits text-only highlight references without forwarding an image placeholder', async () => {
    const { state } = await sampleBundle();
    for (const image of [undefined, '']) {
      const parsed = TransportRequestSchema.parse({
        ...request,
        selectedHighlights: [{ highlight: state.highlights[0], image }],
      });
      const content = tutorContent(parsed);
      expect(content.images).toEqual([]);
      expect(content.text).not.toContain('image supplied separately');
    }
  });
});

describe('CF4 bounded presentation invocations', () => {
  it('assembles a fragmented activity without leaking the input as free-form chat or an event', async () => {
    const spec = {
      question: 'Choose the zero vector.',
      options: [
        { id: 'a', label: '(0,0)' },
        { id: 'b', label: '(1,0)' },
      ],
    };
    const data = JSON.stringify({ spec, intro: 'Before the question.' });
    const item = {
      type: 'function_call',
      name: 'present_multiple_choice',
      call_id: 'quiz_42',
      arguments: data,
    };
    const http = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        sse(
          { type: 'response.output_item.added', output_index: 0, item: { ...item, arguments: '' } },
          {
            type: 'response.function_call_arguments.delta',
            output_index: 0,
            delta: data.slice(0, 19),
          },
          {
            type: 'response.function_call_arguments.delta',
            output_index: 0,
            delta: data.slice(19),
          },
          { type: 'response.function_call_arguments.done', output_index: 0, arguments: data },
          { type: 'response.output_item.done', output_index: 0, item },
          { type: 'response.completed', response: { status: 'completed', output: [item] } },
        ),
      )
      .mockResolvedValueOnce(finish());
    const adapter = createAdapter({ ...settings, id: 'openai', apiKey }, { subscription, http });
    const response = await adapter.respond(request);
    const part = response.parts?.[1];
    expect(response.parts).toMatchObject([
      { kind: 'text', text: 'Before the question.' },
      {
        kind: 'component',
        callId: 'quiz_42',
        page: 6,
        bookId: request.bookId,
        spec: { kind: 'quiz', data: spec },
      },
      { kind: 'text', text: answer.message },
    ]);
    expect(response.message).toEqual('Before the question.\n\n' + answer.message);
    const result = JSON.parse(String(http.mock.calls[1][1]!.body)).input.at(-1);
    expect(result.call_id).toBe('quiz_42');
    expect(JSON.parse(result.output)).toEqual({
      status: 'ready',
      kind: 'quiz',
      componentId: part?.kind === 'component' ? part.id : undefined,
    });
  });
  it('bounds input and rejects unsafe, ambiguous, replayed and out-of-scope activities', async () => {
    const { runTutorLoop, parseTutorOutput } = await import('../server/provider');
    const opts = [
      { id: 'a', label: 'Left' },
      { id: 'b', label: 'Right' },
    ];
    const args = { spec: { question: 'Choose', options: opts } };
    const bad = [
      { spec: { ...args.spec, answer: 'b' } },
      { spec: { ...args.spec, question: '<svg onload=alert(1)>' } },
      { spec: { ...args.spec, options: [opts[0], opts[0]] } },
      { ...args, practiceId: newId() },
      { ...args, bookId: newId() },
      { spec: { ...args.spec, options: [...opts, ...opts, ...opts, ...opts] } },
    ];
    const calls = bad.map((a, i) => ({
      id: 'bad' + i,
      name: 'present_multiple_choice',
      arguments: a,
    }));
    const result = await runTutorLoop(
      request,
      async (_tools, results) => {
        if (!results.length) return { text: '', calls };
        expect(results).toHaveLength(6);
        expect(results.every((r) => !r.ok)).toBe(true);
        return { text, calls: [] };
      },
      { enabled: true },
    );
    expect(result.parts).toEqual([]);
    expect(
      parseTutorOutput(
        JSON.stringify({ ...answer, parts: [{ kind: 'component', data: 'forged' }] }),
        {},
      ),
    ).toEqual(answer);
    await expect(
      runTutorLoop(request, async () => ({ text: '', calls: [calls[0], calls[0]] }), {
        enabled: true,
      }),
    ).rejects.toThrow(/repeated/);
  });
});
