import { it, expect } from 'vitest';
import { operation, traceEvent, clearTrace, getTrace, enableTrace } from '../src/workspace/meter';
it('WI-M02 I09 separates activity, operation and dispatch and retains no unapproved content', () => {
  const op = operation(['P01', 'P02'], '1.0');
  const raw = {
    ...op,
    action: 'dispatch',
    surface: 'chat',
    dispatch: crypto.randomUUID(),
    payload: 'PRIVATE',
    model: 'SECRET',
    image: 'ANSWER',
  } as const;
  traceEvent(raw);
  expect(getTrace()).toEqual([]);
  enableTrace(true);
  traceEvent(raw);
  traceEvent({ ...raw, dispatch: crypto.randomUUID() });
  traceEvent({ ...raw, activity: 'PRIVATE' });
  enableTrace(false);
  traceEvent(raw);
  const e = getTrace();
  expect(e.length).toBe(2);
  expect(e[0].operation).not.toBe(e[0].activity);
  expect(e[0].operation).toBe(e[1].operation);
  expect(e[0].dispatch).not.toBe(e[1].dispatch);
  expect(JSON.stringify(e)).not.toMatch(/PRIVATE|ANSWER|SECRET/);
  clearTrace();
  expect(getTrace()).toEqual([]);
});

import { afterEach, vi } from 'vitest';
import {
  allowanceText,
  measuredFetch,
  snapshotUsage,
  summarizeUsage,
  resetUsage,
  recordUsage,
} from '../src/workspace/meter';
import { beginDispatch, observeUsage, dispatches } from '../server/usage';
import { createAdapter } from '../server/adapters';
import { TransportRequestSchema } from '../server/provider';
import { compose } from '../src/workspace/promptPreferences';
import type { ProviderSession } from '../src/tutor/providers';
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  enableTrace(false);
  clearTrace();
  resetUsage();
});
it('M27 · compatible transport counts each real pass, one scoped tool and a final answer with partial reports', async () => {
  const bookId = crypto.randomUUID();
  const request = TransportRequestSchema.parse({
    purpose: 'chat',
    userMessage: 'Which independent directions occur?',
    pageCount: 5,
    requestId: crypto.randomUUID(),
    bookId,
    pageContext: { pageNumber: 1, text: 'x and y are both directions.' },
    sourceContext: { title: 'Test', neighborhood: [], indexEntries: [] },
    recentChat: [],
    learnerContext: { notes: [], reviews: [], preferences: [] },
    guidance: compose(['P01', 'P02', 'P03', 'P06']),
  });
  let calls = 0;
  const http = vi.fn<typeof fetch>(async (_, init) => {
    calls++;
    const choices =
      calls === 1
        ? [
            {
              message: {
                role: 'assistant',
                content: null,
                tool_calls: [
                  {
                    id: 'one',
                    type: 'function',
                    function: {
                      name: 'get_current_page',
                      arguments: JSON.stringify({ bookId, pageNumber: 1 }),
                    },
                  },
                ],
              },
              finish_reason: 'tool_calls',
            },
          ]
        : [
            {
              message: {
                role: 'assistant',
                content: JSON.stringify({ message: 'There are two directions.', proposals: [] }),
              },
              finish_reason: 'stop',
            },
          ];
    if (calls === 2) expect(String(init?.body)).toContain('tool_call_id');
    return Response.json({
      choices,
      usage:
        calls === 1
          ? {
              prompt_tokens: 22,
              completion_tokens: 3,
              prompt_tokens_details: { cached_tokens: 4 },
              raw: 'PRIVATE',
            }
          : undefined,
    });
  });
  const adapter = createAdapter(
    {
      id: 'compatible',
      model: 'controlled',
      baseUrl: 'http://127.0.0.1:5555/v1',
      vision: false,
      tools: true,
    },
    { http, subscription: { respond: vi.fn() } },
  );
  const rows = await dispatches.run([], async () => {
    expect((await adapter.respond(request)).message).toContain('two directions');
    return dispatches.getStore()!;
  });
  expect(calls).toBe(2);
  expect(rows).toMatchObject([
    { tools: 1, refused: 0, input: 22, output: 3, cached: 4 },
    { tools: 0, refused: 0 },
  ]);
  expect(JSON.stringify(rows)).not.toContain('PRIVATE');
  enableTrace(true);
  recordUsage(
    {
      route: 'compatible',
      surface: 'chat',
      activity: request.requestId,
      ids: request.guidance!.ids,
      version: request.guidance!.revision,
    },
    rows,
    'complete',
    1,
  );
  expect(summarizeUsage(snapshotUsage())).toMatchObject({
    dispatches: 2,
    measured: 1,
    tools: 1,
    input: 22,
    output: 3,
    cached: 4,
    unconfirmed: 0,
  });
  const events = getTrace();
  expect(events.map((e) => e.action)).toEqual(['dispatch', 'tool', 'dispatch', 'response']);
  expect(new Set(events.map((e) => e.operation)).size).toBe(1);
  expect(new Set(events.filter((e) => e.action === 'dispatch').map((e) => e.dispatch)).size).toBe(
    2,
  );
});
it('M27 · concurrent observations isolate streams and preserve reported zero separately from unknown', async () => {
  const shots = await Promise.all(
    [
      {
        input_tokens: 5,
        output_tokens: 2,
        cache_read_input_tokens: 10,
        cache_creation_input_tokens: 3,
      },
      { input_tokens: 11, output_tokens: 0, input_tokens_details: { cached_tokens: 1 } },
      { total_input_tokens: 0, total_output_tokens: 0 },
      { prompt_tokens: -1, completion_tokens: 1 },
      { input_tokens: 1, output_tokens: 1, input_tokens_details: { cached_tokens: 2 } },
    ].map((usage) =>
      dispatches.run([], async () => {
        beginDispatch();
        await Promise.resolve();
        observeUsage({ usage });
        return dispatches.getStore()![0];
      }),
    ),
  );
  expect(shots).toMatchObject([
    { input: 18, output: 2, cached: 10 },
    { input: 11, output: 0, cached: 1 },
    { input: 0, output: 0 },
    { tools: 0 },
    { tools: 0 },
  ]);
  expect(shots[3]).not.toHaveProperty('input');
  expect(shots[4]).not.toHaveProperty('input');
});
it('M27 · partial, missing, cancelled and malformed observations do not invent model usage', async () => {
  const source = { route: 'chatgpt', surface: 'chat' } as const;
  const a = new AbortController();
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(Response.json({}, { headers: { 'X-Autodidaction-Meter': '[]' } }))
      .mockResolvedValueOnce(Response.json({}))
      .mockResolvedValueOnce(Response.json({}, { headers: { 'X-Autodidaction-Meter': 'bad' } }))
      .mockRejectedValueOnce(Error('cancelled'))
      .mockResolvedValueOnce(Response.json({})),
  );
  for (let i = 0; i < 3; i++) await measuredFetch(source, '/', {});
  a.abort();
  await expect(measuredFetch(source, '/', { signal: a.signal })).rejects.toThrow();
  await measuredFetch({ route: 'nlp', surface: 'sources' }, '/', {});
  expect(snapshotUsage()).toMatchObject([
    { confirmed: true, dispatches: 0 },
    { confirmed: false },
    { confirmed: false },
    { status: 'cancelled', confirmed: false },
    { confirmed: true, dispatches: 1, measured: 0 },
  ]);
  expect(summarizeUsage(snapshotUsage())).toMatchObject({
    dispatches: 1,
    unconfirmed: 3,
    measured: 0,
  });
  expect(getTrace()).toEqual([]);
});
it('M27 · allowance requires a current scoped report on this selection', () => {
  const now = 500000;
  const session: ProviderSession = {
    id: 'chatgpt',
    model: 'fixture',
    handle: crypto.randomUUID(),
    capabilities: { vision: false, text: true, structuredOutput: false },
  };
  expect(allowanceText(session, now)).toMatch(/unavailable/);
  const report = {
    scope: 'Synthetic',
    remaining: 0,
    observedAt: now,
    resetsAt: now + 60000,
    unit: 'requests',
  } as const;
  expect(allowanceText({ ...session, allowance: report }, now)).toContain('0 requests remaining');
  for (const field of [
    { scope: '' },
    { resetsAt: now },
    { observedAt: now + 1 },
    { observedAt: 0 },
    { remaining: -1 },
  ])
    expect(allowanceText({ ...session, allowance: { ...report, ...field } }, now)).toMatch(
      /unavailable/,
    );
});
it('M27 · loopback OCR, network analysis and retry share an activity and preserve partial coverage', () => {
  enableTrace(true);
  const activity = crypto.randomUUID();
  const pass = { at: 1, refused: 0, tools: 0 };
  recordUsage(
    { activity, route: 'ocr', surface: 'sources', modality: 'image', location: 'device' },
    [{ ...pass, input: 100, output: 20 }],
    'complete',
    300,
  );
  recordUsage(
    {
      activity,
      route: 'openai',
      surface: 'sources',
      ids: ['P13'],
      model: 'synthetic',
      selection: 2,
      location: 'network',
    },
    [pass],
    'error',
    40,
  );
  recordUsage(
    {
      activity,
      route: 'openai',
      surface: 'sources',
      ids: ['P13'],
      model: 'synthetic',
      selection: 2,
      location: 'network',
    },
    [{ ...pass, input: 45, cached: 10, output: 6 }],
    'complete',
    50,
  );
  expect(summarizeUsage(snapshotUsage())).toMatchObject({
    input: 145,
    output: 26,
    cached: 10,
    dispatches: 3,
    measured: 2,
  });
  expect(snapshotUsage().map((x) => [x.route, x.location, x.modality, x.status])).toEqual([
    ['ocr', 'device', 'image', 'complete'],
    ['openai', 'network', 'text', 'error'],
    ['openai', 'network', 'text', 'complete'],
  ]);
  expect(getTrace().every((e) => e.activity === activity)).toBe(true);
  expect(new Set(getTrace().map((e) => e.operation)).size).toBe(3);
  expect(snapshotUsage().filter((x) => x.selection === 3)).toEqual([]);
});
