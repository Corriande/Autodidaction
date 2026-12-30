import { reconnect } from './reconnect';
import { test, expect, type Page, type Route } from '@playwright/test';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { readFile } from 'node:fs/promises';
import { PDFDocument, rgb } from 'pdf-lib';

const fixture = 'phase2_harness/harness/fixtures/basic-book/';
const answer = 'The sum is the vector [4, 7].';
const question = 'Add the vectors [1, 2] and [3, 5].';
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const status = (page: Page) => page.getByTestId('reading-status');
const proposal = (page: Page, type: string) =>
  page.getByRole('region', { name: type + ' proposal' }).last();

async function snapshot(page: Page) {
  return page.evaluate(async () => {
    const url = '/src/persistence/WorkingRepository.ts';
    const { WorkingRepository } = (await import(
      url
    )) as typeof import('../src/persistence/WorkingRepository');
    const repo = new WorkingRepository();
    const data = await repo.load();
    return {
      state: data?.state,
      counts: await repo.counts(),
      assets: Object.fromEntries(
        Object.entries(data?.assets ?? {}).map(([k, v]) => [k, Array.from(v)]),
      ),
    };
  });
}
async function state(page: Page) {
  return (await snapshot(page)).state!;
}
// A long preparation can return the chat composer before its page batch is complete.
async function coverage(page: Page, pages: number[]) {
  await expect
    .poll(async () => (await state(page)).reading?.active.pages.map((p) => p.page))
    .toEqual(pages);
}
async function request(page: Page) {
  return page.evaluate(async () => {
    const url = '/src/tutor/runtime.ts';
    const { tutorRuntime } = (await import(url)) as typeof import('../src/tutor/runtime');
    return tutorRuntime.lastRequest;
  });
}

async function ask(page: Page, text: string) {
  const messages = page.locator('.chat-message');
  const count = await messages.count();
  await page.getByLabel('Ask about the textbook').fill(text);
  await button(page, 'Send question').click();
  await expect(messages).toHaveCount(count + 2);
  await expect(button(page, 'Send question')).toBeVisible();
}

async function details(page: Page) {
  const summary = page.locator('summary').filter({ hasText: 'Section details' });
  if (!(await summary.evaluate((s) => s.closest('details')?.open))) await summary.click();
}

async function accept(page: Page, type: string) {
  const card = proposal(page, type);
  await expect(card).toHaveAttribute('data-status', 'suggested');
  await card.getByRole('button', { name: 'Accept', exact: true }).click();
  await expect(card).toHaveAttribute('data-status', 'saved');
}

async function book(page: Page, scanned = false) {
  const pdf = await PDFDocument.create();
  pdf.setTitle('Adding vectors');
  for (let n = 1; n <= 6; n++) {
    const sheet = pdf.addPage([612, 792]);
    if (scanned && n === 2) {
      // Image-only source exercises the real CF1 extraction route.
      const image = await pdf.embedPng(await readFile('src/extraction/probe.png'));
      sheet.drawImage(image, { x: 60, y: 520, width: 330, height: 140 });
      continue;
    }
    const lines = [
      'Section ' + n + '. Vector addition',
      'Definition: A sum combines two vectors one coordinate at a time.',
      'Example ' + n + ': The vector [1, 2] has two components.',
      ...(n === 1 ? ['Exercise 1: ' + question, 'Solution 1: ' + answer] : []),
    ];
    lines.forEach((line, i) =>
      sheet.drawText(line, { x: 40, y: 740 - 50 * i, size: 14, color: rgb(0, 0, 0) }),
    );
  }
  const raw = Buffer.from(await pdf.save());
  await page.goto('/#reader');
  await page.getByTestId('pdf-input').setInputFiles({
    name: 'vectors.pdf',
    mimeType: 'application/pdf',
    buffer: raw,
  });
  await expect(page.locator('.textLayer')).toContainText(question);
  return raw;
}

async function save(page: Page, path: string) {
  const event = page.waitForEvent('download');
  await button(page, 'Save Learning State').click();
  await (await event).saveAs(path);
}
async function clear(page: Page) {
  page.once('dialog', (d) => d.accept());
  await button(page, 'Clear working state').click();
  await expect(button(page, 'Open a textbook')).toBeVisible();
  await page.reload();
  const empty = await snapshot(page);
  expect(empty.state).toBeUndefined();
  expect(Object.values(empty.counts).every((n) => n === 0)).toBe(true);
}

test('CF3 a section guides the conversation while source visits, approvals, practice and progress stay independent', async ({
  page,
}) => {
  await page.goto('/#reader');
  await page.getByTestId('pdf-input').setInputFiles(fixture + 'fixture.pdf');
  await page.getByTestId('source-map-input').setInputFiles(fixture + 'expected-source-map.json');
  await button(page, 'Linear Independence 6').click();
  await expect(page.locator('.textLayer')).toContainText('linearly independent');
  await button(page, 'Read forward').click();
  await expect(status(page)).toContainText('Linear Independence');
  await expect(page.locator('.chat-message')).toHaveCount(2);
  await coverage(page, [6]);
  const start = await state(page);
  const active = start.reading!.active!;
  expect(active).toMatchObject({
    cursor: 6,
    progress: 'reading',
    boundary: { bookId: start.book.id, start: 6, provisional: false },
  });
  expect(active.pages.find((p) => p.page === 6)?.text).toContain('linearly independent');
  expect(start.highlights).toEqual([]);
  expect(start.notes).toEqual([]);
  expect(start.reviews).toEqual([]);
  expect(start.practice ?? []).toEqual([]);
  await ask(page, 'Help me understand this page.');
  await expect(page.locator('.tutor-response').last()).toContainText('only the trivial solution');
  expect((await request(page))?.sectionContext).toMatchObject({
    id: active.boundary.id,
    cursor: 6,
    prepared: 1,
  });
  await details(page);
  await button(page, 'Suggest highlight 1').click();
  const crop = proposal(page, 'highlight').getByAltText('Original PDF preview on page 6');
  await expect(crop).toBeVisible();
  const original = await crop.getAttribute('src');
  expect((await snapshot(page)).assets).toEqual({});
  await accept(page, 'highlight');
  const saved = await snapshot(page);
  expect(saved.state!.highlights).toHaveLength(1);
  const highlight = saved.state!.highlights[0];
  expect(highlight.pageNumber).toBe(6);
  expect(
    'data:image/png;base64,' + Buffer.from(saved.assets[highlight.assetId]).toString('base64'),
  ).toBe(original);
  await ask(page, 'Suggest a highlight');
  const declined = proposal(page, 'highlight');
  await declined.getByRole('button', { name: 'Dismiss' }).click();
  await expect(declined).toHaveAttribute('data-status', 'dismissed');
  expect((await snapshot(page)).assets).toEqual(saved.assets);
  await ask(page, 'Go to page 9');
  await expect(page.getByLabel('Page number')).toHaveValue('9');
  await ask(page, 'Save exercise 1 on page 9');
  await expect(page.locator('.tutor-response').last()).toContainText(
    'Are [1, 0] and [0, 1] linearly independent?',
  );
  await ask(page, 'My answer to exercise 1: Yes, only zero coefficients work.');
  const attempt = await state(page);
  expect(attempt.practice).toMatchObject([
    { page: 9, attempts: [{ answer: 'Yes, only zero coefficients work.' }] },
  ]);
  expect(attempt.practice![0].completedAt).toBeUndefined();
  expect(attempt.reading!.active).toMatchObject({
    cursor: 6,
    progress: 'reading',
    boundary: active.boundary,
  });
  expect(attempt.reviews).toEqual([]);
  expect(attempt.notes).toEqual([]);
  await ask(page, 'Continue');
  await expect(page.getByLabel('Page number')).toHaveValue('6');
  await ask(page, 'I finally understand linear independence.');
  await accept(page, 'note');
  await ask(page, 'Suggest a review');
  await accept(page, 'review');
  await ask(page, 'Pause reading');
  await expect(status(page)).toContainText(/paused/i);
  await ask(page, 'Can we revisit the definition?');
  const prior = await snapshot(page);
  expect(prior.state!.reviews).toMatchObject([{ reviewCount: 0, sourcePages: [6] }]);
  expect(prior.state!.notes).toMatchObject([{ sourcePages: [6] }]);
  expect(prior.state!.reading!.lastFinished).toBeUndefined();
  await ask(page, 'Continue');
  expect((await state(page)).reading!.active!.boundary).toEqual(active.boundary);
  await ask(page, 'Finish section');
  expect((await state(page)).reading!.lastFinished).toEqual(active.boundary);
  await ask(page, 'Continue');
  await coverage(page, [7]);
  const advanced = await snapshot(page);
  const next = advanced.state!.reading!.active!;
  expect(next.boundary.id).not.toBe(active.boundary.id);
  expect(next.progress).toBe('reading');
  expect(next.pages.some((p) => p.page === 6)).toBe(false);
  expect(advanced.state!.chat.slice(0, prior.state!.chat.length)).toEqual(prior.state!.chat);
  for (const field of ['notes', 'highlights', 'reviews', 'practice'] as const)
    expect(advanced.state![field]).toEqual(prior.state![field]);
  expect(advanced.assets).toEqual(prior.assets);
  await ask(page, 'Skip section');
  const skipped = (await state(page)).reading!;
  expect(skipped.lastLeft).toEqual(next.boundary);
  expect(skipped.lastFinished).toEqual(active.boundary);
});

test('CF3 an unfinished section and verified answer restore offline, resume only missing pages and reject bad references', async ({
  page,
}, info) => {
  const raw = await book(page);
  const legacy = info.outputPath('before-reading.autodidaction');
  await save(page, legacy);
  await ask(page, 'Read pages 1-6');
  await expect(status(page)).toBeVisible();
  await coverage(page, [1, 2, 3]);
  const first = (await state(page)).reading!.active!;
  expect(first).toMatchObject({ boundary: { start: 1, end: 6 }, cursor: 1, progress: 'reading' });
  expect(first.pages.map((p) => p.page)).toEqual([1, 2, 3]);
  expect(first.pages[0].map.exercises).toMatchObject([
    { question, status: 'verified', solution: { page: 1, text: answer } },
  ]);
  await expect(page.locator('.chat-transcript')).not.toContainText(answer);
  await ask(page, 'Suggest highlight 1');
  await accept(page, 'highlight');
  await ask(page, 'Save a note: Add corresponding coordinates.');
  await expect(button(page, 'View saved note')).toBeVisible();
  await ask(page, 'It helped to see a drawing.');
  await expect(proposal(page, 'preference')).toHaveAttribute('data-status', 'suggested');
  await ask(page, 'Go to page 6');
  const before = await snapshot(page);
  expect(before.state!.reader.pageNumber).toBe(6);
  expect(before.state!.reading!.active!.cursor).toBe(1);
  expect(before.state!.highlights).toHaveLength(1);
  expect(before.state!.notes).toHaveLength(1);
  expect(before.state!.preferences).toEqual([]);
  expect(before.state!.practice ?? []).toEqual([]);
  const path = info.outputPath('partial.autodidaction');
  await save(page, path);
  const entries = unzipSync(await readFile(path));
  const history = JSON.parse(strFromU8(entries['metadata/history.json']));
  const detached = structuredClone(before);
  detached.state!.reading!.active.pages = [];
  expect(history.reading).toEqual(detached.state!.reading);
  await clear(page);
  const paidCalls: string[] = [];
  await page.route('**/api/provider/**', async (route) => {
    if (route.request().method() === 'POST') paidCalls.push(route.request().url());
    await route.abort();
  });
  await page.getByTestId('bundle-input').setInputFiles(path);
  await reconnect(page, false, [{ name: 'vectors.pdf', mimeType: 'application/pdf', buffer: raw }]);
  await expect(page.getByLabel('Page number')).toHaveValue('6');
  await expect(status(page)).toBeVisible();
  await expect(proposal(page, 'preference')).toHaveAttribute('data-status', 'suggested');
  expect(await snapshot(page)).toEqual(detached);
  expect(await request(page)).toBeUndefined();
  expect(paidCalls).toEqual([]);
  history.reading.active.boundary.bookId = crypto.randomUUID();
  const corrupt = zipSync({
    ...entries,
    'metadata/history.json': strToU8(JSON.stringify(history)),
  });
  await page.getByTestId('bundle-input').setInputFiles({
    name: 'foreign-section.autodidaction',
    mimeType: 'application/zip',
    buffer: Buffer.from(corrupt),
  });
  await expect(page.getByRole('alert')).toBeVisible();
  expect(await snapshot(page)).toEqual(detached);
  await page.locator('.error-banner').getByRole('button', { name: 'Dismiss' }).click();
  await ask(page, 'Continue');
  await expect(page.getByLabel('Page number')).toHaveValue('1');
  await coverage(page, [1, 2, 3]);
  await ask(page, 'Continue');
  await coverage(page, [1, 2, 3, 4, 5, 6]);
  const after = await snapshot(page);
  const resumed = after.state!.reading!.active!;
  expect(resumed.pages.map((p) => p.page)).toEqual([1, 2, 3, 4, 5, 6]);
  expect(resumed.pages.slice(0, 3).map((p) => p.text)).toEqual(first.pages.map((p) => p.text));
  expect(resumed.progress).toBe('reading');
  expect(after.state!.preferences).toEqual([]);
  expect(after.state!.notes).toEqual(before.state!.notes);
  expect(after.state!.highlights).toEqual(before.state!.highlights);
  expect(after.assets).toEqual(before.assets);
  await details(page);
  await button(page, 'Practice exercise 1').click();
  await expect(page.locator('.tutor-response').last()).toContainText(question);
  await expect(page.locator('.chat-transcript')).not.toContainText(answer);
  expect((await state(page)).practice).toMatchObject([
    { question, solution: { page: 1, text: answer } },
  ]);
  await ask(page, 'Could you give me a hint?');
  const context = await request(page);
  expect(context?.sectionContext).toMatchObject({
    cursor: 1,
    prepared: 6,
    questions: [{ page: 1, question, solutionStatus: 'verified' }],
  });
  expect(JSON.stringify(context)).not.toContain(answer);
  await ask(page, 'Show solution for exercise 1');
  await expect(page.locator('.tutor-response').last()).toContainText(answer);
  await ask(page, 'Next reading page');
  await expect(page.getByLabel('Page number')).toHaveValue('2');
  expect((await state(page)).reading!.active.cursor).toBe(2);
  await ask(page, 'Finish section');
  await ask(page, 'Continue');
  await expect(page.locator('.tutor-response').last()).toContainText(
    /end of|last page|no (next|further)/i,
  );
  expect((await state(page)).reading!.lastFinished).toEqual(first.boundary);
  expect(paidCalls).toEqual([]);
  await clear(page);
  await page.getByTestId('bundle-input').setInputFiles(legacy);
  await reconnect(page, false, [{ name: 'vectors.pdf', mimeType: 'application/pdf', buffer: raw }]);
  await expect(page.getByLabel('Page number')).toHaveValue('1');
  expect((await state(page)).reading).toBeUndefined();
  await ask(page, 'Read forward');
  await expect(status(page)).toBeVisible();
  expect((await state(page)).reading!.active!.cursor).toBe(1);
});

test('CF3 limited text tutor keeps the first page, cancels slow OCR and resumes without accepting late evidence', async ({
  page,
}) => {
  await book(page, true);
  const images: string[] = [];
  let held: Route | undefined;
  await page.route('**/api/provider/respond', (route) =>
    route.fulfill({ json: { message: 'We can discuss the first definition.', proposals: [] } }),
  );
  await page.route('**/api/provider/extraction/extract', async (route) => {
    images.push(route.request().postDataJSON().image);
    if (images.length === 1) {
      held = route;
      return;
    }
    await route.fulfill({ json: { text: 'OAK 27' } });
  });
  await button(page, 'Models').click();
  await page.getByText('Choose tutor connection').click();
  await page.getByLabel('AI provider').selectOption('compatible');
  await page.getByLabel('Base URL', { exact: true }).fill('http://127.0.0.1:1234/v1');
  await page.getByLabel('Model', { exact: true }).fill('text-reader');
  await button(page, 'Use Provider').click();
  await expect(page.locator('.desktop-tutor .pill')).toContainText('Custom');
  await ask(page, 'Read pages 1-3');
  await coverage(page, [1]);
  const partial = (await state(page)).reading!.active!;
  expect(partial.progress).toBe('reading');
  expect(partial.pages.map((p) => p.page)).toEqual([1]);
  expect(partial.pages[0].text).toContain(question);
  expect(partial.pages[0].map.limitations.join(' ')).toContain('Automated mapping unavailable');
  await expect(status(page)).toContainText(/OCR|transcri|text-only/i);
  await ask(page, 'Can you explain the first definition?');
  await expect(page.locator('.tutor-response').last()).toContainText(
    'discuss the first definition',
  );
  await page.getByText('Document extraction', { exact: true }).click();
  await page.getByLabel('Extraction route').selectOption('ocr');
  await page.getByLabel('Extraction model').fill('ocr-fixture');
  await button(page, 'Apply extraction').click();
  await expect(page.locator('.extraction')).toContainText('Extraction settings applied.');
  await button(page, 'Read forward').click();
  await expect.poll(() => images.length).toBe(1);
  expect(images[0]).toMatch(/^data:image\/png;base64,/);
  await button(page, 'Pause reading').click();
  await expect(status(page)).toContainText(/paused|cancel/i);
  await expect(button(page, 'Send question')).toBeVisible();
  const stopped = (await state(page)).reading!.active!;
  expect(stopped.pages).toEqual(partial.pages);
  expect(stopped.progress).toBe('reading');
  await ask(page, 'Continue');
  await coverage(page, [1, 2, 3]);
  // The obsolete response reaches its handler only after the replacement has committed.
  await held!.fulfill({ json: { text: 'Stale fallback transcription' } });
  const continued = (await state(page)).reading!.active!;
  expect(images).toHaveLength(2);
  expect(images[1] === images[0]).toBe(true);
  expect(continued.pages.map((p) => p.page)).toEqual([1, 2, 3]);
  expect(continued.pages[0]).toEqual(partial.pages[0]);
  const image = continued.pages[1];
  expect(image.method).toBe('ocr');
  expect(image.text).toContain('OAK 27');
  expect(image.text).not.toContain('Stale fallback');
  expect(image.map.limitations.join(' ')).toContain('cannot interpret diagrams');
  expect(continued.progress).toBe('reading');
  expect((await state(page)).reading!.lastFinished).toBeUndefined();
});
