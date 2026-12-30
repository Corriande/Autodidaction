import { reconnect } from './reconnect';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { PDFDocument, rgb } from 'pdf-lib';

const title = 'Thinking with vectors';
const heading = 'Directions in the plane';
const definition = 'Definition: Independent vectors give zero only with zero coefficients.';
const question = 'Are [1, 0] and [0, 1] linearly independent?';
const solution = 'Each coordinate forces its own coefficient to vanish.';
const note = 'Test the two coordinates separately before drawing a conclusion.';
const source = {
  id: 'S1',
  title: 'The geometry of vector addition',
  url: 'https://example.org/geometry',
  snippet: 'Place the tail of the second vector at the head of the first.',
};
const button = (node: Page | Locator, name: string) =>
  node.getByRole('button', { name, exact: true });
const composer = (page: Page) => page.getByLabel('Ask about the textbook');
const messages = (page: Page) => page.locator('.chat-message');
const proposal = (page: Page, name: string) =>
  page.getByRole('region', { name: name + ' proposal' }).last();
const activity = (page: Page, kind: string) =>
  page.locator('.learning-component[data-kind="' + kind + '"]').last();
const progress = (page: Page) => page.getByTestId('reading-status');

async function openFixture(page: Page) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(title);
  const pages = [
    [
      heading,
      definition,
      'Equation 1: a[1, 0] + b[0, 1] = [a, b]',
      'Figure 1. Coordinate directions',
    ],
    [
      'Testing the two coordinates',
      'Definition: A basis is an independent spanning set.',
      'Exercise 1: ' + question,
      'Exercise 2: What happens if the second vector is twice the first?',
      'See answers on PDF page 8.',
    ],
    ['Combining arrows', 'Example 1: Place the next arrow at the end of the previous one.'],
    ['Scaling a vector', 'Definition: A scalar multiplies both coordinates.'],
    ['Opposite directions', 'Example 2: The vectors [1, 0] and [-1, 0] add to zero.'],
    ['Linear combinations', 'Example 3: Try a negative coefficient.'],
    ['A final check', 'Compare the resulting direction with the two original directions.'],
    ['Solutions', 'Solution 1: ' + solution],
  ];
  for (const [i, lines] of pages.entries()) {
    const sheet = pdf.addPage([612, 792]);
    lines.forEach((text, j) => sheet.drawText(text, { x: 48, y: 735 - 42 * j, size: j ? 14 : 20 }));
    if (i === 0)
      for (const [x, y] of [
        [280, 470],
        [90, 555],
      ])
        sheet.drawLine({
          start: { x: 90, y: 470 },
          end: { x, y },
          color: rgb(0.12, 0.4, 0.3),
          thickness: 3,
        });
  }
  const bytes = Buffer.from(await pdf.save());
  const map = {
    schemaVersion: '0.1.0',
    metadata: { title },
    bookId: 'flagship',
    pageCount: 8,
    provenance: 'prepared-fixture',
    index: [],
    toc: [
      { id: 'directions', title: heading, pageStart: 1, pageEnd: 7, children: [] },
      { id: 'solutions', title: 'Solutions', pageStart: 8, pageEnd: 8, children: [] },
    ],
  };
  await page
    .getByTestId('pdf-input')
    .setInputFiles({ name: 'vectors.pdf', mimeType: 'application/pdf', buffer: bytes });
  await expect(page.getByLabel('Page number')).toHaveValue('1');
  await page.getByTestId('source-map-input').setInputFiles({
    name: 'map.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(map)),
  });
  await expect(page.locator('.toc-link')).toHaveCount(2);
  await expect(page.locator('.textLayer')).toContainText(definition);
  await expect(button(page, 'Save Learning State')).toBeEnabled();
  await expect(composer(page)).toBeInViewport();
  await expect(page.getByTestId('pdf-page')).toBeInViewport();
  expect((await page.locator('.library').boundingBox())!.width).toBeLessThan(
    (await page.locator('.reading-pane').boundingBox())!.width,
  );
  return bytes;
}
async function snapshot(page: Page) {
  return page.evaluate(async () => {
    const url = '/src/persistence/WorkingRepository.ts';
    const { WorkingRepository } = (await import(
      url
    )) as typeof import('../src/persistence/WorkingRepository');
    const repo = new WorkingRepository(),
      data = await repo.load();
    const encode = (value: Uint8Array) =>
      btoa(Array.from(value, (n) => String.fromCharCode(n)).join(''));
    return {
      state: data?.state,
      counts: await repo.counts(),
      pdf: data && encode(data.pdf),
      crops: Object.fromEntries(
        Object.entries(data?.assets ?? {}).map(([id, b]) => [id, encode(b)]),
      ),
    };
  });
}
async function state(page: Page) {
  return (await snapshot(page)).state!;
}
async function request(page: Page) {
  return page.evaluate(async () => {
    const url = '/src/tutor/runtime.ts';
    const { tutorRuntime } = (await import(url)) as typeof import('../src/tutor/runtime');
    return tutorRuntime.lastRequest;
  });
}
async function instrument(page: Page) {
  await page.evaluate(async () => {
    const runtime = '/src/tutor/runtime.ts',
      service = '/src/extraction/service.ts';
    const { tutorRuntime } = (await import(runtime)) as typeof import('../src/tutor/runtime');
    const { extraction } = (await import(service)) as typeof import('../src/extraction/service');
    const prepare = extraction.prepare.bind(extraction),
      respond = tutorRuntime.mock.respond.bind(tutorRuntime.mock);
    const counters = { calls: 0, pages: [] as number[] };
    Reflect.set(window, 'studyMetrics', counters);
    tutorRuntime.mock.respond = (...args) => {
      counters.calls++;
      return respond(...args);
    };
    extraction.prepare = (input) => {
      counters.pages.push(input.page);
      return prepare(input);
    };
  });
}
const metrics = (page: Page) =>
  page.evaluate(() => Reflect.get(window, 'studyMetrics') as { calls: number; pages: number[] });
async function date(page: Page, day: number) {
  await page.evaluate(async (n) => {
    const url = '/src/learning/clock.ts';
    const { setTestTime } = (await import(url)) as typeof import('../src/learning/clock');
    setTestTime('2026-01-' + n + 'T12:00:00.000Z');
  }, day);
}
async function turn(page: Page, action: () => Promise<void>) {
  const n = await messages(page).count();
  await action();
  await expect(messages(page)).toHaveCount(n + 2);
  await expect(button(page, 'Send question')).toBeVisible();
}
async function ask(page: Page, text: string) {
  await composer(page).fill(text);
  await turn(page, () => button(page, 'Send question').click());
}
async function accept(page: Page, type: string) {
  const card = proposal(page, type);
  await expect(card).toHaveAttribute('data-status', 'suggested');
  await button(card, 'Accept').click();
  await expect(card).toHaveAttribute('data-status', 'saved');
}
async function chooseMock(page: Page) {
  await button(page, 'Models').click();
  await page.getByText('Choose tutor connection').click();
  await page.getByLabel('AI provider').selectOption('mock');
  await button(page, 'Use Provider').click();
  await expect(page.locator('.desktop-tutor .pill')).toHaveText('Offline mock');
  await page.getByText('Connection capabilities').click();
  await expect(page.locator('.features')).toContainText('Tools · supported (fixture)');
  await expect(page.locator('.features')).toContainText('Images · supported (fixture)');
  await page.getByText('Choose tutor connection').click();
}
async function highlight(page: Page) {
  await ask(page, 'Highlight "' + heading + '" on page 1 with note: Use this heading to return.');
  await expect(button(page, 'View saved highlight')).toBeVisible();
  const direct = await snapshot(page);
  expect(direct.state!.highlights).toMatchObject([
    { pageNumber: 1, extractedText: heading, userNote: 'Use this heading to return.' },
  ]);
  await ask(page, 'Suggest highlight 1');
  const image = proposal(page, 'highlight').getByAltText('Original PDF preview on page 1');
  await expect(image).toBeVisible();
  const preview = await image.getAttribute('src');
  expect((await snapshot(page)).crops).toEqual(direct.crops);
  await accept(page, 'highlight');
  const approved = await snapshot(page);
  const candidate = approved.state!.highlights.find((h) => h.extractedText === definition)!;
  expect('data:image/png;base64,' + approved.crops[candidate.assetId]).toBe(preview);
  await button(page, 'Draw highlight').click();
  const box = (await page.locator('.highlight-interaction').boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.1, box.y + box.height * 0.27);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.53, box.y + box.height * 0.43, { steps: 5 });
  await page.mouse.up();
  await page.getByLabel('Highlight note (optional)').fill('Coordinate directions');
  await button(page.getByRole('dialog'), 'Save highlight').click();
  await expect(page.locator('.highlight-overlay')).toHaveCount(3);
  const manual = await snapshot(page);
  const drawn = manual.state!.highlights.find((h) => h.userNote === 'Coordinate directions')!;
  for (const [key, value] of Object.entries({ x: 0.1, y: 0.27, width: 0.43, height: 0.16 }))
    expect(drawn.region[key as keyof typeof drawn.region]).toBeCloseTo(value, 2);
  await expect(page.getByAltText('Original highlight crop', { exact: true })).toHaveAttribute(
    'src',
    'data:image/png;base64,' + manual.crops[drawn.assetId],
  );
  await button(page, 'Clear selected highlight').click();
  await ask(page, 'Next reading page');
  await expect(page.getByLabel('Page number')).toHaveValue('2');
  await ask(page, 'Suggest highlight 1');
  const rejected = proposal(page, 'highlight');
  await expect(rejected.getByAltText('Original PDF preview on page 2')).toBeVisible();
  await button(rejected, 'Dismiss').click();
  await expect(rejected).toHaveAttribute('data-status', 'dismissed');
  expect((await snapshot(page)).crops).toEqual(manual.crops);
}
async function practice(page: Page) {
  const mapped = (await state(page)).reading!.active.pages[1].map.exercises;
  expect(mapped).toMatchObject([
    { number: '1', page: 2, question, status: 'verified', solution: { page: 8, text: solution } },
    { number: '2', status: 'unavailable' },
  ]);
  await ask(page, 'Save exercise 1 on page 2');
  await expect(messages(page).last()).toContainText(question);
  await ask(page, 'Give me a hint without showing the answer.');
  expect(JSON.stringify(await request(page))).not.toContain(solution);
  await expect(page.locator('.chat-transcript')).not.toContainText(solution);
  await ask(page, 'My answer to exercise 1: Independent because both coefficients must vanish.');
  await ask(page, 'Rate exercise 1 2/5');
  await ask(page, 'Save exercise 2 on page 2');
  await ask(page, 'Show solution for exercise 2');
  await expect(messages(page).last()).toContainText('Textbook solution unavailable');
  const saved = await state(page);
  expect(saved.practice).toMatchObject([
    {
      question,
      solution: { page: 8, text: solution },
      attempts: [{ answer: 'Independent because both coefficients must vanish.', difficulty: 2 }],
    },
    { attempts: [] },
  ]);
  expect(saved.practice![1].solution).toBeUndefined();
  expect(saved.notes).toEqual([]);
  await ask(page, 'Show solution for exercise 1');
  await expect(messages(page).last()).toContainText(solution);
}
async function activities(page: Page) {
  await ask(page, 'Quiz me');
  const quiz = activity(page, 'quiz');
  await quiz.getByRole('radio').first().check();
  await turn(page, () => button(quiz, 'Submit answer').click());
  await expect(messages(page).last()).toContainText('Independent vectors');
  const card = proposal(page, 'note');
  await button(card, 'Revise').click();
  await card.getByLabel('Revised note').fill(note);
  await button(card, 'Preview revision').click();
  await expect(card).toContainText('Revision 2');
  expect((await state(page)).notes).toEqual([]);
  await accept(page, 'note');
  await button(quiz, 'Try again').click();
  await quiz.getByRole('radio').nth(1).check();
  await turn(page, () => button(quiz, 'Submit answer').click());
  const pref = proposal(page, 'preference');
  await button(pref, 'Dismiss').click();
  await expect(pref).toHaveAttribute('data-status', 'dismissed');
  await ask(page, 'Save a preference: Explain with geometric examples.');
  await expect(button(page, 'View saved preference')).toBeVisible();
  for (const [kind, prompt, name] of [
    ['plot', 'Plot a parabola', 'a'],
    ['geometry', 'Show vector addition', 'scale'],
  ] as const) {
    await ask(page, prompt);
    const graph = activity(page, kind);
    await graph.scrollIntoViewIfNeeded();
    await expect(graph.getByTestId('plane').locator('svg').first()).toBeVisible();
    const counts = await metrics(page),
      slider = graph.getByRole('slider', { name, exact: true });
    await slider.press('ArrowRight');
    await expect(slider).toHaveValue('1.25');
    expect(await metrics(page)).toEqual(counts);
    await turn(page, () => button(graph, 'Discuss graph').click());
    const interaction = (await request(page))?.interaction;
    expect(interaction?.event).toMatchObject({
      componentId: await graph.getAttribute('data-component-id'),
      kind,
      attempt: 1,
      values: kind === 'plot' ? { a: 1.25 } : { scale: 1.25, 'sum.x': 6.25, 'sum.y': 3.75 },
    });
    expect((await metrics(page)).calls).toBe(counts.calls + 1);
  }
  await ask(page, 'Show a bar chart');
  const chart = activity(page, 'chart');
  await chart.scrollIntoViewIfNeeded();
  await expect(chart.getByTestId('chart').locator('svg')).toBeVisible();
  await expect(chart).toContainText('Illustrative generated data');
  await chart.getByLabel('Selected data row').selectOption('1');
  await turn(page, () => button(chart, 'Discuss chart').click());
  await ask(page, 'Show math examples');
  await expect(messages(page).last().locator('.katex-display')).toBeVisible();
  const saved = await state(page),
    context = await request(page);
  expect(saved.notes).toMatchObject([{ body: note, sourcePages: [2] }]);
  expect(saved.preferences).toMatchObject([{ text: 'Explain with geometric examples.' }]);
  expect(context?.learnerContext.notes).toEqual(saved.notes);
  expect(context?.learnerContext.preferences).toEqual(saved.preferences);
  expect(saved.practice![0].attempts).toHaveLength(1);
  const events = saved.chat.flatMap((m) => m.interaction ?? []);
  expect(events.map((e) => e.kind)).toEqual(['quiz', 'quiz', 'plot', 'geometry', 'chart']);
  expect(new Set(events.map((e) => e.id)).size).toBe(5);
  expect(events.slice(0, 2)).toMatchObject([
    { answer: 'a', attempt: 1 },
    { answer: 'b', attempt: 2 },
  ]);
  expect(events[4].values).toEqual({ row: 1 });
  expect(saved.reading!.active).toMatchObject({ cursor: 2, progress: 'reading' });
  await ask(page, 'Suggest a review');
  expect((await state(page)).reviews).toEqual([]);
  await accept(page, 'review');
  await button(page, 'Review').click();
  await expect(page.getByTestId('due-count')).toHaveText('0 due');
  expect((await state(page)).reviews).toMatchObject([
    { sourcePages: [2], priority: 0.7, reviewCount: 0, nextReviewAt: '2026-01-18T12:00:00.000Z' },
  ]);
  await date(page, 18);
  await expect(button(page, 'View due reviews')).toBeVisible();
  await button(page, 'Keep studying').click();
  await expect(page.getByTestId('due-count')).toHaveText('1 due');
}
async function search(page: Page) {
  const key = 'fixture-' + crypto.randomUUID(),
    handle = crypto.randomUUID(),
    query = 'vector addition geometry';
  const result = {
    version: 1,
    id: crypto.randomUUID(),
    route: 'brave',
    at: new Date().toISOString(),
    status: 'ok',
    sources: [source],
    limitation: 'Snippets only.',
  };
  const sent: unknown[] = [];
  await page.route('**/api/provider/search/use', (r) => r.fulfill({ json: { handle } }));
  await page.route('**/api/provider/search/release', (r) => r.fulfill({ json: {} }));
  await page.route('**/api/provider/search/run', async (r) => {
    sent.push(r.request().postDataJSON());
    await r.fulfill({ json: result });
  });
  await button(page, 'Models').click();
  await page.getByText('Web search', { exact: true }).click();
  const mode = page.getByLabel('Search mode');
  await expect(mode).toHaveValue('off');
  await mode.selectOption('brave');
  await page.getByLabel('Brave API key').fill(key);
  await button(page, 'Apply search').click();
  await expect(page.locator('.search-settings')).toContainText('Active · Brave Search');
  await expect(page.getByLabel('Brave API key')).toHaveValue('');
  await expect(page.locator('.desktop-tutor .pill')).toHaveText('Offline mock');
  await composer(page).fill('Search web for ' + query);
  await turn(page, async () => {
    await button(page, 'Send question').click();
    await expect(button(page, 'Confirm search')).toBeVisible();
    expect(sent).toEqual([]);
    await button(page, 'Confirm search').click();
  });
  expect(sent).toEqual([{ handle, query, maxResults: 5 }]);
  const link = page.locator('.web-evidence a');
  await expect(link).toHaveAttribute('href', source.url);
  await expect(link).toContainText(source.title);
  const saved = await state(page);
  expect(saved.chat.at(-1)?.web).toMatchObject({ result, citedIds: ['S1'] });
  await mode.selectOption('off');
  await button(page, 'Apply search').click();
  await expect(page.locator('.search-settings')).toContainText(/Active · Off/i);
  await ask(page, 'Return to the printed exercise.');
  expect((await request(page))?.dueReviewIds).toEqual([saved.reviews[0].id]);
  expect((await request(page))?.sourceContext.title).toBe(title);
  expect(sent).toHaveLength(1);
  expect((await state(page)).reviews).toEqual(saved.reviews);
  return { key, handle, sent };
}
async function clear(page: Page) {
  page.once('dialog', (d) => d.accept());
  await button(page, 'Clear working state').click();
  await expect(button(page, 'Open a textbook')).toBeVisible();
  await page.reload();
  const empty = await snapshot(page);
  expect(empty.state).toBeUndefined();
  expect(empty.crops).toEqual({});
  expect(Object.values(empty.counts).every((n) => n === 0)).toBe(true);
}
async function verifyLegacy(page: Page) {
  const file = 'phase2_harness/harness/fixtures/legacy.autodidaction';
  const archive = unzipSync(await readFile(file));
  await page.getByTestId('bundle-input').setInputFiles(file);
  await expect(page.getByLabel('Page number')).toHaveValue('6');
  await expect(page.locator('.textLayer')).toContainText('linearly independent');
  await expect(messages(page)).toHaveCount(12);
  const legacy = await snapshot(page),
    s = legacy.state!;
  expect(s.reading).toBeUndefined();
  expect(s.practice).toBeUndefined();
  expect(s.chat).toEqual(
    strFromU8(archive['learning/chat.jsonl'])
      .trim()
      .split('\n')
      .map((v) => JSON.parse(v)),
  );
  expect(legacy.pdf).toBe(Buffer.from(archive['source/textbook.pdf']).toString('base64'));
  for (const [k, path] of [
    ['notes', 'learning/notes.json'],
    ['reviews', 'learning/reviews.json'],
    ['preferences', 'learning/preferences.json'],
    ['highlights', 'highlights/highlights.json'],
  ] as const) {
    expect(s[k]).toHaveLength(1);
    expect(s[k]).toEqual(JSON.parse(strFromU8(archive[path])));
  }
  const bad = zipSync({ ...archive, 'source/textbook.pdf': strToU8('tampered') });
  await page.getByTestId('bundle-input').setInputFiles({
    name: 'bad.autodidaction',
    mimeType: 'application/zip',
    buffer: Buffer.from(bad),
  });
  await expect(page.locator('.error-banner')).toBeVisible();
  expect(await snapshot(page)).toEqual(legacy);
}

test('CF5 flagship study, appendix practice, interactive feedback, opt-in evidence, clean restore and deliberate advance', async ({
  page,
}, info) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1440, height: 940 });
  const start = performance.now(),
    times: Record<string, number> = {};
  let last = start;
  const mark = (key: string) => {
    const t = performance.now();
    times[key] = Math.round(t - last);
    last = t;
  };
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/#reader');
  await expect(button(page, 'Open Learning State')).toBeEnabled();
  expect((await snapshot(page)).state).toBeUndefined();
  await date(page, 15);
  await instrument(page);
  const bytes = await openFixture(page);
  await chooseMock(page);
  const cdp = await page.context().newCDPSession(page);
  const heap = async () =>
    Math.round((await cdp.send('Runtime.getHeapUsage')).usedSize / 1024 / 1024);
  const heapMiB = { opened: await heap(), studied: 0, restored: 0 };
  mark('openAndConfigure');
  await turn(page, () => button(page, 'Read forward').click());
  await expect(progress(page)).toContainText('3/7 prepared');
  const first = await state(page),
    boundary = first.reading!.active.boundary;
  expect(boundary).toMatchObject({
    title: heading,
    start: 1,
    end: 7,
    provisional: false,
    bookId: first.book.id,
  });
  expect(first.reading!.active.pages.map((p) => p.page)).toEqual([1, 2, 3]);
  expect(first.notes).toEqual([]);
  expect(first.highlights).toEqual([]);
  expect(first.practice ?? []).toEqual([]);
  mark('prepareFirstThree');
  await ask(page, 'Pause reading');
  await expect(progress(page)).toContainText(/paused/i);
  const beforeResume = await metrics(page);
  await ask(page, 'Continue');
  await expect(progress(page)).toContainText('6/7 prepared');
  expect((await metrics(page)).pages.slice(beforeResume.pages.length)).toEqual([4, 5, 6]);
  expect((await state(page)).reading!.active.pages.slice(0, 3)).toEqual(
    first.reading!.active.pages,
  );
  mark('pauseAndResume');
  await ask(page, 'Explain the definition.');
  expect((await request(page))?.pageContext.text).toContain(definition);
  expect((await request(page))?.sectionContext).toMatchObject({
    id: boundary.id,
    cursor: 1,
    prepared: 6,
  });
  await ask(page, 'Explain the diagram.');
  expect((await request(page))?.pageContext.image).toMatch(/^data:image\/png;base64,/);
  await highlight(page);
  await practice(page);
  mark('discussionCropsAndPractice');
  await activities(page);
  mark('interactionsAndReview');
  const { key, handle, sent } = await search(page);
  mark('configureSearchAndDiscuss');
  const before = await snapshot(page),
    s = before.state!;
  expect(s.reading!.active.pages).toHaveLength(6);
  expect(s.reader.pageNumber).toBe(2);
  expect(s.reading!.active.cursor).toBe(2);
  expect(s.reading!.lastFinished).toBeUndefined();
  const path = info.outputPath('flagship.autodidaction');
  const pending = page.waitForEvent('download');
  await button(page, 'Save Learning State').click();
  await (await pending).saveAs(path);
  const bundle = await readFile(path),
    entries = unzipSync(bundle);
  expect(entries['source/textbook.pdf']).toBeUndefined();
  const detached = structuredClone(before);
  detached.state!.reading!.active.pages = [];
  expect(JSON.parse(strFromU8(entries['metadata/history.json'])).reading).toEqual(
    detached.state!.reading,
  );
  const crops = Object.keys(entries).filter((k) => k.startsWith('highlights/assets/'));
  expect(crops).toHaveLength(3);
  for (const h of s.highlights)
    expect(Buffer.from(entries['highlights/assets/' + h.assetId + '.png']).toString('base64')).toBe(
      before.crops[h.assetId],
    );
  for (const payload of Object.values(entries)) {
    for (const secret of [key, handle, 'data:image/png;base64,'])
      expect(Buffer.from(payload).includes(secret)).toBe(false);
  }
  const workload = await metrics(page);
  heapMiB.studied = await heap();
  mark('exportAndInspect');
  await clear(page);
  await instrument(page);
  const background: string[] = [];
  await page.route('**/api/provider/**', async (r) => {
    if (r.request().method() === 'POST') background.push(r.request().url());
    await r.abort();
  });
  mark('destroyAndReload');
  await page.getByTestId('bundle-input').setInputFiles(path);
  await reconnect(page, false, [
    { name: 'vectors.pdf', mimeType: 'application/pdf', buffer: bytes },
    {
      name: 'map.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(s.sourceMap)),
    },
  ]);
  await expect(messages(page)).toHaveCount(s.chat.length);
  await expect(progress(page)).toContainText('0/7 prepared');
  await expect(page.getByLabel('Page number')).toHaveValue('2');
  await expect(page.locator('.textLayer')).toContainText(question);
  expect(await snapshot(page)).toEqual(detached);
  mark('importAndCompare');
  await expect(page.locator('.web-evidence a')).toHaveAttribute('href', source.url);
  await expect(page.locator('.katex-display').first()).toBeVisible();
  await expect(activity(page, 'quiz').getByRole('radio').nth(1)).toBeChecked();
  await expect(button(page, 'View due reviews')).toBeVisible();
  for (const [kind, label] of [
    ['plot', 'a'],
    ['geometry', 'scale'],
  ]) {
    const graph = activity(page, kind);
    await graph.scrollIntoViewIfNeeded();
    await expect(graph.getByRole('slider', { name: label, exact: true })).toHaveValue('1.25');
    await expect(graph.getByTestId('plane').locator('svg').first()).toBeVisible();
  }
  const chart = activity(page, 'chart');
  await chart.scrollIntoViewIfNeeded();
  await expect(chart.getByLabel('Selected data row')).toHaveValue('1');
  await expect(chart.getByTestId('chart').locator('svg')).toBeVisible();
  await button(page, 'Highlights').click();
  await expect(page.getByAltText('Original highlight crop', { exact: true })).toHaveAttribute(
    'src',
    'data:image/png;base64,' + before.crops[s.highlights[0].assetId],
  );
  expect(await metrics(page)).toEqual({ calls: 0, pages: [] });
  expect(background).toEqual([]);
  expect(sent).toHaveLength(1);
  heapMiB.restored = await heap();
  await cdp.detach();
  mark('rehydrateVisualsAndCrops');
  await page.screenshot({ path: 'artifacts/cf5-restored.png' });
  last = performance.now();
  await chooseMock(page);
  await ask(page, 'Continue');
  await ask(page, 'Continue');
  await ask(page, 'Continue');
  await expect(progress(page)).toContainText('7/7 prepared');
  const restored = await state(page);
  expect(restored.reading!.active.pages.slice(0, 6).map((p) => p.text)).toEqual(
    s.reading!.active.pages.map((p) => p.text),
  );
  expect((await metrics(page)).pages).toEqual([1, 2, 8, 3, 3, 4, 5, 6, 7]);
  expect(restored.reading!.active.progress).toBe('reading');
  expect(restored.chat.slice(0, s.chat.length)).toEqual(s.chat);
  mark('prepareRemainingPage');
  await ask(page, 'Finish section');
  await turn(page, () => button(page, 'Read forward').click());
  await expect(page.getByLabel('Page number')).toHaveValue('8');
  await expect(progress(page)).toContainText('1/1 prepared');
  const next = await state(page);
  expect(next.reading!.lastFinished).toEqual(boundary);
  expect(next.reading!.active.boundary.title).toBe('Solutions');
  expect(next.reading!.active.pages.map((p) => p.page)).toEqual([8]);
  await ask(page, 'Skip section');
  const end = await snapshot(page);
  expect(end.state!.reading!.lastLeft).toEqual(next.reading!.active.boundary);
  expect(end.state!.reading!.lastFinished).toEqual(boundary);
  for (const field of ['practice', 'notes', 'preferences', 'reviews', 'highlights'] as const)
    expect(end.state![field]).toEqual(s[field]);
  expect(end.crops).toEqual(before.crops);
  expect(end.state!.chat.slice(0, s.chat.length)).toEqual(s.chat);
  expect(background).toEqual([]);
  mark('advanceAndSkip');
  await verifyLegacy(page);
  expect(errors).toEqual([]);
  mark('legacyAndInvalidImport');
  console.log(
    'CF5 fixture metrics',
    JSON.stringify({
      ms: times,
      heapMiB,
      totalMs: Math.round(performance.now() - start),
      bundleBytes: bundle.length,
      sourceBytes: bytes.length,
      messages: s.chat.length,
      mockCalls: workload.calls,
      preparationAndTurnPages: workload.pages,
      searches: sent.length,
    }),
  );
});
