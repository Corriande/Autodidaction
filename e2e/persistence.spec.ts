import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';

const fixture = path.resolve('autodidaction_dev_harness/harness/fixtures/basic-book/fixture.pdf');
const storeNames = [
  'books',
  'readerState',
  'sourceMaps',
  'chatMessages',
  'preferences',
  'learningNotes',
  'reviews',
  'highlights',
  'highlightAssets',
  'metadata',
].sort();
async function readStoreCounts(page: Page) {
  return page.evaluate(async () => {
    const request = indexedDB.open('autodidaction');
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const counts = await Promise.all(
      [...db.objectStoreNames].map(
        (name) =>
          new Promise<[string, number]>((resolve, reject) => {
            const query = db.transaction(name).objectStore(name).count();
            query.onsuccess = () => resolve([name, query.result]);
            query.onerror = () => reject(query.error);
          }),
      ),
    );
    db.close();
    return Object.fromEntries(counts);
  });
}

test('M2 refresh reconstructs actual PDF and reader state, clear removes all stores', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  const initialCounts = await readStoreCounts(page);
  expect(Object.keys(initialCounts).sort()).toEqual(storeNames);
  expect(Object.values(initialCounts).every((count) => count === 0)).toBe(true);
  await page.getByTestId('pdf-input').setInputFiles(fixture);
  await page.getByLabel('Page number').fill('6');
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect(page.getByLabel('Zoom', { exact: true })).toHaveText('125%');
  const writtenCounts = await readStoreCounts(page);
  expect(writtenCounts.books).toBe(1);
  expect(writtenCounts.readerState).toBe(1);
  await page.reload();
  await expect(page.getByLabel('Page number')).toHaveValue('6');
  await expect(page.getByLabel('Zoom', { exact: true })).toHaveText('125%');
  await expect(page.locator('.textLayer')).toContainText('linearly independent');
  await expect(page.getByTestId('pdf-page')).toHaveAttribute('data-ready', 'true');
  await page.screenshot({ path: 'artifacts/m2-restored-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(page.getByLabel('Page number')).toHaveValue('6');
  await expect(page.getByLabel('Zoom', { exact: true })).toHaveText('125%');
  await expect(page.locator('.textLayer')).toContainText('linearly independent');
  await expect(page.getByTestId('pdf-page')).toHaveAttribute('data-ready', 'true');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'artifacts/m2-restored-mobile.png', fullPage: true });
  page.on('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Clear working state' }).click();
  const empty = page.getByRole('heading', { name: 'Your textbook. Your train of thought.' });
  await expect(empty).toBeVisible();
  await page.reload();
  await expect(empty).toBeVisible();
  const clearedCounts = await readStoreCounts(page);
  expect(Object.keys(clearedCounts).sort()).toEqual(storeNames);
  expect(Object.values(clearedCounts).every((count) => count === 0)).toBe(true);
  await page.screenshot({ path: 'artifacts/m2-cleared.png', fullPage: true });
  expect(errors).toEqual([]);
});
