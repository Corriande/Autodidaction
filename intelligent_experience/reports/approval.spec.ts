import { test, expect, type Page } from '@playwright/test';
const press = (p: Page, name: string) =>
  p.getByRole('button', { name, exact: true }).first().press('Enter');
const profile = (p: Page) =>
  p.evaluate(async () => {
    const file = '/src/workspace/library.ts';
    return (await import(file)).getProfile();
  });
test('P07 P08 P09 P10 · explicitly approve only the corrected goal, choose an existing subject and transfer', async ({
  page: p,
  browser,
  baseURL,
}, info) => {
  p.setDefaultTimeout(5000);
  await p.goto('/#welcome');
  const write = p.getByLabel('Interview response', { exact: true });
  await write.fill('Read Spanish novels');
  await press(p, 'Teaching style');
  await write.fill('STYLE_PRIVATE_MARKER');
  await press(p, 'Study now');
  expect(await profile(p)).toEqual([]);
  await press(p, 'Welcome');
  await press(p, 'Goal ✓');
  await press(p, 'Review answers');
  await p.getByLabel('Remember Goal', { exact: true }).check();
  await press(p, 'Save selected preferences');
  await expect(p.getByText('Selected preferences saved.')).toBeVisible();
  expect(await profile(p)).toEqual(['Goal — Read Spanish novels']);
  await press(p, 'Suggest a subject');
  await press(p, 'Approve and open Sources');
  await expect(p.getByRole('combobox', { name: 'Study subject' })).toContainText('Spanish');
  await p.goto('/#interview');
  await expect(p.getByText('Current · Read Spanish novels')).toBeVisible();
  await write.fill('Read Spanish articles');
  await press(p, 'Review answers');
  await p.getByLabel('Remember Goal', { exact: true }).check();
  await press(p, 'Save selected preferences');
  await expect(p.getByText('Selected preferences saved.')).toBeVisible();
  expect(await profile(p)).toEqual(['Goal — Read Spanish articles']);
  await press(p, 'Suggest a subject');
  const select = p.getByRole('combobox', { name: 'Use subject' });
  await expect(select.locator('option')).toHaveText(['New subject', 'Spanish']);
  await select.selectOption({ label: 'Spanish' });
  await press(p, 'Approve and open Sources');
  await expect(p.getByRole('combobox', { name: 'Study subject' })).toContainText('Spanish');
  await p.locator('.wi-brand').press('Enter');
  await p.getByRole('link', { name: 'Sources', exact: true }).press('Enter');
  await expect(p.getByRole('button', { name: 'Export library', exact: true })).toBeEnabled();
  const download = p.waitForEvent('download');
  await press(p, 'Export library');
  const file = info.outputPath('two-goals.library');
  await (await download).saveAs(file);
  const next = await browser.newPage({ baseURL });
  try {
    next.setDefaultTimeout(5000);
    await next.goto('/#sources');
    await next.getByLabel('Import learning file', { exact: true }).setInputFiles(file);
    await press(next, 'Open as separate library');
    await expect.poll(() => profile(next)).toEqual(['Goal — Read Spanish articles']);
    await next.goto('/#interview');
    await expect(next.getByText('Current · Read Spanish articles')).toBeVisible();
    await expect(next.locator('body')).not.toContainText('STYLE_PRIVATE_MARKER');
    await expect(next.locator('body')).not.toContainText('Read Spanish novels');
    await press(next, 'Ask a focused question');
    await expect(next.getByText('Has your current goal changed?')).toBeVisible();
    const data = await next.evaluate(async () => {
      const path = '/src/workspace/library.ts',
        store = '/src/subjects/store.ts';
      return {
        facts: (await import(path)).readFacts(),
        n: (await (await import(store)).listSubjects()).length,
      };
    });
    expect(data.n).toBe(1);
    expect(JSON.stringify(data.facts)).not.toContain('STYLE_PRIVATE_MARKER');
  } finally {
    await next.close();
  }
});
