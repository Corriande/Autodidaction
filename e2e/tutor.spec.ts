import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';
import { readFileSync } from 'node:fs';

const fixtureResponses = JSON.parse(
  readFileSync('phase2_harness/harness/fixtures/basic-book/mock-tutor-responses.json', 'utf8'),
);

const fixture = path.resolve('phase2_harness/harness/fixtures/basic-book/fixture.pdf');
const sourceMap = path.resolve(
  'phase2_harness/harness/fixtures/basic-book/expected-source-map.json',
);
async function inspectRequest(page: Page) {
  return page.evaluate(async () => {
    const moduleUrl = '/src/tutor/runtime.ts';
    const { tutorRuntime } = (await import(moduleUrl)) as typeof import('../src/tutor/runtime');
    const request = tutorRuntime.lastRequest;
    return request
      ? {
          ...request,
          pageContext: { ...request.pageContext, image: request.pageContext.image?.slice(0, 40) },
          imageLength: request.pageContext.image?.length ?? 0,
        }
      : undefined;
  });
}
async function persistedState(page: Page) {
  return page.evaluate(async () => {
    const moduleUrl = '/src/persistence/WorkingRepository.ts';
    const { WorkingRepository } = (await import(
      moduleUrl
    )) as typeof import('../src/persistence/WorkingRepository');
    return (await new WorkingRepository().load())?.state;
  });
}
async function openCanonicalPage(page: Page) {
  await page.goto('/#reader');
  await page.getByTestId('pdf-input').setInputFiles(fixture);
  await page.getByTestId('source-map-input').setInputFiles(sourceMap);
  await page.getByLabel('Page number').fill('6');
  await expect(page.getByTestId('pdf-page')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('.textLayer')).toContainText('linearly independent');
}

test('M5 tutor sends the current source context, image only on request, and safely retries provider failure', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openCanonicalPage(page);
  const initial = await persistedState(page);
  await page.locator('.textLayer').evaluate((container) => {
    const passage = [...container.querySelectorAll('span')].find((element) =>
      element.textContent?.includes('linearly independent'),
    );
    if (!passage) throw new Error('The canonical source passage is missing from the text layer.');
    const range = document.createRange();
    range.selectNodeContents(passage);
    const selection = getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    container.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
  });
  const prompt = page.getByLabel('Ask about the textbook');
  await prompt.fill('Help me understand this page.');
  await page.getByRole('button', { name: 'Send question', exact: true }).click();
  await expect(page.locator('.tutor-response > .study-prose').first()).toHaveText(
    fixtureResponses.scenarios.pageExplanation.response.message,
  );
  const first = await inspectRequest(page);
  expect(first?.userMessage).toBe('Help me understand this page.');
  expect(first?.pageContext.pageNumber).toBe(6);
  expect(first?.pageContext.text).toContain('linearly independent');
  expect(first?.pageContext.selectedText).toContain('linearly independent');
  expect(first?.pageContext.image).toBeUndefined();
  expect(first?.sourceContext.section?.title).toBe('Linear Independence');
  expect(first?.sourceContext.title).toBe('A Tiny Guide to Vectors and Linear Independence');
  expect(first?.sourceContext.neighborhood.length).toBeLessThan(7);
  expect(
    first?.sourceContext.indexEntries.some((entry) => entry.term === 'linear independence'),
  ).toBe(true);
  expect(first?.learnerContext).toEqual({ preferences: [], notes: [], reviews: [] });
  expect(first?.recentChat).toEqual([]);
  expect(first).not.toHaveProperty('pdf');
  expect(first).not.toHaveProperty('sourceMap');
  expect(first).not.toHaveProperty('assets');

  await page.getByLabel('Include page image').check();
  await prompt.fill('Explain the equation in this diagram.');
  await page.getByRole('button', { name: 'Send question', exact: true }).click();
  await expect
    .poll(async () => (await inspectRequest(page))?.userMessage)
    .toBe('Explain the equation in this diagram.');
  const visual = await inspectRequest(page);
  expect(visual?.pageContext.image).toMatch(/^data:image\/png/);
  expect(visual?.imageLength).toBeGreaterThan(1000);
  expect(visual?.pageContext.pageNumber).toBe(6);
  await expect(prompt).toHaveValue('');
  await page.locator('.desktop-tutor .section-label').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'artifacts/m5-tutor-desktop.png', fullPage: true });
  const beforeFailure = await persistedState(page);

  await page.evaluate(async () => {
    const moduleUrl = '/src/tutor/runtime.ts';
    const { tutorRuntime } = (await import(moduleUrl)) as typeof import('../src/tutor/runtime');
    tutorRuntime.mock.failNextRequest();
  });
  await page.getByLabel('Include page image').uncheck();
  await prompt.fill('Why does that condition matter?');
  await page.getByRole('button', { name: 'Send question', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Intentional mock provider failure');
  // M6 deliberately persists the user's question before inference, even on failure.
  await expect(prompt).toHaveValue('');
  const failed = await persistedState(page);
  expect(failed!.chat).toHaveLength(5);
  expect(failed!.chat.slice(0, 4)).toEqual(beforeFailure!.chat);
  expect(failed!.chat.at(-1)).toMatchObject({
    role: 'user',
    content: 'Why does that condition matter?',
  });
  await prompt.fill('Keep my next question while retrying');
  await page.getByRole('button', { name: 'Retry answer', exact: true }).click();
  await expect(page.locator('.tutor-response > .study-prose').last()).toHaveText(
    fixtureResponses.scenarios.followUpQuestion.response.message,
  );
  await expect(prompt).toHaveValue('Keep my next question while retrying');
  const retried = await persistedState(page);
  expect(retried!.chat).toHaveLength(6);
  expect(retried!.chat.slice(0, 5)).toEqual(failed!.chat);
  for (const key of [
    'reader',
    'sourceMap',
    'preferences',
    'notes',
    'reviews',
    'highlights',
    'history',
  ] as const) {
    expect(failed![key]).toEqual(initial![key]);
    expect(retried![key]).toEqual(initial![key]);
  }
  expect({ ...retried!.book, updatedAt: initial!.book.updatedAt }).toEqual(initial!.book);
  expect(errors).toEqual([]);
});

test('M5 mobile tutor is a usable secondary dialog and returns to the textbook', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openCanonicalPage(page);
  await page.getByRole('button', { name: 'Open tutor', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Ask about the textbook').fill('Help me understand this page.');
  await dialog.getByRole('button', { name: 'Send question', exact: true }).click();
  await expect(dialog.locator('.tutor-response > .study-prose').first()).toHaveText(
    fixtureResponses.scenarios.pageExplanation.response.message,
  );
  await expect(dialog.getByRole('button', { name: 'Close tutor', exact: true })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'artifacts/m5-tutor-mobile.png' });
  await dialog.getByRole('button', { name: 'Close tutor', exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByLabel('Page number')).toHaveValue('6');
});
