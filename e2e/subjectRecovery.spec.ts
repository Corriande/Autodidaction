import { test, expect, type Page } from '@playwright/test';
const click = (p: Page, name: string) =>
  p.getByRole('button', { name, exact: true }).first().click();
const sentence = 'De pequeños, hablábamos todos los días.';
async function capture(p: Page) {
  await p.goto('/#reader');
  await click(p, 'Subjects');
  await p.getByLabel('New subject name').fill('Grammar');
  await click(p, 'Create subject');
  await p.getByText('Add article', { exact: true }).click();
  await p.getByLabel('Article text').fill(sentence);
  await click(p, 'Save article');
  await expect(p.getByRole('button', { name: sentence })).toBeVisible();
  const other = await p.context().newPage();
  await other.goto('/#reader');
  await click(other, 'Subjects');
  await expect(other.locator('.gg-top b')).toHaveText('Grammar');
  return other;
}
test('RM13 another window changes a grammar proposal, other reviewed choices survive', async ({
  page: p,
}) => {
  const other = await capture(p);
  const linked = p.getByRole('checkbox', { name: 'Use linked learning' });
  await linked.uncheck();
  await click(p, sentence);
  await expect(linked).not.toBeChecked();
  await p.reload();
  await expect(linked).not.toBeChecked();
  await click(p, 'Prepare');
  await click(p, 'Analyze passage');
  for (const [word, mode] of [
    ['hablábamos', 'grammar'],
    ['días', 'familiar'],
  ]) {
    const panel = p.locator('[data-word="' + word + '"]');
    await panel.locator('summary').click();
    await panel.getByLabel('Keep').selectOption(mode);
  }
  await click(p, 'Review changes (2)');
  await click(other, 'Bank');
  await other.getByText('Add an entry', { exact: true }).click();
  await other.getByLabel('Registration').selectOption('grammar');
  await other.getByLabel('Feature label').fill('imperfect indicative');
  await click(other, 'Save entry');
  await expect(p.getByRole('alert')).toContainText('another window');
  await expect(p.getByRole('button', { name: 'Approve selection' })).toHaveCount(0);
  await click(p, 'Review changes (2)');
  await expect(p.locator('.gg-library')).toContainText('A selected target changed');
  await click(p, 'Review changes (1)');
  await click(p, 'Approve selection');
  await expect(p.getByText('Saved your selected changes.')).toBeVisible();
  await click(p, 'Bank');
  await expect(p.locator('.gg-library')).toContainText('días');
  await expect(p.locator('.gg-library')).toContainText('imperfect indicative');
  await expect(linked).not.toBeChecked();
  await other.close();
});
test('RM15,22 revoke during analysis, ignore late output and clear the disposable subject library', async ({
  page: p,
}) => {
  const other = await capture(p);
  const url = 'https://analyzer.example.test/analysis';
  let release!: () => void;
  const wait = new Promise<void>((r) => {
    release = r;
  });
  await p.route(url, async (route) => {
    await wait;
    await route
      .fulfill({
        json: { items: [{ start: 0, end: 2, surface: 'De', lemma: 'LATE_ANALYSIS_MARKER' }] },
      })
      .catch(() => {});
  });
  await click(p, 'Models');
  await p.getByText('Optional NLP endpoint', { exact: true }).click();
  await p.getByLabel('Analysis URL').fill(url);
  await click(p, 'Use NLP endpoint for this tab');
  await click(p, 'Prepare');
  const pending = p.waitForRequest(url);
  await click(p, 'Analyze passage');
  await pending;
  await click(other, 'Withhold');
  await expect(p.locator('.gg-reader')).not.toContainText(sentence);
  release();
  await expect(p.locator('body')).not.toContainText('LATE_ANALYSIS_MARKER');
  await click(other, 'Allow');
  await click(other, 'Read');
  await click(other, 'Cards');
  await other.getByRole('textbox', { name: 'Front', exact: true }).fill('Test word');
  await other.getByRole('textbox', { name: 'Back', exact: true }).fill('Usage');
  await click(other, 'Save card');
  await click(other, 'Open practice');
  await click(other, 'Begin practice');
  await click(other, 'Reveal answer');
  await click(other, 'Hard');
  await expect(other.locator('.gg-stage')).toContainText('Saved');
  await click(other, 'Stop practice');
  await click(other, 'Evidence');
  await click(other, 'Approve review');
  await expect(other.getByText('Review scheduled.')).toBeVisible();
  await click(other, 'Sources');
  await other.getByText('Clear local data').click();
  other.on('dialog', async (d) => {
    await d.accept();
  });
  await click(other, 'Erase practice history');
  await expect(other.getByText('Practice history erased.')).toBeVisible();
  await other.reload();
  await click(other, 'Evidence');
  await expect(other.getByText('No available attempts yet.')).toBeVisible();
  await click(other, 'Review');
  await expect(other.locator('.gg-library')).not.toContainText('Self-assessment');
  await click(other, 'Cards');
  await expect(other.locator('.gg-library')).toContainText('Test word');
  await click(other, 'Sources');
  await other.getByText('Clear local data').click();
  await click(other, 'Erase all subjects');
  await expect(other.getByText('All local subjects erased.')).toBeVisible();
  await expect(p.locator('.gg-top b')).toHaveText('Subjects');
  await p.reload();
  await expect(p.getByLabel('Study subject').locator('option')).toHaveCount(1);
  await other.close();
});

test('a remote revocation closes an editor when a different source is open', async ({
  page: p,
}) => {
  const other = await capture(p);
  await click(p, sentence);
  await click(p, 'Cards');
  await p.getByRole('textbox', { name: 'Front', exact: true }).fill('Scoped content');
  await p.getByRole('textbox', { name: 'Back', exact: true }).fill('Independent window');
  await p.getByLabel('Link current passage').check();
  await click(p, 'Save card');
  await expect(p.getByText('Card added.')).toBeVisible();
  await click(p, 'Sources');
  await click(p, 'Study without a source');
  await click(p, 'Cards');
  await click(p, 'Edit card');
  await expect(p.getByRole('textbox', { name: 'Front', exact: true })).toHaveValue(
    'Scoped content',
  );
  await click(other, 'Withhold');
  await expect(p.getByRole('alert')).toContainText('another window');
  await expect(p.getByRole('button', { name: 'Save revision' })).toHaveCount(0);
  await expect(p.locator('.gg-library')).not.toContainText('Scoped content');
  await other.close();
});
