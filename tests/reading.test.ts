import { PDFDocument } from 'pdf-lib';
import { it, expect, vi, afterEach } from 'vitest';
import { sampleBundle } from './sampleBundle';
import { Environment } from '../src/app/Environment';
import { newId, BundleStateSchema } from '../src/domain';
import { WorkingRepository } from '../src/persistence/WorkingRepository';
import { deleteDatabase } from '../src/persistence/database';
import { extraction, type ExtractionResult } from '../src/extraction/service';
import { readingService } from '../src/reading/service';
import { tutorRuntime } from '../src/tutor/runtime';
import { prepareEvidence, mappingStale } from '../src/reading/prepare';
import { buildTutorRequest } from '../src/tutor/context';
import { exportBundle, importBundle } from '../src/bundle/bundle';
import { strFromU8, strToU8, zipSync, unzipSync } from 'fflate';
const envs: Environment[] = [];
async function setup() {
  const env = new Environment(new WorkingRepository('reading-' + newId()));
  envs.push(env);
  await env.replace(await sampleBundle(true));
  return { env, service: readingService(env), state: () => env.getSnapshot().data!.state };
}
afterEach(async () => {
  vi.restoreAllMocks();
  for (const env of envs.splice(0)) {
    await env.getSnapshot().reader?.destroy();
    await deleteDatabase(env.repository.name);
  }
});
it('shares requests, preserves a long extent and rejects altered cursors, page claims and section IDs', async () => {
  const { service, env, state } = await setup();
  const spy = vi.spyOn(extraction, 'prepare');
  const start = service.forward({ range: [1, 10] });
  await expect(service.forward()).resolves.toMatch(/Resolving|Preparing/);
  await start;
  const checkpoint = state().reading!.active;
  expect(checkpoint.pages.map((p) => p.page)).toEqual([1, 2, 3]);
  expect(checkpoint.boundary.end).toEqual(10);
  expect(spy).toHaveBeenCalledTimes(3);
  await service.forward();
  expect(state().reading!.active.pages).toHaveLength(6);
  expect(state().reading!.active.pages.slice(0, 3)).toEqual(checkpoint.pages);
  const wrong = structuredClone(state());
  wrong.reading!.active.cursor = 11;
  expect(BundleStateSchema.safeParse(wrong).success).toBe(false);
  wrong.reading!.active.cursor = 3;
  wrong.reading!.active.pages[0].page = 3;
  expect(BundleStateSchema.safeParse(wrong).success).toBe(false);
  const zip = unzipSync(await exportBundle(env.getSnapshot().data!));
  const meta = JSON.parse(strFromU8(zip['metadata/history.json']));
  meta.reading.active.boundary.id = newId();
  zip['metadata/history.json'] = strToU8(JSON.stringify(meta));
  await expect(importBundle(zipSync(zip))).rejects.toThrow(/identity/);
  expect(state().reading!.active.progress).toBe('reading');
});
it('a switch of models aborts a stalled request without appending a late checkpoint', async () => {
  const { env, service, state } = await setup();
  const original = extraction.prepare.bind(extraction);
  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  const spy = vi.spyOn(extraction, 'prepare').mockImplementation(async (req) => {
    const result = await original(req);
    if (req.page === 4) await held;
    return result;
  });
  const started = service.forward({ range: [3, 5] });
  await vi.waitFor(() => expect(spy).toHaveBeenCalledTimes(2));
  tutorRuntime.select();
  release();
  await started;
  expect(state().reading!.active.pages.map((p) => p.page)).toEqual([3]);
  const first = structuredClone(state().reading!.active.pages[0]);
  await service.forward();
  expect(state().reading!.active.pages[0]).toEqual(first);
  const r = await buildTutorRequest({
    data: env.getSnapshot().data!,
    reader: env.getSnapshot().reader!,
    userMessage: 'Continue this concept.',
  });
  expect(r.sectionContext).toMatchObject({ cursor: 3, prepared: 3 });
  expect(r.sectionContext).not.toHaveProperty('pages');
  expect(state().reading?.lastFinished).toBeUndefined();
});
it('uses isolated primary visual mapping and preserves source on invalid mapping or provider failure', async () => {
  const { state } = await setup();
  const source: ExtractionResult = {
    bookId: state().book.id,
    page: 6,
    version: 1,
    status: 'ready',
    fidelity: 'PDF 1.5x',
    method: 'primary',
    image: 'data:image/png;base64,AA==',
    text: 'Definition: Independent vectors are not multiples.',
    at: new Date().toISOString(),
  };
  const session = vi.spyOn(tutorRuntime, 'getSession').mockReturnValue({
    id: 'compatible',
    model: 'synthetic-vision',
    handle: 'test',
    capabilities: { tools: true, structuredOutput: false, vision: true, text: true },
  });
  const send = vi
    .spyOn(tutorRuntime, 'respond')
    .mockResolvedValueOnce({
      message: 'mapped',
      mapping: { page: 6, items: [{ kind: 'concept', text: 'Independent vectors' }] },
    })
    .mockResolvedValueOnce({ message: 'bad', mapping: { page: 55, items: [] } })
    .mockRejectedValueOnce(Error('outage'));
  const run = () =>
    prepareEvidence(source, state(), vi.fn(), undefined, new AbortController().signal);
  const first = await run();
  expect(first.map.items).toContainEqual({ kind: 'concept', text: 'Independent vectors' });
  expect(send.mock.calls[0][0]).toMatchObject({
    purpose: 'section-map',
    pageContext: { pageNumber: 6, image: source.image },
    learnerContext: { notes: [], reviews: [], preferences: [] },
    recentChat: [],
  });
  expect(first).not.toHaveProperty('image');
  for (let i = 0; i < 2; i++)
    expect(await run()).toMatchObject({ retryable: true, quality: 'partial', text: source.text });
  session.mockReturnValue(undefined);
  expect(mappingStale(first)).toBe(true);
});

it('pauses at the bounded map window before retiring the reading cursor, then resumes after movement', async () => {
  const { env, service, state } = await setup();
  const pdf = await PDFDocument.create();
  for (let i = 1; i <= 27; i++)
    pdf
      .addPage()
      .drawText('Definition of vectors and bases in linear algebra on this long section page ' + i);
  await env.open(await pdf.save(), 'long.pdf');
  const spy = vi.spyOn(extraction, 'prepare');
  await service.forward({ range: [1, 27] });
  for (let i = 1; i < 8; i++) await service.forward();
  const first = state().reading!.active.pages[0];
  expect(state().reading!.active.pages).toHaveLength(24);
  expect(await service.forward()).toContain('Current reading page protected');
  expect(spy).toHaveBeenCalledTimes(24);
  expect(state().reading!.active.pages[0]).toEqual(first);
  await service.move(4);
  await service.forward();
  const a = state().reading!.active;
  expect(a.pages).toHaveLength(24);
  expect(a.pages[0].page).toBe(4);
  expect(a.pages.at(-1)?.page).toBe(27);
  expect(a.retiredThrough).toEqual(3);
  expect(a.progress).toBe('reading');
});
