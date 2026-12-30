import { reconnect } from './reconnect';
import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { unzipSync, strFromU8 } from 'fflate';
import type { Region } from '../src/domain';

const fixture = path.resolve('phase2_harness/harness/fixtures/basic-book/fixture.pdf');
const sourceMap = path.resolve(
  'phase2_harness/harness/fixtures/basic-book/expected-source-map.json',
);
const region = JSON.parse(
  readFileSync('phase2_harness/harness/fixtures/basic-book/highlight-regions.json', 'utf8'),
).visualHighlight.region as Region;
const initialTime = '2026-01-15T12:00:00.000Z',
  dueTime = '2026-01-16T12:00:00.000Z',
  reassessedDate = '2026-01-23T12:00:00.000Z';
const noteBody =
  'Only zero coefficients can produce the zero vector from independent vectors. I should look for whether each arrow supplies a new direction.';
async function setTime(page: Page, value: string) {
  await page.evaluate(async (time) => {
    const moduleUrl = '/src/learning/clock.ts';
    const { setTestTime } = (await import(moduleUrl)) as typeof import('../src/learning/clock');
    setTestTime(time);
  }, value);
}
async function stored(page: Page) {
  return page.evaluate(async () => {
    const moduleUrl = '/src/persistence/WorkingRepository.ts';
    const { WorkingRepository } = (await import(
      moduleUrl
    )) as typeof import('../src/persistence/WorkingRepository');
    const repository = new WorkingRepository();
    const data = await repository.load();
    return {
      state: data?.state,
      assets: Object.fromEntries(
        Object.entries(data?.assets ?? {}).map(([id, value]) => [id, Array.from(value)]),
      ),
      counts: await repository.counts(),
    };
  });
}
async function request(page: Page) {
  return page.evaluate(async () => {
    const moduleUrl = '/src/tutor/runtime.ts';
    const { tutorRuntime } = (await import(moduleUrl)) as typeof import('../src/tutor/runtime');
    return tutorRuntime.lastRequest;
  });
}
async function openBook(page: Page) {
  await page.goto('/#reader');
  await setTime(page, initialTime);
  await page.getByTestId('pdf-input').setInputFiles(fixture);
  await page.getByTestId('source-map-input').setInputFiles(sourceMap);
  await page.getByLabel('Page number').fill('6');
  await expect(page.locator('.textLayer')).toContainText('linearly independent');
  await expect(page.getByTestId('pdf-page')).toHaveAttribute('data-ready', 'true');
}
async function createEvidence(page: Page) {
  await page.getByRole('button', { name: 'Draw highlight', exact: true }).click();
  const box = (await page.locator('.highlight-interaction').boundingBox())!;
  await page.mouse.move(box.x + region.x * box.width, box.y + region.y * box.height);
  await page.mouse.down();
  await page.mouse.move(
    box.x + (region.x + region.width) * box.width,
    box.y + (region.y + region.height) * box.height,
    { steps: 8 },
  );
  await page.mouse.up();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Save highlight', exact: true })
    .click();
  await expect.poll(async () => (await stored(page)).state!.highlights.length).toBe(1);
  await page.getByLabel('Highlight note').fill('The definition that needed another look.');
  await page.getByRole('button', { name: 'Save highlight note', exact: true }).click();
  await page.getByRole('button', { name: 'Ask tutor about highlight', exact: true }).click();
  await expect.poll(async () => (await stored(page)).state!.chat.length).toBe(2);
  await page.getByRole('button', { name: 'Notes', exact: true }).click();
  await page.getByRole('button', { name: 'Draft learning note', exact: true }).click();
  await expect(page.getByLabel('Learning note', { exact: true })).toBeVisible();
  await page.getByLabel('Learning note', { exact: true }).fill(noteBody);
  await page.getByRole('button', { name: 'Save learning note', exact: true }).click();
  await expect.poll(async () => (await stored(page)).state!.notes.length).toBe(1);
}

test('M10 restored review retrieves original evidence, accepts reassessment and computes deterministic history and dates', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openBook(page);
  await createEvidence(page);
  expect((await stored(page)).state!.reviews).toEqual([]);
  await page.getByRole('button', { name: 'Review', exact: true }).click();
  await page.getByRole('button', { name: 'Suggest review', exact: true }).click();
  await expect(page.getByLabel('Review topic', { exact: true })).toHaveValue('Linear independence');
  await expect(page.getByLabel('Review priority', { exact: true })).toHaveValue('0.82');
  expect((await stored(page)).state!.reviews).toEqual([]);
  await page.getByRole('button', { name: 'Save review', exact: true }).click();
  await expect(page.locator('.review-card')).toHaveCount(1);
  const beforeExport = await stored(page);
  const review = beforeExport.state!.reviews[0];
  const highlight = beforeExport.state!.highlights[0],
    note = beforeExport.state!.notes[0];
  const card = page.locator(`.review-card[data-review-id="${review.id}"]`);
  expect(review).toMatchObject({
    topic: 'Linear independence',
    priority: 0.82,
    sourcePages: [6],
    createdAt: initialTime,
    updatedAt: initialTime,
    nextReviewAt: dueTime,
    reviewCount: 0,
  });
  expect(review.lastReviewedAt).toBeUndefined();
  expect(review.history ?? []).toEqual([]);
  expect(review.relatedHighlightIds).toEqual([highlight.id]);
  expect(review.relatedNoteIds).toEqual([note.id]);
  expect(review.relatedChatMessageIds!.length).toBeGreaterThanOrEqual(4);
  await expect(card.getByTestId('next-review')).toHaveAttribute('datetime', dueTime);
  await expect(page.getByTestId('due-count')).toHaveText('0 due');
  await page.reload();
  await page.getByRole('button', { name: 'Review', exact: true }).click();
  await expect(card.getByTestId('next-review')).toHaveAttribute('datetime', dueTime);
  expect((await stored(page)).state!.reviews).toEqual([review]);

  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save Learning State', exact: true }).click();
  const download = await pending;
  const bundlePath = testInfo.outputPath('review.autodidaction');
  await download.saveAs(bundlePath);
  const entries = unzipSync(await readFile(bundlePath));
  expect(JSON.parse(strFromU8(entries['learning/reviews.json']))).toEqual([review]);
  page.on('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Clear working state' }).click();
  // Observe completed async deletion before navigation can unload its transaction.
  await expect(
    page.getByRole('heading', { name: 'Your textbook. Your train of thought.' }),
  ).toBeVisible();
  await page.reload();
  const empty = await stored(page);
  expect(empty.state).toBeUndefined();
  expect(Object.values(empty.counts).every((count) => count === 0)).toBe(true);
  await page.getByTestId('bundle-input').setInputFiles(bundlePath);
  await reconnect(page);
  await page.getByRole('button', { name: 'Review', exact: true }).click();
  await expect(card.getByTestId('next-review')).toHaveAttribute('datetime', dueTime);
  expect((await stored(page)).state).toEqual(beforeExport.state);
  expect((await stored(page)).assets).toEqual(beforeExport.assets);
  await setTime(page, dueTime);
  await expect(page.getByTestId('due-count')).toHaveText('1 due');
  await card.getByRole('button', { name: 'Start review', exact: true }).click();
  await expect(page.locator('.practice-prompt')).toContainText(
    'Without looking at the definition first',
  );
  const practice = (await request(page))!;
  expect(practice.purpose).toBe('review-practice');
  expect(practice.reviewContext?.reviewId).toBe(review.id);
  expect(practice.reviewContext?.pages[0].pageNumber).toBe(6);
  expect(practice.reviewContext?.pages[0].text).toContain('a = 0 and b = 0');
  expect(practice.reviewContext?.notes).toEqual([note]);
  expect(practice.reviewContext?.chat.map((message) => message.id)).toEqual(
    review.relatedChatMessageIds,
  );
  expect(practice.reviewContext?.highlights[0].highlight.id).toBe(highlight.id);
  expect(Buffer.from(practice.reviewContext!.highlights[0].image.split(',')[1], 'base64')).toEqual(
    Buffer.from(beforeExport.assets[highlight.assetId]),
  );
  await expect(page.locator('.review-evidence .source-excerpt')).toContainText(
    'linearly independent',
  );
  await expect(page.locator('.review-evidence .evidence-note')).toContainText(noteBody);
  await expect(page.locator('.review-evidence .evidence-chat')).toHaveCount(
    review.relatedChatMessageIds!.length,
  );
  await expect(page.getByAltText('Review original highlight crop')).toBeVisible();
  await page.locator('.review-evidence').screenshot({ path: 'artifacts/m10-review-evidence.png' });
  await page
    .getByLabel('Review answer', { exact: true })
    .fill(
      'Nonzero coefficients reveal a redundant direction. Independent vectors cannot cancel unless every coefficient is zero.',
    );
  await page.getByRole('button', { name: 'Assess answer', exact: true }).click();
  await expect(page.getByLabel('Reassessment priority', { exact: true })).toHaveValue('0.45');
  expect((await request(page))?.purpose).toBe('review-reassessment');
  expect((await stored(page)).state!.reviews).toEqual([review]);
  await page.getByRole('button', { name: 'Accept reassessment', exact: true }).click();
  await expect(card.getByTestId('next-review')).toHaveAttribute('datetime', reassessedDate);
  const completed = (await stored(page)).state!.reviews[0];
  expect(completed).toMatchObject({
    id: review.id,
    priority: 0.45,
    reviewCount: 1,
    lastReviewedAt: dueTime,
    updatedAt: dueTime,
    nextReviewAt: reassessedDate,
  });
  expect(completed.history).toHaveLength(1);
  expect(completed.history![0]).toMatchObject({
    reviewedAt: dueTime,
    previousPriority: 0.82,
    priority: 0.45,
    reason:
      'The geometric interpretation is now clear, but the formal definition should be revisited once more.',
  });
  expect(completed.relatedHighlightIds).toEqual(review.relatedHighlightIds);
  expect(completed.relatedNoteIds).toEqual(review.relatedNoteIds);
  await expect(page.getByTestId('due-count')).toHaveText('0 due');
  await card.getByText('Review history (1)', { exact: true }).click();
  await expect(card).toContainText('0.82 → 0.45');
  await card.screenshot({ path: 'artifacts/m10-review-desktop.png' });
  await page.reload();
  await page.getByRole('button', { name: 'Review', exact: true }).click();
  expect((await stored(page)).state!.reviews).toEqual([completed]);

  await page.getByRole('button', { name: 'Manual review', exact: true }).click();
  await page.getByLabel('Review topic', { exact: true }).fill('Temporary practice');
  await page.getByLabel('Review priority', { exact: true }).fill('0.1');
  await page.getByLabel('Review reason', { exact: true }).fill('Keep this for reference.');
  await page.getByRole('button', { name: 'Save review', exact: true }).click();
  await expect(page.locator('.review-card')).toHaveCount(2);
  const manual = (await stored(page)).state!.reviews.find((item) => item.id !== review.id)!;
  const manualCard = page.locator(`.review-card[data-review-id="${manual.id}"]`);
  expect(manual.nextReviewAt).toBeUndefined();
  await expect(manualCard).toContainText('Unscheduled');
  await manualCard.getByRole('button', { name: 'Edit review', exact: true }).click();
  await page.getByLabel('Review priority', { exact: true }).fill('0.9');
  await page.getByRole('button', { name: 'Save review', exact: true }).click();
  await expect(manualCard.getByTestId('next-review')).toHaveAttribute(
    'datetime',
    '2026-01-17T12:00:00.000Z',
  );
  await manualCard.getByRole('button', { name: 'Edit review', exact: true }).click();
  await page.getByLabel('Review priority', { exact: true }).fill('0.1');
  await page.getByRole('button', { name: 'Save review', exact: true }).click();
  await expect(manualCard).toContainText('Unscheduled');
  expect((await stored(page)).state!.reviews.find((item) => item.id === manual.id)).toMatchObject({
    id: manual.id,
    createdAt: manual.createdAt,
    reviewCount: 0,
  });
  await manualCard.getByRole('button', { name: 'Delete review', exact: true }).click();
  await expect(page.locator('.review-card')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('M10 mobile review can be authored, become due, practiced and reassessed', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openBook(page);
  await page.getByRole('button', { name: 'Review', exact: true }).click();
  await page.getByRole('button', { name: 'Manual review', exact: true }).click();
  await page.getByLabel('Review priority', { exact: true }).fill('0.82');
  await page.getByRole('button', { name: 'Save review', exact: true }).click();
  await expect(page.locator('.review-card')).toHaveCount(1);
  const review = (await stored(page)).state!.reviews[0];
  const card = page.locator(`.review-card[data-review-id="${review.id}"]`);
  await expect(card.getByTestId('next-review')).toHaveAttribute('datetime', dueTime);
  await setTime(page, dueTime);
  await card.getByRole('button', { name: 'Start review', exact: true }).click();
  await expect(page.locator('.practice-prompt')).toBeVisible();
  await expect(page.locator('.review-evidence')).toContainText('linearly independent');
  await page
    .getByLabel('Review answer', { exact: true })
    .fill('A redundant vector adds no new direction, so nonzero coefficients can cancel it.');
  await page.getByRole('button', { name: 'Assess answer', exact: true }).click();
  await expect(page.getByLabel('Reassessment priority', { exact: true })).toHaveValue('0.45');
  await page.getByRole('button', { name: 'Accept reassessment', exact: true }).click();
  await expect(card.getByTestId('next-review')).toHaveAttribute('datetime', reassessedDate);
  expect((await stored(page)).state!.reviews[0].reviewCount).toBe(1);
  await card.screenshot({ path: 'artifacts/m10-review-mobile.png' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
