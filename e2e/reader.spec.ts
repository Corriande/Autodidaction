import { test, expect } from '@playwright/test';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { PDFDocument } from 'pdf-lib';

const fixture = path.resolve('autodidaction_dev_harness/harness/fixtures/basic-book/fixture.pdf');

test('M1 reader navigation, zoom, selectable text, switching, images and lazy page context', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await page.getByTestId('pdf-input').setInputFiles(fixture);
  await expect(page.getByLabel('Page number')).toHaveValue('1');
  await expect(page.getByTestId('pdf-page')).toHaveAttribute('data-ready', 'true');
  await expect(page.getByRole('button', { name: 'Previous page' })).toBeDisabled();
  await page.getByLabel('Page number').fill('6');
  await expect(page.locator('.textLayer')).toContainText('linearly independent');
  await expect(page.getByTestId('pdf-page')).toHaveAttribute('data-ready', 'true');
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect(page.getByLabel('Zoom', { exact: true })).toHaveText('125%');
  await expect(page.getByTestId('pdf-page')).toHaveAttribute('data-ready', 'true');
  await page.locator('.textLayer').evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const selection = getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    element.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
  });
  await expect(page.getByTestId('selected-text')).toContainText('linearly independent');
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.getByLabel('Page number')).toHaveValue('7');
  await page.getByRole('button', { name: 'Previous page' }).click();
  await expect(page.getByLabel('Page number')).toHaveValue('6');
  const result = await page.evaluate(async () => {
    const moduleUrl = '/src/reader/PdfReader.ts';
    const { PdfReader } = (await import(moduleUrl)) as typeof import('../src/reader/PdfReader');
    const bytes = await fetch(
      '/autodidaction_dev_harness/harness/fixtures/basic-book/fixture.pdf',
    ).then((response) => response.arrayBuffer());
    const reader = await PdfReader.open(new Uint8Array(bytes), 'fixture.pdf');
    const text = await reader.getText(4);
    const context = await reader.pageContext(6, { image: true, selectedText: 'selection' });
    await reader.destroy();
    return { text, context };
  });
  expect(result.text).toContain('A linear combination');
  expect(result.context.image).toMatch(/^data:image\/png/);
  expect(result.context.selectedText).toBe('selection');
  await page.screenshot({ path: 'artifacts/m1-desktop.png', fullPage: true });
  await page.getByTestId('pdf-input').setInputFiles(fixture);
  // M2 intentionally resumes a previously opened book by content identity.
  await expect(page.getByLabel('Page number')).toHaveValue('6');
  await expect(page.getByLabel('Zoom', { exact: true })).toHaveText('125%');
  const alternate = await PDFDocument.load(await readFile(fixture));
  alternate.setTitle('A different textbook');
  await page
    .getByTestId('pdf-input')
    .setInputFiles({
      name: 'alternate.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from(await alternate.save()),
    });
  await expect(page.getByRole('heading', { name: 'A different textbook' })).toBeVisible();
  await expect(page.getByLabel('Page number')).toHaveValue('1');
  await page.getByTestId('pdf-input').setInputFiles(fixture);
  await expect(page.getByLabel('Page number')).toHaveValue('6');
  await page
    .getByTestId('pdf-input')
    .setInputFiles({
      name: 'invalid.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('not pdf'),
    });
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByLabel('Page number')).toHaveValue('6');
  expect(errors).toEqual([]);
});

test('M1 mobile reader fits and navigates', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByTestId('pdf-input').setInputFiles(fixture);
  await page.getByLabel('Page number').fill('6');
  await expect(page.getByTestId('pdf-page')).toHaveAttribute('data-ready', 'true');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'artifacts/m1-mobile.png', fullPage: true });
});
