import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { unzipSync, zipSync, strFromU8, strToU8 } from 'fflate';
import type { Manifest } from '../src/domain';

const fixture = path.resolve('autodidaction_dev_harness/harness/fixtures/basic-book/fixture.pdf');
async function persistedState(page: Page) {
  return page.evaluate(async () => {
    const moduleUrl = '/src/persistence/WorkingRepository.ts';
    const { WorkingRepository } = (await import(
      moduleUrl
    )) as typeof import('../src/persistence/WorkingRepository');
    const repository = new WorkingRepository();
    const data = await repository.load();
    return {
      state: data?.state,
      pdfBytes: data ? Array.from(data.pdf) : undefined,
      counts: await repository.counts(),
    };
  });
}

test('M3 bundle alone restores after all working state is destroyed and rejects invalid imports atomically', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await page.getByTestId('pdf-input').setInputFiles(fixture);
  await page.getByLabel('Page number').fill('6');
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect(page.getByLabel('Zoom', { exact: true })).toHaveText('125%');
  const before = await persistedState(page);
  const downloadPending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save Learning State', exact: true }).click();
  const download = await downloadPending;
  expect(download.suggestedFilename()).toMatch(/\.autodidaction$/);
  const bundlePath = testInfo.outputPath('fixture.autodidaction');
  await download.saveAs(bundlePath);
  const bytes = await readFile(bundlePath);
  const entries = unzipSync(bytes);
  expect(Object.keys(entries).sort()).toEqual(
    [
      'manifest.json',
      'source/textbook.pdf',
      'source/source-map.json',
      'learning/chat.jsonl',
      'learning/reviews.json',
      'learning/preferences.json',
      'learning/notes.json',
      'highlights/highlights.json',
      'metadata/history.json',
    ].sort(),
  );
  const manifest = JSON.parse(strFromU8(entries['manifest.json'])) as Manifest;
  expect(manifest.format).toBe('autodidaction');
  expect(manifest.schemaVersion).toBe('0.1.0');
  expect(manifest.book.pageCount).toBe(10);
  expect(manifest.book.sha256).toBe(
    createHash('sha256')
      .update(await readFile(fixture))
      .digest('hex'),
  );
  expect(Buffer.from(entries[manifest.files.pdf])).toEqual(await readFile(fixture));
  for (const file of Object.values(manifest.files)) expect(entries[file]).toBeDefined();
  expect(JSON.parse(strFromU8(entries[manifest.files.sourceMap])).bookId).toBe(manifest.book.id);
  expect(strFromU8(entries[manifest.files.chat])).toBe('');
  for (const key of ['reviews', 'preferences', 'notes', 'highlights'] as const)
    expect(JSON.parse(strFromU8(entries[manifest.files[key]]))).toEqual([]);

  page.on('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Clear working state' }).click();
  await expect(
    page.getByRole('heading', { name: 'Your textbook. Your train of thought.' }),
  ).toBeVisible();
  await page.reload();
  const destroyed = await persistedState(page);
  expect(destroyed.state).toBeUndefined();
  expect(destroyed.pdfBytes).toBeUndefined();
  expect(Object.keys(destroyed.counts)).toHaveLength(10);
  expect(Object.values(destroyed.counts).every((count) => count === 0)).toBe(true);
  // Only the downloaded file is supplied; no local PDF or pre-existing working data remains.
  await page.getByTestId('bundle-input').setInputFiles(bundlePath);
  await expect(page.getByLabel('Page number')).toHaveValue('6');
  await expect(page.getByLabel('Zoom', { exact: true })).toHaveText('125%');
  await expect(page.locator('.textLayer')).toContainText('linearly independent');
  await expect(page.getByTestId('pdf-page')).toHaveAttribute('data-ready', 'true');
  const restored = await persistedState(page);
  expect(restored.state).toEqual(before.state);
  expect(restored.pdfBytes).toEqual(before.pdfBytes);
  await page.screenshot({ path: 'artifacts/m3-restored-desktop.png', fullPage: true });

  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.getByLabel('Page number')).toHaveValue('7');
  await page.reload();
  await expect(page.getByLabel('Page number')).toHaveValue('7');
  await expect(page.locator('.textLayer')).toContainText('A Dependent Pair');
  const validState = await persistedState(page);
  const invalidBundles = [
    Buffer.from('not a ZIP'),
    Buffer.from(
      zipSync({
        ...entries,
        'manifest.json': strToU8(JSON.stringify({ ...manifest, schemaVersion: '99.0.0' })),
      }),
    ),
    Buffer.from(
      zipSync({ ...entries, 'source/textbook.pdf': strToU8('%PDF-1.7\ncorrupt source') }),
    ),
  ];
  for (const buffer of invalidBundles) {
    await page
      .getByTestId('bundle-input')
      .setInputFiles({ name: 'invalid.autodidaction', mimeType: 'application/zip', buffer });
    await expect(page.getByRole('alert')).toBeVisible();
    expect(await persistedState(page)).toEqual(validState);
    await expect(page.getByLabel('Page number')).toHaveValue('7');
    await page.getByRole('button', { name: 'Dismiss', exact: true }).click();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.getByRole('button', { name: 'Save Learning State', exact: true }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'artifacts/m3-restored-mobile.png', fullPage: true });
  expect(errors).toEqual([]);
});
