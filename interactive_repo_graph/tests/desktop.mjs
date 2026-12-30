// Serve built assets only. No provider plugin, browser profile, learner file or Desktop secrets.
import { chromium, expect } from '@playwright/test';
import { preview } from 'vite';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { readTrace } from '../trace.js';
const host = await preview({
  configFile: false,
  build: { outDir: process.argv[2] || 'dist' },
  preview: { host: '127.0.0.1', port: 0, open: false },
});
let browser;
try {
  const base = 'http://127.0.0.1:' + host.httpServer.address().port;
  browser = await chromium.launch({ channel: 'chrome' });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  context.on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)));
  page.on('pageerror', (e) => errors.push(e.message));
  await context.route('**/*', (r) => {
    const u = new URL(r.request().url());
    if (u.origin !== base) {
      errors.push('Unexpected network request');
      return r.abort();
    }
    if (u.pathname.startsWith('/api/')) {
      if (r.request().method() !== 'GET') errors.push('Unexpected API request');
      return r.fulfill({ status: 503, json: { error: 'Unavailable in static test' } });
    }
    return r.continue();
  });
  const button = (name) => page.getByRole('button', { name, exact: true }).first();
  await page.goto(base + '/#settings');
  await expect(button('Save redacted trace')).toBeDisabled();
  await button('Record events').click();
  await page.locator('nav.wi-nav a[href="#chats"]').click();
  await button('New chat').click();
  const marker = 'PRIVATE_MARKER_419';
  await page
    .getByRole('textbox', { name: 'Message', exact: true })
    .fill('What is a basis? ' + marker);
  await button('Send').click();
  await expect(page.locator('.wi-talk article')).toHaveCount(2);
  const here = page.url();
  await page.locator('nav.wi-nav a[href="#settings"]').click();
  await button('Stop recording').click();
  const event = page.waitForEvent('download');
  await button('Save redacted trace').click();
  const raw = await readFile(await (await event).path(), 'utf8');
  assert(!raw.includes(marker));
  const rows = readTrace(raw);
  assert(rows.some((r) => r.action === 'lookup') && rows.some((r) => r.action === 'local'));
  const next = context.waitForEvent('page');
  await page.getByRole('link', { name: /Open Explorer/ }).click();
  const explorer = await next;
  await explorer
    .getByLabel('Read redacted trace')
    .setInputFiles({ name: 'trace.json', mimeType: 'application/json', buffer: Buffer.from(raw) });
  await expect(explorer.locator('.record li')).toHaveCount(rows.length);
  await expect(explorer.locator('.record')).toContainText('0 dispatches');
  await explorer.getByRole('button', { name: 'Clear local view' }).click();
  await expect(explorer.locator('.record li')).toHaveCount(0);
  await explorer.close();
  await button('Clear events').click();
  await expect(button('Save redacted trace')).toBeDisabled();
  await page.goBack();
  await expect(page).toHaveURL(here);
  await expect(page.locator('.wi-talk article')).toHaveCount(2);
  assert.deepEqual(errors, []);
  console.log(
    'Built Desktop local-only trace ·',
    rows.length,
    'events, zero remote dispatches, redaction, manual import, clear and exact task return passed',
  );
} finally {
  await browser?.close();
  host.httpServer.close();
}
