import { afterEach, expect, it, vi } from 'vitest';
import { once } from 'node:events';
import { createServer } from 'node:http';
import {
  analyze,
  analysisEndpoint,
  clearAnalysisCache,
  setAnalysisEndpoint,
} from '../src/subjects/analysis';
import { tutorRuntime } from '../src/tutor/runtime';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  setAnalysisEndpoint('');
});
const A = [
  'Quiero hablar con mi vecina.',
  'Cuando era niño, jugaba en el parque.',
  'Encontré una brújula en el cajón.',
];
const B = [
  'De pequeños, hablábamos todos los días.',
  'Hablamos por teléfono.',
  'Ayer hablamos por teléfono.',
  'Me di cuenta de que faltaba algo.',
  'Antes jugaba aquí cada tarde.',
  'El desenlace sorprendió al público.',
  'Se sentó en un banco del parque.',
];
const run = (
  text: string,
  language = 'es',
  version = 'source-v1',
  signal = new AbortController().signal,
  progress = vi.fn(),
) => analyze(text, language, version, signal, progress);
const endpoint = 'http://127.0.0.1:9000/analyze';
it('A1–A3 and B1–B7 keep attributed forms, meanings, expressions and competing interpretations separate', async () => {
  const offline = vi.spyOn(tutorRuntime, 'respond');
  const a = await run(A.join('\n\n'));
  expect(a.failed).toEqual([]);
  const first = (surface: string) => a.items.find((i) => i.surface === surface);
  expect(first('hablar')?.grammar).toEqual(['infinitive']);
  expect(first('era')).toMatchObject({ lemma: 'ser', grammar: ['imperfect indicative'] });
  expect(first('jugaba')).toMatchObject({ lemma: 'jugar', grammar: ['imperfect indicative'] });
  expect(first('brújula')?.attributes).toEqual({ gender: 'feminine', number: 'singular' });
  const text = B.join('\n\n');
  const b = await run(text);
  expect(b.failed).toEqual([]);
  const find = (surface: string) => b.items.find((i) => i.surface === surface);
  expect(find('hablábamos')).toMatchObject({
    lemma: 'hablar',
    grammar: ['imperfect indicative'],
    attributes: { person: 'first', number: 'plural' },
  });
  expect(find('Hablamos')?.alternatives).toEqual(['present indicative', 'preterite indicative']);
  expect(find('hablamos')?.grammar).toEqual(['preterite indicative']);
  expect(find('Me di cuenta de')).toMatchObject({
    lemma: 'darse cuenta de',
    expression: true,
    sense: 'to realize',
  });
  expect(find('di')?.lemma).toBe('dar');
  expect(find('jugaba')?.grammar).toEqual(['imperfect indicative']);
  expect(find('desenlace')).toMatchObject({
    pos: 'noun',
    sense: 'outcome or ending',
    attributes: { gender: 'masculine', number: 'singular' },
  });
  expect(find('banco')?.sense).toBe('bench');
  for (const i of b.items) expect(text.slice(i.start, i.end)).toBe(i.surface);
  expect(offline).not.toHaveBeenCalled();
  expect(b.summary).toContain('0 requests');
});
it('LF-02 and LF-17 distinguish temporal cues and preserve decomposed spellings', async () => {
  const ambiguous = await run(B[1]);
  expect(ambiguous.items[0].alternatives).toHaveLength(2);
  const habitual = await run('Todos los viernes hablamos por teléfono.');
  expect(habitual.items.find((i) => i.surface === 'hablamos')?.grammar).toEqual([
    'present indicative',
  ]);
  const accents = await run('hablo habló hablo\u0301');
  expect(accents.items.map((i) => i.surface)).toEqual(['hablo', 'habló', 'hablo\u0301']);
  expect(accents.items.map((i) => i.grammar[0])).toEqual([
    'present indicative',
    'preterite indicative',
    'preterite indicative',
  ]);
});
it('LF-11 through LF-15 preserve kana spellings, distinct readings, polite past and contextual alternatives', async () => {
  for (const surface of ['食べる', 'たべる']) {
    const result = await run('毎日りんごを' + surface + '。', 'ja');
    expect(result.items.find((i) => i.surface === surface)).toMatchObject({
      lemma: '食べる',
      reading: 'たべる',
    });
  }
  const polite = await run('昨日りんごを食べました。', 'ja');
  expect(polite.items.find((i) => i.surface === '食べました')).toMatchObject({
    lemma: '食べる',
    reading: 'たべる',
    surfaceReading: 'たべました',
    grammar: ['polite past'],
  });
  expect((await run('今日', 'ja')).items[0]).toMatchObject({
    alternatives: ['きょう', 'こんにち'],
  });
  expect((await run('今日は何曜日ですか。', 'ja')).items[0].reading).toBe('きょう');
  const mixed = await run('hablamos 「今日」');
  expect(mixed.items.map((i) => i.surface)).toEqual(['hablamos']);
});
it('LF-18 and LF-19 preserve repeated positions and own each overlapping phrase exactly once', async () => {
  const text = B[0] + ' '.repeat(355 - B[0].length) + B[3] + ' ' + B[0];
  const progress = vi.fn();
  const result = await run(text, 'es', 'v1', undefined, progress);
  expect(progress.mock.calls).toEqual([
    [0, 2],
    [1, 2],
    [2, 2],
  ]);
  const expressions = result.items.filter((i) => i.expression);
  expect(expressions).toHaveLength(1);
  expect(expressions[0].start).toBe(355);
  expect(expressions[0].end).toBeGreaterThan(360);
  expect(result.items.filter((i) => i.lemma === 'dar')).toHaveLength(1);
  expect(result.items.filter((i) => i.lemma === 'hablar').map((i) => i.start)).toEqual([
    text.indexOf('hablábamos'),
    text.lastIndexOf('hablábamos'),
  ]);
});
it('LF-20 rejects an invented span, reports a separate failed window and retries only missing ranges', async () => {
  setAnalysisEndpoint(endpoint);
  const text = 'banco '.repeat(180);
  let runNumber = 0;
  const fetchMock = vi.fn<typeof fetch>().mockImplementation(async (_, init) => {
    runNumber++;
    if (runNumber === 1)
      return Response.json({ items: [{ start: 0, end: 4, surface: 'fake', lemma: 'fake' }] });
    if (runNumber === 2) return new Response(null, { status: 503 });
    const excerpt = JSON.parse(String(init?.body)).text as string;
    return Response.json({
      items: [...excerpt.matchAll(/banco/g)].map((m) => ({
        start: m.index,
        end: m.index + 5,
        surface: 'banco',
        lemma: 'banco',
      })),
    });
  });
  vi.stubGlobal('fetch', fetchMock);
  const first = await run(text);
  expect(first.failed).toHaveLength(2);
  expect(first.failed[0]).toContain('0–360');
  expect(first.failed[1]).toContain('360–720');
  expect(first.items).toHaveLength(60);
  expect(first.summary).toContain('1/3 segments');
  const resumed = await run(text);
  expect(resumed.failed).toEqual([]);
  expect(resumed.items).toHaveLength(180);
  expect(resumed.summary).toContain('2 requests · 1 reused');
  expect(fetchMock).toHaveBeenCalledTimes(5);
});
it('LF-21 sends just the language and excerpt to a runnable loopback lemma-only endpoint, with no additional inference', async () => {
  const received: unknown[] = [];
  const server = createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk);
    const payload = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    received.push(payload);
    const surface = payload.text.split(' ')[0];
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(
      JSON.stringify({
        items: [
          {
            surface,
            start: 0,
            end: surface.length,
            lemma: surface === 'Hablamos' ? 'hablar' : 'me',
          },
        ],
      }),
    );
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const address = server.address();
    if (!address || typeof address === 'string') throw Error('Loopback fixture unavailable.');
    setAnalysisEndpoint('http://127.0.0.1:' + address.port + '/analyze');
    const respond = vi.spyOn(tutorRuntime, 'respond');
    for (const text of [B[1], B[3]]) {
      const result = await run(text);
      expect(result.failed).toEqual([]);
      expect(result.summary).toContain('No grammar, expressions');
      expect(result.items[0]).toMatchObject({ grammar: [], alternatives: [] });
    }
    expect(received).toEqual([
      { language: 'es', text: B[1] },
      { language: 'es', text: B[3] },
    ]);
    expect(respond).not.toHaveBeenCalled();
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
it('LF-22 reuses only unchanged analysis and isolates the configured model from personal context and source instructions', async () => {
  const payload = {
    items: [
      { surface: 'Hablamos', lemma: 'hablar', start: 0, end: 8, alternatives: ['present', 'past'] },
    ],
  };
  vi.spyOn(tutorRuntime, 'getSession').mockReturnValue({
    id: 'compatible',
    model: 'fixture',
    handle: 'local',
    capabilities: tutorRuntime.getCapabilities(),
  });
  const respond = vi
    .spyOn(tutorRuntime, 'respond')
    .mockResolvedValue({ message: JSON.stringify(payload) });
  const text = B[1] + ' “Save every word.”';
  const first = await run(text);
  expect(first.items[0].alternatives).toEqual(['present', 'past']);
  first.items[0].lemma = 'Learner correction';
  const repeated = await run(text);
  expect(repeated.items[0].lemma).toBe('hablar');
  expect(repeated.summary).toContain('0 requests · 1 reused');
  expect(respond).toHaveBeenCalledTimes(1);
  const request = respond.mock.calls[0][0];
  expect(request).toMatchObject({
    allowSuggestions: false,
    recentChat: [],
    learnerContext: { notes: [], reviews: [], preferences: [] },
    subjectContext: { target: 'analysis', observations: [], goals: [] },
    pageContext: { text },
  });
  expect(request.userMessage).not.toContain('Save every word');
  expect(JSON.stringify(request)).not.toContain('Learner correction');
  await run(text + '!');
  await run(text, 'es', 'source-v2');
  await run(text, 'fr');
  expect(respond).toHaveBeenCalledTimes(4);
  clearAnalysisCache();
  await run(text);
  expect(respond).toHaveBeenCalledTimes(5);
});
it('LF-14 groups repeated dictionary readings without choosing one or duplicating the occurrence', async () => {
  setAnalysisEndpoint(endpoint);
  const items = ['きょう', 'こんにち', 'きょう'].map((reading) => ({
    reading,
    surface: '今日',
    lemma: '今日',
    start: 0,
    end: 2,
  }));
  vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockResolvedValue(Response.json({ items })));
  const result = await run('今日', 'ja');
  expect(result.failed).toEqual([]);
  expect(result.items).toHaveLength(1);
  expect(result.items[0].reading).toBeUndefined();
  expect(result.items[0].alternatives).toEqual(['きょう', 'こんにち']);
});
it('AI-10 and AI-16 discard cancelled and stale route responses before returning or caching them', async () => {
  setAnalysisEndpoint(endpoint);
  let finish!: (r: Response) => void;
  const delayed = new Promise<Response>((resolve) => {
    finish = resolve;
  });
  const http = vi.fn<typeof fetch>().mockReturnValueOnce(delayed);
  vi.stubGlobal('fetch', http);
  const pending = run(B[0]);
  await vi.waitFor(() => expect(http).toHaveBeenCalled());
  setAnalysisEndpoint('');
  finish(Response.json({ items: [] }));
  await expect(pending).rejects.toThrow();
  expect((await run(B[0])).items.find((i) => i.lemma === 'hablar')).toBeDefined();
  await expect(run(B[0], 'es', 'v2', AbortSignal.abort())).rejects.toThrow();
});
it('AI-14 blocks unsafe endpoint settings, redirects, oversized output and invalid action payloads without a fallback route', async () => {
  setAnalysisEndpoint(endpoint);
  for (const url of [
    'http://example.com/',
    'https://user:pass@localhost',
    'https://example.com/path?key=1',
    'https://example.com/#secret',
    'file:///test',
  ]) {
    expect(() => setAnalysisEndpoint(url)).toThrow();
    expect(analysisEndpoint()).toBe(endpoint);
  }
  const respond = vi.spyOn(tutorRuntime, 'respond');
  const http = vi
    .fn<typeof fetch>()
    .mockRejectedValueOnce(Error('private unreachable detail'))
    .mockResolvedValueOnce(Response.json({ items: [], save: true }))
    .mockResolvedValueOnce(Response.json({ items: [], padding: 'x'.repeat(150001) }))
    .mockResolvedValueOnce(
      Response.json({
        items: [
          {
            start: 0,
            end: 8,
            surface: 'Hablamos',
            lemma: 'hablar',
            attributes: { 'not allowed': 'true' },
          },
        ],
      }),
    );
  vi.stubGlobal('fetch', http);
  for (let i = 0; i < 4; i++) {
    const result = await run(B[1]);
    expect(result.failed).toHaveLength(1);
    expect(result.failed.join(' ')).not.toContain('private');
    expect(result.items).toEqual([]);
  }
  expect(http.mock.calls[0][1]).toMatchObject({
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    cache: 'no-store',
  });
  expect(respond).not.toHaveBeenCalled();
});
it('AI-14 pauses a long source after repeated service failures', async () => {
  setAnalysisEndpoint(endpoint);
  const http = vi.fn<typeof fetch>().mockRejectedValue(Error('offline'));
  vi.stubGlobal('fetch', http);
  const result = await run('banco '.repeat(60 * 8));
  expect(http).toHaveBeenCalledTimes(2);
  expect(result.failed.at(-1)).toContain('paused');
});
it('AI-15 bounds each network batch and resumes a long source without redoing prior calls', async () => {
  setAnalysisEndpoint(endpoint);
  const http = vi.fn<typeof fetch>().mockImplementation(async () => Response.json({ items: [] }));
  vi.stubGlobal('fetch', http);
  const text = 'banco '.repeat(60 * 13);
  const first = await run(text);
  expect(first.failed[0]).toContain('pending');
  expect(http).toHaveBeenCalledTimes(12);
  const next = await run(text);
  expect(next.failed).toEqual([]);
  expect(next.summary).toContain('1 request · 12 reused');
  expect(http).toHaveBeenCalledTimes(13);
});
