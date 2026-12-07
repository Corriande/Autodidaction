import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { unzipSync, strFromU8 } from 'fflate';

const fixture = path.resolve('autodidaction_dev_harness/harness/fixtures/basic-book/fixture.pdf');
const sourceMap = path.resolve(
  'autodidaction_dev_harness/harness/fixtures/basic-book/expected-source-map.json',
);
const canonical = 'Use geometric explanations before symbolic ones.';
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
async function requestPreferences(page: Page) {
  return page.evaluate(async () => {
    const moduleUrl = '/src/tutor/runtime.ts';
    const { tutorRuntime } = (await import(moduleUrl)) as typeof import('../src/tutor/runtime');
    return tutorRuntime.lastRequest?.learnerContext.preferences;
  });
}
async function openBook(page: Page) {
  await page.goto('/');
  await page.getByTestId('pdf-input').setInputFiles(fixture);
  await page.getByTestId('source-map-input').setInputFiles(sourceMap);
  await page.getByLabel('Page number').fill('6');
}
async function ask(page: Page, message: string) {
  const count = await page.locator('.chat-message').count();
  await page.getByLabel('Ask about the textbook').fill(message);
  await page.getByRole('button', { name: 'Send question', exact: true }).click();
  await expect(page.locator('.chat-message')).toHaveCount(count + 2);
}

test('M7 explicit preferences validate, preserve identity, restore and affect subsequent tutor requests', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openBook(page);
  await ask(page, 'I would like geometric intuition.');
  expect((await stored(page)).state!.preferences).toEqual([]);
  await expect(page.locator('.preference-card')).toHaveCount(0);
  const input = page.getByLabel('Tutoring preference', { exact: true });
  await expect(page.getByRole('button', { name: 'Add preference', exact: true })).toBeDisabled();
  await expect(input).toHaveAttribute('maxlength', '2000');
  await input.fill(canonical);
  await page.getByRole('button', { name: 'Add preference', exact: true }).click();
  await expect(page.locator('.preference-text')).toHaveText(canonical);
  const original = (await stored(page)).state!.preferences[0];
  expect(Object.keys(original).sort()).toEqual(['bookId', 'createdAt', 'id', 'text', 'updatedAt']);
  await input.fill(canonical);
  await page.getByRole('button', { name: 'Add preference', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText(/already|duplicate/i);
  expect((await stored(page)).state!.preferences).toEqual([original]);
  await input.fill('   ');
  await expect(page.getByRole('button', { name: 'Add preference', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Edit preference', exact: true }).click();
  const edit = page.getByLabel('Edit tutoring preference', { exact: true });
  await edit.fill('');
  await page.getByRole('button', { name: 'Save preference', exact: true }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  expect((await stored(page)).state!.preferences).toEqual([original]);
  await edit.fill('Give hints before answers.');
  await page.getByRole('button', { name: 'Save preference', exact: true }).click();
  await expect(page.locator('.preference-text')).toHaveText('Give hints before answers.');
  const edited = (await stored(page)).state!.preferences[0];
  expect(edited.id).toBe(original.id);
  expect(edited.createdAt).toBe(original.createdAt);
  expect(Date.parse(edited.updatedAt)).toBeGreaterThanOrEqual(Date.parse(original.updatedAt));
  await ask(page, 'Help me understand this page.');
  expect(await requestPreferences(page)).toEqual([edited]);

  await page.getByRole('button', { name: 'Edit preference', exact: true }).click();
  await edit.fill(canonical);
  await page.getByRole('button', { name: 'Save preference', exact: true }).click();
  await expect(page.locator('.preference-text')).toHaveText(canonical);
  const saved = (await stored(page)).state!.preferences;
  await page.reload();
  await expect(page.locator('.preference-text')).toHaveText(canonical);
  expect((await stored(page)).state!.preferences).toEqual(saved);
  await ask(page, 'Explain the idea using my preference.');
  expect(await requestPreferences(page)).toEqual(saved);
  await expect(page.locator('.tutor-response > p').last()).toContainText('Geometrically');
  await page.locator('.preference-card').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'artifacts/m7-preferences-desktop.png' });

  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save Learning State', exact: true }).click();
  const download = await pending;
  const bundlePath = testInfo.outputPath('preferences.autodidaction');
  await download.saveAs(bundlePath);
  const archive = unzipSync(await readFile(bundlePath));
  expect(JSON.parse(strFromU8(archive['learning/preferences.json']))).toEqual(saved);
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
  await expect(page.locator('.preference-text')).toHaveText(canonical);
  expect((await stored(page)).state!.preferences).toEqual(saved);
  await ask(page, 'Help me understand this page.');
  expect(await requestPreferences(page)).toEqual(saved);
  await page.getByRole('button', { name: 'Delete preference', exact: true }).click();
  await expect(page.locator('.preference-card')).toHaveCount(0);
  await ask(page, 'Why does that condition matter?');
  expect(await requestPreferences(page)).toEqual([]);
  expect((await stored(page)).state!.preferences).toEqual([]);
  await page.reload();
  await expect(page.locator('.preference-card')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('M7 mobile preferences support keyboard editing and explicit request injection', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openBook(page);
  const input = page.getByLabel('Tutoring preference', { exact: true });
  await input.focus();
  await page.keyboard.type('Give hints before answers.');
  await input.press('Tab');
  await expect(page.getByRole('button', { name: 'Add preference', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.preference-text')).toHaveText('Give hints before answers.');
  const id = (await stored(page)).state!.preferences[0].id;
  await page.getByRole('button', { name: 'Edit preference', exact: true }).focus();
  await page.keyboard.press('Enter');
  const edit = page.getByLabel('Edit tutoring preference', { exact: true });
  await edit.focus();
  await edit.press('ControlOrMeta+A');
  await page.keyboard.type('Prefer textbook exercises.');
  await page.getByRole('button', { name: 'Save preference', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.preference-text')).toHaveText('Prefer textbook exercises.');
  expect((await stored(page)).state!.preferences[0].id).toBe(id);
  await page.getByRole('button', { name: 'Open tutor', exact: true }).click();
  await ask(page, 'Help me understand this page.');
  expect((await requestPreferences(page))?.map((preference) => preference.text)).toEqual([
    'Prefer textbook exercises.',
  ]);
  await page.getByRole('button', { name: 'Close tutor', exact: true }).click();
  const panel = page
    .locator('.memory-section')
    .filter({ has: page.getByRole('heading', { name: 'Preferences', exact: true }) });
  await panel.screenshot({ path: 'artifacts/m7-preferences-mobile.png' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Delete preference', exact: true }).click();
  await expect(page.locator('.preference-card')).toHaveCount(0);
});
