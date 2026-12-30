import { reconnect } from '../e2e/reconnect';
import { test, expect } from '@playwright/test';
import path from 'node:path';
test('built application renders a PDF, tutors offline, and restores its own bundle', async ({
  page,
  request,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/#reader');
  expect((await request.get('/api/provider/status')).status()).toBe(200);
  expect((await request.get('/.autodidaction-private/credentials.json')).status()).toBe(403);
  await page
    .getByTestId('pdf-input')
    .setInputFiles(path.resolve('phase2_harness/harness/fixtures/basic-book/fixture.pdf'));
  await page.getByLabel('Page number').fill('6');
  await expect(page.getByTestId('pdf-page')).toHaveAttribute('data-ready', 'true');
  await page.getByLabel('Ask about the textbook').fill('Help me understand this page.');
  await page.getByRole('button', { name: 'Send question', exact: true }).click();
  await expect(page.locator('.tutor-response').last()).toContainText('only the trivial solution');
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save Learning State', exact: true }).click();
  const download = await pending;
  const bundle = testInfo.outputPath('production.autodidaction');
  await download.saveAs(bundle);
  page.on('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Clear working state', exact: true }).click();
  // Await the completed deletion before navigation can unload its transaction.
  await expect(
    page.getByRole('heading', { name: 'Your textbook. Your train of thought.' }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Your textbook. Your train of thought.' }),
  ).toBeVisible();
  await page.getByTestId('bundle-input').setInputFiles(bundle);
  await reconnect(page, false);
  await expect(page.getByLabel('Page number')).toHaveValue('6');
  await expect(page.locator('.tutor-response').last()).toContainText('only the trivial solution');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByTestId('pdf-page')).toHaveAttribute('data-ready', 'true');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'artifacts/production-mobile.png', fullPage: true });
  expect(errors).toEqual([]);
});
