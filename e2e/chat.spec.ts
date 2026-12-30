import { reconnect } from './reconnect';
import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { unzipSync, zipSync, strFromU8, strToU8 } from 'fflate';

const fixture = path.resolve('phase2_harness/harness/fixtures/basic-book/fixture.pdf');
const sourceMap = path.resolve(
  'phase2_harness/harness/fixtures/basic-book/expected-source-map.json',
);
async function snapshot(page: Page) {
  return page.evaluate(async () => {
    const moduleUrl = '/src/persistence/WorkingRepository.ts';
    const { WorkingRepository } = (await import(
      moduleUrl
    )) as typeof import('../src/persistence/WorkingRepository');
    const repository = new WorkingRepository();
    return { state: (await repository.load())?.state, counts: await repository.counts() };
  });
}
async function requestChat(page: Page) {
  return page.evaluate(async () => {
    const moduleUrl = '/src/tutor/runtime.ts';
    const { tutorRuntime } = (await import(moduleUrl)) as typeof import('../src/tutor/runtime');
    return tutorRuntime.lastRequest?.recentChat;
  });
}
async function openBook(page: Page) {
  await page.goto('/#reader');
  await page.getByTestId('pdf-input').setInputFiles(fixture);
  await page.getByTestId('source-map-input').setInputFiles(sourceMap);
  await page.getByLabel('Page number').fill('6');
}
async function send(page: Page, message: string, expectedCount: number) {
  await page.getByLabel('Ask about the textbook').fill(message);
  await page.getByRole('button', { name: 'Send question', exact: true }).click();
  await expect(page.locator('.chat-message')).toHaveCount(expectedCount);
  await expect(page.getByLabel('Ask about the textbook')).toHaveValue('');
}

test('M6 full archive survives refresh and bundle restoration while requests stay bounded and retries remain unique', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openBook(page);
  const safeLiteral = '<img src=x onerror="window.__chatExecuted=true"> textbook question';
  const questions = [
    'Help me understand this page.',
    'Why does that condition matter?',
    'Describe what the supplied definition rules out.',
    'What does redundancy mean here?',
    'How does the condition connect to direction?',
    safeLiteral,
  ];
  for (const [index, message] of questions.entries()) await send(page, message, (index + 1) * 2);
  const completed = (await snapshot(page)).state!;
  expect(completed.chat).toHaveLength(12);
  expect(
    completed.chat.filter((message) => message.role === 'user').map((message) => message.content),
  ).toEqual(questions);
  expect(completed.chat.map((message) => message.role)).toEqual(
    Array.from({ length: 6 }, () => ['user', 'assistant']).flat(),
  );
  expect(new Set(completed.chat.map((message) => message.id)).size).toBe(12);
  for (const message of completed.chat) {
    expect(message.id).toMatch(/^[a-f0-9-]{36}$/);
    expect(message.bookId).toBe(completed.book.id);
    expect(message.pageNumber).toBe(6);
    expect(message.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T.*Z$/);
  }
  const reduced = await requestChat(page);
  expect(reduced!.length).toBeLessThanOrEqual(8);
  expect(reduced!.length).toBeLessThan(completed.chat.length);
  expect(reduced!.some((message) => message.id === completed.chat[0].id)).toBe(false);
  expect(
    reduced!.every((message) =>
      completed.chat.some((saved) => saved.id === message.id && saved.content === message.content),
    ),
  ).toBe(true);
  await expect(page.locator('.user-message').filter({ hasText: safeLiteral })).toContainText(
    safeLiteral,
  );
  await expect(page.locator('.chat-message img')).toHaveCount(0);
  expect(await page.evaluate(() => Reflect.get(window, '__chatExecuted'))).toBeUndefined();
  expect(completed.preferences).toEqual([]);
  expect(completed.notes).toEqual([]);
  expect(completed.reviews).toEqual([]);
  expect(completed.highlights).toEqual([]);

  await page.evaluate(async () => {
    const moduleUrl = '/src/tutor/runtime.ts';
    const { tutorRuntime } = (await import(moduleUrl)) as typeof import('../src/tutor/runtime');
    tutorRuntime.mock.failNextRequest();
  });
  await page.getByLabel('Ask about the textbook').fill('I need another hint.');
  await page.getByRole('button', { name: 'Send question', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Intentional mock provider failure');
  const failed = (await snapshot(page)).state!.chat;
  expect(failed).toHaveLength(13);
  expect(failed.slice(0, 12)).toEqual(completed.chat);
  expect(failed[12]).toMatchObject({ role: 'user', content: 'I need another hint.' });
  await page.reload();
  await expect(page.locator('.chat-message')).toHaveCount(13);
  await expect(page.getByRole('button', { name: 'Retry answer', exact: true })).toBeVisible();
  expect((await snapshot(page)).state!.chat).toEqual(failed);
  await page.getByRole('button', { name: 'Retry answer', exact: true }).click();
  await expect(page.locator('.chat-message')).toHaveCount(14);
  const retried = (await snapshot(page)).state!;
  expect(retried.chat.slice(0, 13)).toEqual(failed);
  expect(retried.chat.at(-1)).toMatchObject({ role: 'assistant', replyToMessageId: failed[12].id });
  expect(retried.chat.filter((message) => message.content === 'I need another hint.')).toHaveLength(
    1,
  );
  await expect(page.getByRole('button', { name: 'Retry answer', exact: true })).toHaveCount(0);
  await page.locator('.chat-transcript').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'artifacts/m6-chat-desktop.png' });

  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save Learning State', exact: true }).click();
  const download = await pending;
  const bundlePath = testInfo.outputPath('conversation.autodidaction');
  await download.saveAs(bundlePath);
  const entries = unzipSync(await readFile(bundlePath));
  const lines = strFromU8(entries['learning/chat.jsonl']).trimEnd().split('\n');
  expect(lines.map((line) => JSON.parse(line))).toEqual(retried.chat);
  for (const badChat of [
    lines.join('\n') + '\nmalformed json\n',
    [...lines, lines[0]].join('\n') + '\n',
  ]) {
    const buffer = Buffer.from(zipSync({ ...entries, 'learning/chat.jsonl': strToU8(badChat) }));
    await page
      .getByTestId('bundle-input')
      .setInputFiles({ name: 'bad-chat.autodidaction', mimeType: 'application/zip', buffer });
    await expect(page.getByRole('alert')).toBeVisible();
    expect((await snapshot(page)).state).toEqual(retried);
    await page.getByRole('button', { name: 'Dismiss', exact: true }).click();
  }
  page.on('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Clear working state' }).click();
  // Observe completed async deletion before navigation can unload its transaction.
  await expect(
    page.getByRole('heading', { name: 'Your textbook. Your train of thought.' }),
  ).toBeVisible();
  await page.reload();
  const cleared = await snapshot(page);
  expect(cleared.state).toBeUndefined();
  expect(Object.values(cleared.counts).every((count) => count === 0)).toBe(true);
  await page.getByTestId('bundle-input').setInputFiles(bundlePath);
  await reconnect(page);
  await expect(page.locator('.chat-message')).toHaveCount(14);
  expect((await snapshot(page)).state).toEqual(retried);
  await send(page, 'Resume this definition.', 16);
  const continued = (await snapshot(page)).state!;
  expect(continued.chat.slice(0, 14)).toEqual(retried.chat);
  expect((await requestChat(page))!.length).toBeLessThanOrEqual(8);
  await page.reload();
  await expect(page.locator('.chat-message')).toHaveCount(16);
  expect((await snapshot(page)).state!.chat).toEqual(continued.chat);
  expect(errors).toEqual([]);
});

test('M6 mobile conversation persists and continues through a refresh', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openBook(page);
  await page.getByRole('button', { name: 'Open tutor', exact: true }).click();
  await send(page, 'Help me understand this page.', 2);
  const first = (await snapshot(page)).state!.chat;
  await page.getByRole('button', { name: 'Close tutor', exact: true }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Open tutor', exact: true }).click();
  await expect(page.getByRole('dialog').locator('.chat-message')).toHaveCount(2);
  expect((await snapshot(page)).state!.chat).toEqual(first);
  await send(page, 'Why does that condition matter?', 4);
  expect((await snapshot(page)).state!.chat.slice(0, 2)).toEqual(first);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'artifacts/m6-chat-mobile.png' });
});
