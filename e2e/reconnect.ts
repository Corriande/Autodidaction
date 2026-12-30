import { expect, type Page } from '@playwright/test';
export async function reconnect(
  page: Page,
  map = true,
  files?: { name: string; buffer: Buffer; mimeType: string }[],
) {
  const selector = page.getByLabel('Reconnect PDF', { exact: true });
  await expect(selector).toBeVisible();
  await page.getByLabel('Keep a private PDF copy').check();
  const folder = 'phase2_harness/harness/fixtures/basic-book/';
  if (files) await selector.setInputFiles(files);
  else
    await selector.setInputFiles([
      folder + 'fixture.pdf',
      ...(map ? [folder + 'expected-source-map.json'] : []),
    ]);
  await expect(page.getByLabel('Page number')).toBeVisible();
}
