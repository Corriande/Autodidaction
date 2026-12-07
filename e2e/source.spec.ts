import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { unzipSync, strFromU8 } from 'fflate';

const fixture = path.resolve('autodidaction_dev_harness/harness/fixtures/basic-book/fixture.pdf');
const sourceMapPath = path.resolve(
  'autodidaction_dev_harness/harness/fixtures/basic-book/expected-source-map.json',
);
async function stored(page: Page) {
  return page.evaluate(async () => {
    const moduleUrl = '/src/persistence/WorkingRepository.ts';
    const { WorkingRepository } = (await import(
      moduleUrl
    )) as typeof import('../src/persistence/WorkingRepository');
    const repository = new WorkingRepository();
    return { state: (await repository.load())?.state, counts: await repository.counts() };
  });
}

test('M4 authored Source Map navigation, nested sections, lookup, validation and clean bundle restoration', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await page.getByTestId('pdf-input').setInputFiles(fixture);
  await page.getByTestId('source-map-input').setInputFiles(sourceMapPath);
  await expect(page.locator('.toc-link')).toHaveCount(8);
  await page.locator('.toc-link').filter({ hasText: 'Linear Independence' }).click();
  await expect(page.getByLabel('Page number')).toHaveValue('6');
  await expect(page.getByTestId('current-section')).toHaveText('Linear Independence · pp. 6–7');
  await page.locator('.toc-link').filter({ hasText: 'A Dependent Pair' }).click();
  await expect(page.getByLabel('Page number')).toHaveValue('7');
  await expect(page.getByTestId('current-section')).toHaveText('A Dependent Pair · pp. 7–7');
  await expect(page.locator('.toc-link.active')).toHaveText('A Dependent Pair7');

  const search = page.getByLabel('Find an index term');
  await search.fill('  LINEAR INDEPENDENCE  ');
  await expect(page.locator('.index-results strong')).toHaveText(['linear independence']);
  for (const number of [6, 7, 9])
    await expect(
      page.getByRole('button', { name: `linear independence, page ${number}`, exact: true }),
    ).toBeVisible();
  await page.getByRole('button', { name: 'linear independence, page 9', exact: true }).click();
  await expect(page.getByLabel('Page number')).toHaveValue('9');
  await expect(page.getByTestId('current-section')).toHaveText('Short Practice · pp. 9–9');
  await search.fill('lin');
  await expect(page.locator('.index-results strong')).toHaveText([
    'linear combinations',
    'linear independence',
  ]);
  await search.fill('span');
  await expect(page.locator('.index-results strong')).toHaveText(['span']);
  await page.getByRole('button', { name: 'span, page 5', exact: true }).click();
  await expect(page.getByLabel('Page number')).toHaveValue('5');
  await expect(page.getByTestId('current-section')).toHaveText('Span · pp. 5–5');
  await search.fill('missing concept');
  await expect(page.getByText('No matching index entries.')).toBeVisible();
  await page.getByLabel('Page number').fill('6');
  const before = await stored(page);
  expect(before.state?.sourceMap.bookId).toBe(before.state?.book.id);
  expect(before.state?.sourceMap.bookId).not.toBe('basic-book');
  expect(before.state?.sourceMap.pageCount).toBe(10);
  const original = JSON.parse(await readFile(sourceMapPath, 'utf8'));
  for (const buffer of [
    Buffer.from('{not JSON'),
    Buffer.from(JSON.stringify({ ...original, pageCount: 11 })),
  ]) {
    await page
      .getByTestId('source-map-input')
      .setInputFiles({ name: 'invalid-map.json', mimeType: 'application/json', buffer });
    await expect(page.getByRole('alert')).toBeVisible();
    expect(await stored(page)).toEqual(before);
    await page.getByRole('button', { name: 'Dismiss', exact: true }).click();
  }
  await page.reload();
  await expect(page.getByTestId('current-section')).toHaveText('Linear Independence · pp. 6–7');
  expect((await stored(page)).state?.sourceMap).toEqual(before.state?.sourceMap);
  await search.fill('linear independence');
  await expect(
    page.getByRole('button', { name: 'linear independence, page 6', exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: 'artifacts/m4-source-desktop.png', fullPage: true });

  const pendingDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save Learning State', exact: true }).click();
  const download = await pendingDownload;
  const bundlePath = testInfo.outputPath('source-map.autodidaction');
  await download.saveAs(bundlePath);
  const archive = unzipSync(await readFile(bundlePath));
  expect(JSON.parse(strFromU8(archive['source/source-map.json']))).toEqual(before.state?.sourceMap);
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
  await expect(page.getByTestId('current-section')).toHaveText('Linear Independence · pp. 6–7');
  expect((await stored(page)).state?.sourceMap).toEqual(before.state?.sourceMap);
  await search.fill('span');
  await page.getByRole('button', { name: 'span, page 5', exact: true }).click();
  await expect(page.getByLabel('Page number')).toHaveValue('5');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('.toc-link').filter({ hasText: 'A Dependent Pair' }).click();
  await expect(page.getByLabel('Page number')).toHaveValue('7');
  await expect(page.getByTestId('current-section')).toHaveText('A Dependent Pair · pp. 7–7');
  await expect(page.locator('.reader-toolbar')).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'artifacts/m4-source-mobile.png', fullPage: true });
  expect(errors).toEqual([]);
});
