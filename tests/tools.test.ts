import { describe, expect, it, vi } from 'vitest';
import type { TutorRequest } from '../src/domain';
import { MockTutorProvider } from '../src/tutor/MockTutorProvider';
import { runToolLoop, type ToolCall, type ToolStep } from '../src/tutor/tools';

const bookId = '82fb9d65-f476-41f2-9215-697789bb12f0';
const requestId = '62fb9d65-f476-41f2-9215-697789bb12f0';
const ref = { bookId, pageNumber: 6 };
const request = (): TutorRequest => ({
  bookId,
  requestId,
  pageCount: 10,
  userMessage: 'Inspect current page',
  pageContext: { pageNumber: 6, text: 'Linear independence.', image: 'PRIVATE IMAGE' },
  sourceContext: { title: 'Book', neighborhood: [], indexEntries: [] },
  learnerContext: { preferences: [], notes: [], reviews: [] },
  recentChat: [],
});
const read = (id = 'a'): ToolCall => ({ id, name: 'get_current_page', arguments: ref });
const done = { text: 'The final answer.', calls: [] };

describe('Scoped tool orchestration', () => {
  it('reads only the bounded page source and returns ordered results to the next model step', async () => {
    const req = request();
    req.pageContext.text = 'X'.repeat(5000);
    const step = vi
      .fn<ToolStep>()
      .mockResolvedValueOnce({
        text: 'Inspecting.',
        calls: [read(), { ...read('b'), arguments: JSON.stringify(ref) }],
      })
      .mockResolvedValueOnce(done);
    const onResult = vi.fn();
    expect(await runToolLoop(req, step, { enabled: true, onResult })).toBe(done.text);
    expect(step).toHaveBeenCalledTimes(2);
    const [[tools, initial], [, results]] = step.mock.calls;
    expect(tools).toMatchObject([
      {
        name: 'get_current_page',
        parameters: {
          type: 'object',
          additionalProperties: false,
          required: ['bookId', 'pageNumber'],
        },
      },
    ]);
    expect(initial).toEqual([]);
    expect(results).toEqual(
      ['a', 'b'].map((id) => ({
        id,
        name: 'get_current_page',
        ok: true,
        output: { ...ref, text: 'X'.repeat(2000) },
      })),
    );
    expect(onResult.mock.calls.flat()).toEqual(results);
  });

  it('binds section excerpts to original PDF whitespace while rejecting rewritten and wrong-page quotes', async () => {
    const req = request();
    req.purpose = 'section-map';
    req.pageContext.text = 'Definition: Linear \n   independence. End of definition.';
    const marker = (id: string, text: string, page = 6) => ({
      id,
      name: 'map_source_page',
      arguments: { page, items: [{ kind: 'definition', text }] },
    });
    const step = vi
      .fn<ToolStep>()
      .mockResolvedValueOnce({
        text: '',
        calls: [
          marker('exact', 'Linear independence.'),
          marker('false', 'Linear dependence.'),
          marker('wrong-page', 'Linear independence.', 5),
        ],
      })
      .mockResolvedValueOnce(done);
    await runToolLoop(req, step, { enabled: true, permitted: (op) => op === 'section' });
    expect(step.mock.calls[0][0].map((t) => t.name)).toEqual(['map_source_page']);
    expect(step.mock.calls[1][1]).toMatchObject([
      {
        id: 'exact',
        ok: true,
        output: { page: 6, items: [{ kind: 'definition', text: 'Linear \n   independence.' }] },
      },
      { id: 'false', ok: false },
      { id: 'wrong-page', ok: false },
    ]);
  });

  it('rejects incomplete JSON, arbitrary functions, unknown fields and invalid references without reading source', async () => {
    const req = request();
    const source = vi.fn(() => 'not authorized');
    Object.defineProperty(req.pageContext, 'text', { get: source });
    const calls = [
      { ...read('a'), arguments: '{"pageNumber":6,' },
      { ...read('b'), name: 'delete_note' },
      { ...read('c'), arguments: { ...ref, consent: true } },
      { ...read('d'), arguments: { ...ref, pageNumber: 7 } },
      { ...read('e'), arguments: { ...ref, bookId: requestId } },
      { ...read('f'), arguments: ' '.repeat(18000) + JSON.stringify(ref) },
    ];
    const step = vi
      .fn<ToolStep>()
      .mockResolvedValueOnce({ text: '', calls })
      .mockResolvedValueOnce(done);
    await runToolLoop(req, step, { enabled: true });
    expect(source).not.toHaveBeenCalled();
    expect(step.mock.calls[1][1]).toEqual(
      calls.map(({ id, name }) => ({ id, name, ok: false, output: { error: expect.any(String) } })),
    );
  });

  it('does not turn text resembling a tool request into executable instructions', async () => {
    const onResult = vi.fn();
    const text = JSON.stringify(read());
    expect(
      await runToolLoop(request(), async () => ({ text, calls: [] }), { enabled: true, onResult }),
    ).toBe(text);
    expect(onResult).not.toHaveBeenCalled();
  });

  it('withholds tools on missing capability, missing scope, out-of-range pages and disallowed operations', async () => {
    for (const [req, options] of [
      [request(), {}],
      [{ ...request(), requestId: undefined }, { enabled: true }],
      [{ ...request(), pageCount: 3 }, { enabled: true }],
      [{ ...request(), purpose: 'review-practice' as const }, { enabled: true }],
      [request(), { enabled: true, permitted: () => false }],
    ] as const) {
      const step = vi.fn<ToolStep>().mockResolvedValue({ text: '', calls: [read()] });
      await expect(runToolLoop(req, step, options)).rejects.toThrow('unavailable');
      expect(step.mock.calls[0][0]).toEqual([]);
    }
  });

  it('rejects duplicate IDs before running a batch and detects replay on continuation', async () => {
    const onResult = vi.fn();
    const duplicate = vi.fn<ToolStep>().mockResolvedValue({ text: '', calls: [read(), read()] });
    await expect(runToolLoop(request(), duplicate, { enabled: true, onResult })).rejects.toThrow(
      'repeated',
    );
    expect(onResult).not.toHaveBeenCalled();
    const replay = vi.fn<ToolStep>().mockResolvedValue({ text: '', calls: [read()] });
    await expect(runToolLoop(request(), replay, { enabled: true, onResult })).rejects.toThrow(
      'repeated',
    );
    expect(onResult).toHaveBeenCalledOnce();
  });

  it('rejects stale book, request, external session change and late cancellation before dispatch', async () => {
    for (const change of ['book', 'turn', 'session', 'abort']) {
      const req = request(),
        controller = new AbortController(),
        onResult = vi.fn();
      let current = true;
      const result = runToolLoop(
        req,
        async () => {
          if (change === 'book') req.bookId = requestId;
          if (change === 'turn') req.requestId = bookId;
          if (change === 'session') current = false;
          if (change === 'abort') controller.abort();
          return { text: '', calls: [read()] };
        },
        { enabled: true, signal: controller.signal, isCurrent: () => current, onResult },
      );
      await expect(result).rejects.toThrow(/no longer current|abort/i);
      expect(onResult).not.toHaveBeenCalled();
    }
  });

  it('bounds continuation turns, call count, text size and a stalled model', async () => {
    let count = 0;
    const onResult = vi.fn();
    await expect(
      runToolLoop(request(), async () => ({ text: '', calls: [read(String(++count))] }), {
        enabled: true,
        onResult,
      }),
    ).rejects.toThrow('limit');
    expect(onResult).toHaveBeenCalledTimes(3);
    await expect(
      runToolLoop(
        request(),
        async () => ({ text: '', calls: Array.from({ length: 7 }, (_, i) => read(String(i))) }),
        { enabled: true },
      ),
    ).rejects.toThrow('limit');
    await expect(
      runToolLoop(request(), async () => ({ text: 'X'.repeat(150001), calls: [] })),
    ).rejects.toThrow('text limit');
    await expect(
      runToolLoop(request(), () => new Promise(() => {}), { timeoutMs: 30 }),
    ).rejects.toMatchObject({ name: 'TimeoutError' });
  });

  it('exercises a read and model continuation with the offline tutor', async () => {
    const req = request();
    const before = structuredClone(req);
    expect(await new MockTutorProvider().respond(req)).toEqual({
      message: 'Inspected page 6. Linear independence.',
      proposals: [],
    });
    expect(req).toEqual(before);
  });
});
