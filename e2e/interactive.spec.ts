import { reconnect } from './reconnect';
import { test, expect, type Locator, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import type { ChatMessage } from '../src/domain';
import type { Component } from '../src/interactive/contracts';

const fixture = 'phase2_harness/harness/fixtures/basic-book/';
const button = (node: Page | Locator, name: string) =>
  node.getByRole('button', { name, exact: true });
const component = (page: Page, kind: string) =>
  page.locator('.learning-component[data-kind="' + kind + '"]').last();
const composer = (page: Page) => page.getByLabel('Ask about the textbook');
const messages = (page: Page) => page.locator('.chat-message');
const events = (chat: ChatMessage[]) => chat.flatMap((m) => (m.interaction ? [m.interaction] : []));
const parts = (chat: ChatMessage[]) =>
  chat.flatMap((m) => m.parts ?? []).filter((p): p is Component => p.kind === 'component');

async function snapshot(page: Page) {
  return page.evaluate(async () => {
    const url = '/src/persistence/WorkingRepository.ts';
    const { WorkingRepository } = (await import(
      url
    )) as typeof import('../src/persistence/WorkingRepository');
    const repo = new WorkingRepository();
    return { state: (await repo.load())?.state, counts: await repo.counts() };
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

// Count real provider dispatches, including failed feedback. Never synthesize a reply here.
async function observeMock(page: Page) {
  await page.evaluate(async () => {
    const url = '/src/tutor/runtime.ts';
    const { tutorRuntime } = (await import(url)) as typeof import('../src/tutor/runtime');
    const respond = tutorRuntime.mock.respond.bind(tutorRuntime.mock);
    let calls = 0;
    Reflect.set(window, 'mockDispatches', calls);
    tutorRuntime.mock.respond = (...args) => {
      Reflect.set(window, 'mockDispatches', ++calls);
      return respond(...args);
    };
  });
}
const calls = (page: Page) => page.evaluate(() => Reflect.get(window, 'mockDispatches') as number);

async function openBook(page: Page) {
  await page.goto('/#reader');
  await observeMock(page);
  await page.getByTestId('pdf-input').setInputFiles(fixture + 'fixture.pdf');
  await page.getByTestId('source-map-input').setInputFiles(fixture + 'expected-source-map.json');
  await page.getByLabel('Page number').fill('9');
  await expect(page.locator('.textLayer')).toContainText('Exercise 1');
}
async function turn(page: Page, action: () => Promise<void>) {
  const count = await messages(page).count();
  await action();
  await expect(messages(page)).toHaveCount(count + 2);
  await expect(button(page, 'Send question')).toBeVisible();
}
async function ask(page: Page, text: string) {
  await composer(page).fill(text);
  await turn(page, () => button(page, 'Send question').click());
}
async function save(page: Page, file: string) {
  const pending = page.waitForEvent('download');
  await button(page, 'Save Learning State').click();
  await (await pending).saveAs(file);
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

async function graph(page: Page, kind: 'geometry' | 'plot') {
  await ask(page, kind === 'geometry' ? 'Show vector addition' : 'Plot a parabola');
  const card = component(page, kind);
  await card.scrollIntoViewIfNeeded();
  await expect(card.getByTestId('plane').locator('svg').first()).toBeVisible();
  // For every legend series require a visible, nonempty JSXGraph curve or arrow in the board.
  const drawn = () =>
    card.evaluate((node) => {
      const strokes = Array.from(
        node.querySelectorAll('.plane-legend line'),
        (line) => getComputedStyle(line).stroke,
      );
      const marks = Array.from(
        node.querySelectorAll<SVGGeometryElement>('[data-testid=plane] svg :is(path,line)'),
      );
      return strokes
        .map(
          (stroke) =>
            marks.find((mark) => {
              const style = getComputedStyle(mark);
              return (
                style.stroke === stroke &&
                style.visibility === 'visible' &&
                mark.getTotalLength() > 3 &&
                mark.getClientRects().length
              );
            })?.outerHTML,
        )
        .filter(Boolean);
    });
  await expect.poll(async () => (await drawn()).length).toBe(kind === 'geometry' ? 3 : 1);
  const initialMarks = await drawn();
  const id = await card.getAttribute('data-component-id');
  const slider = card.getByRole('slider', {
    name: kind === 'geometry' ? 'scale' : 'a',
    exact: true,
  });
  const before = await state(page),
    initialCalls = await calls(page);
  await expect(slider).toHaveValue('1');
  await slider.press('ArrowRight');
  await expect(slider).toHaveValue('1.25');
  await expect.poll(drawn).not.toEqual(initialMarks);
  await button(card, 'Zoom in graph').click();
  await button(card, 'Zoom out graph').click();
  await button(card, 'Reset graph').click();
  await expect(slider).toHaveValue('1');
  await slider.press('ArrowRight');
  await expect(slider).toHaveValue('1.25');
  expect(await calls(page)).toBe(initialCalls);
  expect(await state(page)).toEqual(before);
  await turn(page, () => button(card, 'Discuss graph').click());
  expect(await calls(page)).toBe(initialCalls + 1);
  const values =
    kind === 'plot'
      ? { a: 1.25 }
      : {
          scale: 1.25,
          'u.x': 2.5,
          'u.y': 1.25,
          'v.x': 6.25,
          'v.y': 3.75,
          'sum.x': 6.25,
          'sum.y': 3.75,
        };
  const event = events((await state(page)).chat).at(-1);
  expect(event).toMatchObject({ kind, componentId: id, attempt: 1, values });
  expect((await request(page))?.interaction).toEqual({
    component: parts(before.chat).find((p) => p.id === id),
    event,
  });
}

async function exercise(page: Page) {
  await ask(page, 'Save exercise 1 on page 9');
  await ask(page, 'Quiz me on exercise 1');
  const quiz = component(page, 'quiz'),
    options = quiz.getByRole('radio');
  await expect(quiz).toContainText('Are [1, 0] and [0, 1] linearly independent?');
  await expect(quiz).not.toContainText(/correct answer|textbook solution|answer key/i);
  await expect(quiz.locator('input:checked')).toHaveCount(0);
  const submit = button(quiz, 'Submit answer');
  await expect(submit).toBeDisabled();
  const count = await calls(page),
    before = await state(page);
  const item = parts(before.chat).at(-1)!;
  expect(item).toMatchObject({
    practiceId: before.practice![0].id,
    page: 9,
    bookId: before.book.id,
    sectionId: before.reading!.active.boundary.id,
  });
  expect(JSON.stringify(item.spec)).not.toMatch(/"(answer|correct|solution|isCorrect)":/i);
  await options.first().focus();
  await options.first().press('Space');
  await expect(options.first()).toBeChecked();
  expect(await state(page)).toEqual(before);
  expect(await calls(page)).toBe(count);
  await page.evaluate(async () => {
    const url = '/src/tutor/runtime.ts';
    const { tutorRuntime } = (await import(url)) as typeof import('../src/tutor/runtime');
    tutorRuntime.mock.failNextRequest();
  });
  // Simulate two click handlers in one turn, without waiting for a disabled render.
  await submit.evaluate((element: HTMLButtonElement) => {
    element.click();
    element.click();
  });
  await expect(page.getByRole('alert')).toContainText('Intentional mock provider failure');
  const failed = await state(page),
    event = events(failed.chat).at(-1)!;
  expect(event).toMatchObject({ kind: 'quiz', componentId: item.id, answer: 'a', attempt: 1 });
  expect(failed.chat).toHaveLength(before.chat.length + 1);
  expect(failed.practice![0].attempts).toMatchObject([
    { messageId: failed.chat.at(-1)!.id, answer: failed.chat.at(-1)!.content },
  ]);
  expect(failed.notes).toEqual([]);
  expect(await calls(page)).toBe(count + 1);
  await button(page, 'Retry answer').press('Enter');
  const note = page.getByRole('region', { name: 'note proposal' }).last();
  await expect(note).toHaveAttribute('data-status', 'suggested');
  expect((await request(page))?.interaction).toEqual({ component: item, event });
  const retry = await state(page);
  expect(retry.practice).toEqual(failed.practice);
  expect(events(retry.chat)).toEqual(events(failed.chat));
  expect(retry.notes).toEqual([]);
  expect(await calls(page)).toBe(count + 2);
  await button(note, 'Accept').click();
  await expect(note).toHaveAttribute('data-status', 'saved');
  await button(quiz, 'Try again').click();
  await options.nth(1).check();
  await turn(page, () => submit.press('Enter'));
  const pref = page.getByRole('region', { name: 'preference proposal' }).last();
  await button(pref, 'Dismiss').click();
  await expect(pref).toHaveAttribute('data-status', 'dismissed');
  const after = await state(page);
  expect(after.practice![0].attempts).toHaveLength(2);
  expect(after.practice![0].completedAt).toBeUndefined();
  expect(events(after.chat).filter((e) => e.componentId === item.id)).toMatchObject([
    event,
    { attempt: 2, answer: 'b' },
  ]);
  expect(after.notes).toHaveLength(1);
  expect(after.preferences).toEqual([]);
  expect(after.reading).toEqual(before.reading);
  expect(await calls(page)).toBe(count + 3);
}

async function rejectTampering(page: Page, path: string) {
  const entries = unzipSync(await readFile(path));
  const before = await state(page);
  for (const change of [
    { version: 99 },
    { bookId: crypto.randomUUID() },
    { spec: { kind: 'remote', data: { url: 'https://example.invalid/unsafe' } } },
    { page: 500 },
    { tamperEvent: true },
  ]) {
    const chat = structuredClone(before.chat);
    if ('tamperEvent' in change) events(chat)[0].componentId = crypto.randomUUID();
    else Object.assign(parts(chat)[0], change);
    const text = chat.map((m) => JSON.stringify(m)).join('\n') + '\n';
    const bytes = zipSync({ ...entries, 'learning/chat.jsonl': strToU8(text) });
    await page.getByTestId('bundle-input').setInputFiles({
      name: 'bad-component.autodidaction',
      mimeType: 'application/zip',
      buffer: Buffer.from(bytes),
    });
    await expect(page.locator('.error-banner')).toBeVisible();
    expect(await state(page)).toEqual(before);
    await button(page.locator('.error-banner'), 'Dismiss').click();
  }
}

test('CF4 interactive practice, explicit visual feedback and consent restore without replay', async ({
  page,
}, info) => {
  const remote: string[] = [];
  page.on('request', (r) => {
    if (/^https?:/.test(r.url()) && new URL(r.url()).hostname !== '127.0.0.1') remote.push(r.url());
  });
  await openBook(page);
  await ask(page, 'Explain the exercise.');
  const legacy = info.outputPath('legacy.autodidaction');
  await save(page, legacy);
  const legacyState = await state(page);
  expect(parts(legacyState.chat)).toEqual([]);
  await ask(page, 'Read pages 9-10');
  await expect(page.getByTestId('reading-status')).toContainText('2/2 prepared');
  const reading = (await state(page)).reading;
  await ask(page, 'Show math examples');
  const math = page.locator('.tutor-response').last();
  await expect(math.locator('.katex-display .katex-mathml').first()).toBeAttached();
  await expect(math.locator('.katex-display').first()).toBeVisible();
  await expect(math).toContainText('$5');
  await expect(math.locator('code').first()).toBeVisible();
  await graph(page, 'geometry');
  await exercise(page);
  await graph(page, 'plot');
  await ask(page, 'Show a bar chart');
  const bar = component(page, 'chart');
  await bar.scrollIntoViewIfNeeded();
  const count = await calls(page);
  await bar.getByLabel('Selected data row').selectOption('1');
  expect(await calls(page)).toBe(count);
  await turn(page, () => button(bar, 'Discuss chart').click());
  expect(await calls(page)).toBe(count + 1);
  expect((await request(page))?.interaction?.event).toMatchObject({
    kind: 'chart',
    values: { row: 1 },
  });
  await ask(page, 'Explain my latest choice.');
  const prior = await state(page);
  expect(prior.reading).toEqual(reading);
  expect((await request(page))?.learnerContext.notes).toEqual(prior.notes);
  expect((await request(page))?.learnerContext.preferences).toEqual([]);
  expect((await request(page))?.recentChat.some((m) => m.parts?.length)).toBe(false);
  expect(events(prior.chat)).toHaveLength(5);
  expect(parts(prior.chat).map((c) => c.spec.kind)).toEqual(['geometry', 'quiz', 'plot', 'chart']);
  const path = info.outputPath('interactive.autodidaction');
  await save(page, path);
  const archive = unzipSync(await readFile(path));
  expect(
    strFromU8(archive['learning/chat.jsonl'])
      .trim()
      .split('\n')
      .map((s) => JSON.parse(s)),
  ).toEqual(prior.chat);
  await clear(page);
  await observeMock(page);
  const requests: string[] = [];
  await page.route('**/api/provider/**', async (route) => {
    if (route.request().method() === 'POST') requests.push(route.request().url());
    await route.abort();
  });
  await page.getByTestId('bundle-input').setInputFiles(path);
  await reconnect(page);
  const savedReading = structuredClone(reading)!;
  savedReading.active.pages = [];
  prior.reading = savedReading;
  await expect(messages(page)).toHaveCount(prior.chat.length);
  expect(await state(page)).toEqual(prior);
  await expect(page.locator('.proposal-card[data-status=saved]')).toHaveCount(1);
  await expect(page.locator('.proposal-card[data-status=dismissed]')).toHaveCount(1);
  await expect(page.locator('.katex-display').first()).toBeVisible();
  for (const part of parts(prior.chat)) {
    const card = page.locator('.learning-component[data-component-id="' + part.id + '"]');
    await card.scrollIntoViewIfNeeded();
    const kind = part.spec.kind;
    if (kind === 'plot' || kind === 'geometry') {
      await expect(card.getByTestId('plane').locator('svg').first()).toBeVisible();
      await expect(
        card.getByRole('slider', { name: kind === 'plot' ? 'a' : 'scale', exact: true }),
      ).toHaveValue('1.25');
    } else if (kind === 'chart') {
      await expect(card.getByTestId('chart').locator('svg').first()).toBeVisible();
      await expect(card.getByLabel('Selected data row')).toHaveValue('1');
    } else {
      await expect(button(card, 'Try again')).toBeVisible();
      await expect(card.getByRole('radio').nth(1)).toBeChecked();
      await expect(card.getByRole('status')).toContainText('attempt 2');
    }
  }
  expect(await state(page)).toEqual(prior);
  await rejectTampering(page, path);
  await page.getByLabel('Page number').fill('7');
  await expect(page.locator('.textLayer')).toContainText('A Dependent Pair');
  await button(component(page, 'quiz'), 'Open source page 9').click();
  await expect(page.getByLabel('Page number')).toHaveValue('9');
  expect((await state(page)).reading).toEqual(savedReading);
  expect(await calls(page)).toBe(0);
  expect(requests).toEqual([]);
  expect(remote).toEqual([]);
  await clear(page);
  await page.getByTestId('bundle-input').setInputFiles(legacy);
  await reconnect(page);
  await expect(messages(page)).toHaveCount(2);
  expect(await state(page)).toEqual(legacyState);
});

test('CF4 chart marks, legend, local selections and accessible rows survive resizing and repeated mounts', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openBook(page);
  for (let i = 0; i < 8; i++)
    await ask(page, 'Compare example ' + (i + 1) + ' with the current exercise.');
  const large = 'x'.repeat(19000);
  await ask(page, large);
  await expect(page.locator('.user-message').last()).toContainText(large);
  for (const [kind, title, rows, last] of [
    ['bar', 'Counts by category', 4, ['C', '5']],
    ['line', 'Change over time', 7, ['B', '3', '6']],
    ['scatter', 'Paired observations', 5, ['4', '7.8']],
  ] as const) {
    await ask(page, 'Show a ' + kind + ' chart');
    const card = component(page, 'chart');
    await card.scrollIntoViewIfNeeded();
    const chart = card.getByTestId('chart');
    await expect(chart.locator('svg')).toBeVisible();
    await expect(chart.locator('figcaption')).toContainText(title);
    await expect(chart.locator('figcaption')).toContainText(/Illustrative generated data/);
    const dispatches = await calls(page);
    if (kind === 'bar') {
      await chart.locator('.role-mark path').first().hover();
      await expect(chart.getByRole('tooltip')).toContainText('Category A');
      await expect(chart.getByRole('tooltip')).toContainText('Count 3');
    }
    if (kind === 'line') {
      const legend = chart.locator('.role-legend').first();
      await expect(legend).toContainText('A');
      await expect(legend).toContainText('B');
      await expect(chart.locator('svg')).toContainText('Time (s)');
      await expect(chart.locator('svg')).toContainText('Distance (m)');
    }
    await chart.getByText('Show chart data', { exact: true }).click();
    await expect(chart.getByRole('row')).toHaveCount(rows);
    await expect(chart.getByRole('row').last().getByRole('cell')).toHaveText([...last]);
    const select = chart.getByLabel('Selected data row');
    await select.focus();
    await expect(select).toBeFocused();
    await select.selectOption('1');
    await expect(select).toHaveValue('1');
    await expect(chart.locator('tr[data-selected=true]')).toHaveCount(1);
    await expect(chart.locator('tbody tr').nth(1)).toHaveAttribute('data-selected', 'true');
    await select.press('Tab');
    await expect(button(chart, 'Discuss chart')).toBeFocused();
    expect(await calls(page)).toBe(dispatches);
  }
  const draft = 'Which relationship looks strongest?';
  await composer(page).fill(draft);
  const before = await state(page),
    count = await calls(page);
  const chart = component(page, 'chart');
  await chart.scrollIntoViewIfNeeded();
  for (const width of [1440, 1024, 780]) {
    await page.setViewportSize({ width, height: 940 });
    await expect(composer(page)).toHaveValue(draft);
    await expect(chart).toBeInViewport();
    await expect(chart.getByTestId('chart').locator('svg')).toHaveCount(1);
    await expect(page.getByTestId('pdf-page')).toBeVisible();
    await expect
      .poll(() =>
        page.locator('.chat-transcript').evaluate((node) => node.scrollWidth - node.clientWidth),
      )
      .toBeLessThanOrEqual(1);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  for (let n = 0; n < 3; n++) {
    await button(page, 'Open tutor').click();
    await expect(composer(page)).toHaveValue(draft);
    await chart.scrollIntoViewIfNeeded();
    await expect(chart.getByTestId('chart').locator('svg')).toBeVisible();
    await expect(chart.getByTestId('chart').locator('svg')).toHaveCount(1);
    await expect(page.getByRole('dialog')).toBeVisible();
    await button(page, 'Close tutor').click();
    await expect(page.getByTestId('pdf-page')).toBeVisible();
  }
  expect(await state(page)).toEqual(before);
  expect(await calls(page)).toBe(count);
  expect(errors).toEqual([]);
});

test('CF4 a failed local chart load degrades to text and a tool-limited connection can discuss saved visuals', async ({
  page,
}) => {
  const chunk = '**/src/interactive/ChartView.tsx*';
  let blocked = 0;
  await page.route(chunk, async (route) => {
    blocked++;
    await route.abort();
  });
  await openBook(page);
  await ask(page, 'Show a bar chart');
  const chart = component(page, 'chart');
  await chart.scrollIntoViewIfNeeded();
  await expect.poll(() => blocked).toBeGreaterThan(0);
  await expect(chart).toContainText('Cannot render this activity');
  await expect(chart).toContainText('Counts by category');
  expect(parts((await state(page)).chat)).toHaveLength(1);
  await ask(page, 'Quiz me');
  const quiz = component(page, 'quiz');
  await expect(quiz.getByRole('radio').first()).toBeVisible();
  await expect(page.locator('.tutor-response').last().locator('.katex').first()).toBeVisible();
  const saved = await state(page);
  await page.unroute(chunk);
  await page.reload();
  await chart.scrollIntoViewIfNeeded();
  await expect(chart.getByTestId('chart').locator('svg')).toBeVisible();
  expect(await state(page)).toEqual(saved);
  let requests = 0;
  await page.route('**/api/provider/respond', async (route) => {
    requests++;
    await route.fulfill({
      json: {
        message:
          'Try $x^2$ at x = 2. A) 2 or B) 4?\n\n```json\n{"kind":"chart","url":"https://example.invalid"}\n```',
        proposals: [],
      },
    });
  });
  await button(page, 'Models').click();
  await page.getByText('Choose tutor connection').click();
  await page.getByLabel('AI provider').selectOption('compatible');
  await page.getByLabel('Base URL', { exact: true }).fill('http://127.0.0.1:1234/v1');
  await page.getByLabel('Model', { exact: true }).fill('text-only');
  await expect(page.getByLabel('Model supports function calls and tool results')).not.toBeChecked();
  await button(page, 'Use Provider').click();
  await expect(page.locator('.desktop-tutor .pill')).toContainText('Custom');
  await ask(page, 'Quiz me');
  const fallback = page.locator('.tutor-response').last();
  await expect(fallback.locator('.katex').first()).toBeVisible();
  await expect(fallback.locator('code')).toContainText('https://example.invalid');
  await expect(fallback.locator('a, img, svg, .learning-component')).toHaveCount(0);
  expect(requests).toBe(1);
  expect(parts((await state(page)).chat)).toEqual(parts(saved.chat));
  await chart.scrollIntoViewIfNeeded();
  await expect(chart.getByTestId('chart').locator('svg')).toBeVisible();
  await expect(quiz.getByRole('radio').first()).toBeVisible();
  await button(page, 'Previous page').click();
  await expect(page.getByLabel('Page number')).toHaveValue('8');
});
