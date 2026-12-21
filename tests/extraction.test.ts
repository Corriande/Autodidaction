import { readFile } from 'node:fs/promises';
import { PDFDocument } from 'pdf-lib';
import { afterEach, expect, it, vi } from 'vitest';
import { createExtractionService } from '../server/extraction';
import { ExtractionService } from '../src/extraction/service';
import { PdfReader } from '../src/reader/PdfReader';
import { sampleBundle } from './sampleBundle';

const readers: PdfReader[] = [];
const ocr = { role: 'ocr' as const, model: 'fixture-ocr', baseUrl: 'http://127.0.0.1:1234/v1' };
const vision = { ...ocr, role: 'vision' as const, model: 'fixture-vision' };
const crop = 'data:image/png;base64,YWJj';
const response = (content: string) =>
  Response.json({ choices: [{ message: { content }, finish_reason: 'stop' }] });
afterEach(async () => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  for (const reader of readers.splice(0)) await reader.destroy();
});
async function fixture() {
  const data = await sampleBundle();
  const reader = await PdfReader.open(data.pdf, 'test.pdf');
  readers.push(reader);
  const image = vi.spyOn(reader, 'image').mockResolvedValue('data:image/png;base64,cGFnZQ==');
  const highlight = { highlight: data.state.highlights[0], image: crop };
  const options = { reader, page: 6, primaryVision: true, visual: false, semantic: false };
  const service = new ExtractionService();
  return { reader, image, highlight, options, service };
}

function transport(extract: typeof fetch) {
  vi.stubGlobal('fetch', async (url: string, options: RequestInit) => {
    if (url.endsWith('/use')) return Response.json({ handle: crypto.randomUUID() });
    if (url.endsWith('/release')) return Response.json({ ok: true });
    return extract(url, options);
  });
}

it('reuses embedded PDF text, requests only relevant visual context and never treats a direct image as an analysis', async () => {
  const { image, highlight, options, service } = await fixture();
  expect((await service.prepare(options)).text).toContain('linearly independent');
  expect(image).not.toHaveBeenCalled();
  expect(await service.prepare({ ...options, highlight })).toMatchObject({
    image: crop,
    method: 'primary',
    region: highlight.highlight.region,
  });
  expect(image).not.toHaveBeenCalled();
  for (let i = 0; i < 2; i++)
    expect(await service.prepare({ ...options, page: 8, semantic: true })).toMatchObject({
      method: 'primary',
      page: 8,
      fidelity: 'PDF 1.5x',
    });
  expect(image).toHaveBeenCalledTimes(2);
  await expect(
    service.prepare({ ...options, semantic: true, primaryVision: false }),
  ).rejects.toThrow('cannot inspect');
  await expect(service.prepare({ ...options, page: 8, highlight })).rejects.toThrow(
    'does not belong',
  );
  await expect(service.prepare({ ...options, page: 0 })).rejects.toThrow('outside');
  await expect(service.preparePages(options, Array(9).fill(1))).rejects.toThrow('eight pages');
});

it('handles scanned PDF pages and mixed OCR/vision roles without silent image fallback', async () => {
  const { options, service } = await fixture();
  const pdf = await PDFDocument.create();
  const sample = await pdf.embedPng(await readFile('src/extraction/probe.png'));
  pdf.addPage([500, 200]).drawImage(sample);
  const reader = await PdfReader.open(await pdf.save(), 'scan.pdf');
  readers.push(reader);
  const image = vi.spyOn(reader, 'image').mockResolvedValue(crop);
  const scan = { ...options, reader, page: 1, primaryVision: false };
  await expect(service.prepare(scan)).rejects.toThrow('transcription');
  expect(image).not.toHaveBeenCalled();
  const read = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ text: 'OAK 27' }))
    .mockResolvedValueOnce(Response.json({ text: 'A red circle beside the text.' }));
  transport(read);
  await service.configure(ocr);
  const result = await service.prepare({ ...scan, semantic: true });
  expect(result).toMatchObject({
    method: 'ocr',
    status: 'partial',
    model: ocr.model,
    bookId: reader.book.id,
  });
  expect(result.warning).toContain('cannot interpret diagrams');
  expect(result.text).toContain('OAK 27');
  expect(result.image).toBeUndefined();
  expect(JSON.parse(String(read.mock.calls[0][1]?.body))).toEqual({
    handle: expect.any(String),
    image: crop,
  });
  await service.configure(vision);
  const next = await service.prepare({ ...scan, semantic: true });
  expect(next.text).toContain('red circle');
  expect(next.method).toBe('vision');
  expect(next.image).toBeUndefined();
  expect(read).toHaveBeenCalledTimes(2);
});

it('coalesces requests, isolates book/page/crop/configuration and evicts least-recently-used entries', async () => {
  const { options, service, highlight } = await fixture();
  const read = vi
    .fn<typeof fetch>()
    .mockImplementation(async () => Response.json({ text: 'equation' }));
  transport(read);
  await service.configure(ocr);
  const request = { ...options, visual: true };
  const [one, two] = await Promise.all([service.prepare(request), service.prepare(request)]);
  expect(one).toEqual(two);
  one.text = 'modified';
  expect((await service.prepare(request)).text).toEqual(two.text);
  expect(read).toHaveBeenCalledTimes(1);
  await service.prepare({ ...request, page: 8 });
  await service.prepare({ ...request, highlight });
  await service.prepare({ ...request, highlight });
  expect(read).toHaveBeenCalledTimes(3);
  const book = await PDFDocument.load(options.reader.bytes);
  book.setTitle('Different PDF, same page number');
  const reader = await PdfReader.open(await book.save(), 'second.pdf');
  readers.push(reader);
  vi.spyOn(reader, 'image').mockResolvedValue(crop);
  await service.prepare({ ...request, reader });
  expect(read).toHaveBeenCalledTimes(4);
  for (let i = 1; i <= 32; i++) {
    const ref = structuredClone(highlight);
    ref.highlight.region.x = i / 1000;
    await service.prepare({ ...request, highlight: ref });
  }
  await service.prepare(request);
  expect(read).toHaveBeenCalledTimes(37);
  service.clearCache();
  await service.prepare(request);
  await service.configure({ ...ocr, model: 'new-model' });
  await service.prepare(request);
  expect(read).toHaveBeenCalledTimes(39);
});

it('isolates cancelled subscribers, stops stale extraction and never caches failed or oversized work', async () => {
  const { options, service, highlight } = await fixture();
  const read = vi
    .fn<typeof fetch>()
    .mockImplementationOnce(async () => Response.json({ error: 'Try later' }, { status: 502 }))
    .mockImplementationOnce(async () => Response.json({ text: 'success' }))
    .mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) =>
          init!.signal!.addEventListener('abort', () => reject(init!.signal!.reason)),
        ),
    );
  transport(read);
  await service.configure(ocr);
  const request = { ...options, visual: true };
  await expect(service.prepare(request)).rejects.toThrow('Try later');
  expect((await service.prepare(request)).text).toContain('success');
  await expect(
    service.prepare({ ...request, highlight: { ...highlight, image: 'x'.repeat(12_000_001) } }),
  ).rejects.toThrow('too large');
  service.clearCache();
  const controller = new AbortController();
  const consumer = service.prepare({ ...request, highlight, signal: controller.signal });
  const shared = service.prepare({ ...request, highlight });
  await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(3));
  controller.abort();
  await expect(consumer).rejects.toMatchObject({ name: 'AbortError' });
  expect(read.mock.calls[2][1]?.signal?.aborted).toBe(false);
  const second = service.prepare({ ...request, page: 8 });
  await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(4));
  await expect(service.prepare({ ...request, page: 9 })).rejects.toThrow('Two images');
  const results = Promise.allSettled([shared, second]);
  await service.configure(vision);
  expect((await results).every((r) => r.status === 'rejected')).toBe(true);
  expect(read.mock.calls[2][1]?.signal?.aborted).toBe(true);
});

it('tests a fixed synthetic image, validates responses, isolates credentials and revokes handles', async () => {
  const http = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(response('OAK 27'))
    .mockResolvedValueOnce(response('Connected'))
    .mockResolvedValueOnce(response('A red circle'))
    .mockResolvedValueOnce(response('synthetic-secret'));
  const route = createExtractionService(http);
  const signal = new AbortController().signal;
  expect(await route('test', ocr, signal)).toEqual({ verified: true });
  expect(await route('test', vision, signal)).toEqual({ verified: false });
  expect(await route('test', vision, signal)).toEqual({ verified: true });
  const test = http.mock.calls[0][1]!;
  expect(new Headers(test.headers).has('Authorization')).toBe(false);
  const payload = JSON.parse(String(test.body));
  expect(payload.messages[0].content[1].image_url.url).toBe(
    'data:image/png;base64,' + (await readFile('src/extraction/probe.png')).toString('base64'),
  );
  expect(payload.messages[0].content[0].text).not.toContain('OAK');
  const session = (await route('use', { ...vision, apiKey: 'synthetic-secret' }, signal)) as {
    handle: string;
  };
  expect(Object.keys(session)).toEqual(['handle']);
  await expect(route('extract', { ...session, image: crop }, signal)).rejects.toThrow(
    'Unsafe extraction',
  );
  expect(new Headers(http.mock.calls[3][1]?.headers).get('Authorization')).toBe(
    'Bearer synthetic-secret',
  );
  await route('release', session, signal);
  await expect(route('extract', { ...session, image: crop }, signal)).rejects.toThrow('expired');
  await expect(route('test', { ...ocr, baseUrl: 'file:///private' }, signal)).rejects.toThrow(
    'base URL',
  );
});
it('bounds upstream work and rejects truncation, redirects, auth failures and timeouts safely', async () => {
  const http = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(response('x'.repeat(260000)))
    .mockResolvedValueOnce(
      Response.json({ choices: [{ message: { content: 'partial' }, finish_reason: 'length' }] }),
    )
    .mockResolvedValueOnce(new Response('credentials', { status: 307 }))
    .mockResolvedValueOnce(new Response('credentials', { status: 401 }))
    .mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) =>
          init!.signal!.addEventListener('abort', () => reject(init!.signal!.reason)),
        ),
    );
  const route = createExtractionService(http, 40);
  const signal = new AbortController().signal;
  for (const error of ['too large', 'incomplete', 'final API', 'access denied', 'timed out']) {
    await expect(route('test', ocr, signal)).rejects.toThrow(error);
  }
  expect(http.mock.calls[2][1]?.redirect).toBe('manual');
});
