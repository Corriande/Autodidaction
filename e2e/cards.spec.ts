import { test, expect, type Page } from '@playwright/test';
const click = (p: Page, name: string) =>
  p.getByRole('button', { name, exact: true }).first().click();
test('a keyboard-authored formula survives a clean transfer, attempted revision and alternate decks', async ({
  page: p,
  browser,
}, info) => {
  p.setDefaultTimeout(7000);
  await p.goto('/#reader');
  await click(p, 'Subjects');
  await p.getByLabel('New subject name').fill('Algebra');
  await p.getByLabel('New subject name').press('Enter');
  await click(p, 'Cards');
  await p.getByRole('textbox', { name: 'Front', exact: true }).fill('What is $\\dim V$?');
  await p.getByRole('textbox', { name: 'Back', exact: true }).fill('The size of a basis.');
  await p.getByLabel('Decks, comma-separated').fill('Math, Finals, Math');
  await click(p, 'Save card');
  await expect(p.getByText(/Revision 1 · Math · Finals/)).toBeVisible();
  await p.getByLabel('Deck', { exact: true }).selectOption('Finals');
  await p.getByLabel('Practice mode').selectOption('typed');
  await expect(p.getByRole('button', { name: 'Open practice' })).toBeDisabled();
  await p.getByLabel('Prompt side').selectOption('front');
  await expect(p.getByRole('button', { name: 'Open practice' })).toBeEnabled();
  await p.getByLabel('Practice mode').selectOption('standard');
  await click(p, 'Open practice');
  await click(p, 'Begin practice');
  await expect(p.locator('.gg-stage .katex').first()).toBeVisible();
  await expect(p.locator('.gg-stage')).not.toContainText('The size of a basis.');
  await click(p, 'Reveal answer');
  await expect(p.locator('.gg-stage')).toContainText('The size of a basis.');
  await click(p, 'Hard');
  await click(p, 'Stop practice');
  await click(p, 'Edit card');
  await p.getByRole('textbox', { name: 'Front', exact: true }).fill('Define dimension.');
  await click(p, 'Save revision');
  await expect(p.getByText(/Revision 2 · Math · Finals/)).toBeVisible();
  await click(p, 'Sources');
  const download = p.waitForEvent('download');
  await click(p, 'Export subject');
  const file = info.outputPath('cards.subject');
  await (await download).saveAs(file);
  const second = await browser.newPage({ baseURL: new URL(p.url()).origin });
  try {
    await second.goto('/#reader');
    await click(second, 'Subjects');
    await second.getByLabel('Import subject').setInputFiles(file);
    await click(second, 'Cards');
    await expect(second.getByText('Define dimension.').first()).toBeVisible();
    await expect(second.getByText(/Revision 2 · Math · Finals/)).toBeVisible();
    await click(second, 'Evidence');
    await second.locator('summary').filter({ hasText: 'Self-assessment' }).click();
    await expect(second.getByText(/Revision 1 · Current revision 2/)).toBeVisible();
    await second.getByText('Inspect original sides').click();
    await expect(second.locator('.gg-face .katex').first()).toBeVisible();
  } finally {
    await second.close();
  }
});
