import { test, expect, type Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
const action = (p: Page, name: string) => p.getByRole('button', { name, exact: true }).first();
const press = (p: Page, name: string) => action(p, name).press('Enter');
const home = (p: Page) => p.locator('.wi-brand').press('Enter');
const capture = (p: Page, name: string) =>
  p.screenshot({ path: 'artifacts/wi-views/' + name + '.png' });
const field = (p: Page, label: string) => p.getByLabel(label, { exact: true });
test.beforeEach(async ({ page: p }) => {
  p.setDefaultTimeout(6500);
  await p.setViewportSize({ width: 1440, height: 900 });
});
test('WI J01–02 direct entry, no launch request, retained reader and independent chat', async ({
  page: p,
}) => {
  let posts = 0;
  p.on('request', (r) => {
    if (r.method() === 'POST') posts++;
  });
  await p.goto('/');
  await expect(field(p, 'Study question')).toBeVisible();
  await p.keyboard.press('Tab');
  await capture(p, 'home');
  await field(p, 'Study question').fill('What is a basis?');
  await field(p, 'Study question').press('Enter');
  await expect(p.locator('.wi-talk article')).toHaveCount(2);
  await expect(p.locator('.wi-talk')).toContainText('linearly independent');
  await home(p);
  await p
    .getByRole('button', { name: /Continue chat/ })
    .first()
    .press('Enter');
  await expect(p.locator('.wi-talk article')).toHaveCount(2);
  await home(p);
  const event = p.waitForEvent('filechooser');
  await press(p, 'Open PDF');
  await (await event).setFiles('phase2_harness/harness/fixtures/basic-book/fixture.pdf');
  await expect(field(p, 'Page number')).toHaveValue('1');
  await field(p, 'Page number').fill('7');
  await field(p, 'Page number').press('Enter');
  await expect(field(p, 'Page number')).toHaveValue('7');
  await p.locator('.textLayer').first().waitFor();
  await capture(p, 'reader');
  await home(p);
  await p.goBack();
  await expect(field(p, 'Page number')).toHaveValue('7');
  expect(posts).toBe(0);
});
test('WI J04 J06 J08 proof, branch, diagram, review, approved interpretation, retry and rotation', async ({
  page: p,
}) => {
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.goto('/');
  await p.getByPlaceholder('e.g. Linear algebra').fill('Algebra');
  await press(p, 'Create subject');
  const doc = await PDFDocument.create();
  for (let i = 1; i <= 8; i++)
    doc
      .addPage()
      .drawText(i === 7 ? 'Show independence' : i === 8 ? 'PROTECTED_X51' : 'Linear algebra');
  await p.getByLabel('Add PDF or learning file').setInputFiles({
    name: 'Linear.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from(await doc.save()),
  });
  await expect(p.locator('.gg-reader .textLayer')).toContainText('Linear algebra');
  const other = await PDFDocument.create();
  other.addPage().drawText('Basis diagram');
  await p.getByLabel('Add PDF or learning file').setInputFiles({
    name: 'Basis diagram.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from(await other.save()),
  });
  await expect(p.locator('.gg-reader .textLayer')).toContainText('Basis diagram');
  await home(p);
  await p.locator('.wi-tile summary').first().press('Enter');
  await press(p, 'Work a problem');
  await field(p, 'New concept name').fill('Basis');
  await field(p, 'Practice question').fill('Show independence geometrically.');
  await press(p, 'Start problem');
  await p.getByRole('textbox', { name: 'Your reasoning' }).fill('Use two independent directions');
  await press(p, 'Discuss this attempt');
  await field(p, 'Message').fill('Give a small hint');
  await press(p, 'Send');
  await expect(p.locator('.wi-talk article')).toHaveCount(4);
  await press(p, 'Branch here');
  await expect(p.locator('.wi-talk article')).toHaveCount(1);
  await field(p, 'Prior learning').selectOption('independent');
  await field(p, 'Message').fill('Use a geometric picture.');
  await press(p, 'Send');
  await expect(p.locator('.wi-talk article')).toHaveCount(3);
  await expect(p.locator('.wi-talk')).not.toContainText(/PROTECTED_X51|Give a small hint/);
  await capture(p, 'branch');
  await press(p, 'Return to attempt');
  await expect(p.getByRole('textbox', { name: 'Your reasoning' })).toHaveValue(
    'Use two independent directions',
  );
  await press(p, 'Link a diagram');
  await p.getByRole('combobox', { name: 'Subject for link' }).selectOption({ label: 'Algebra' });
  await p.getByRole('combobox', { name: 'Diagram book' }).selectOption({ index: 2 });
  await p.getByRole('combobox', { name: 'Link to concept' }).selectOption({ index: 1 });
  await press(p, 'Confirm link');
  await expect(p.getByText('Linked page 1.')).toBeVisible();
  await p.goBack();
  await expect(p.getByRole('textbox', { name: 'Your reasoning' })).toHaveValue(
    'Use two independent directions',
  );
  await field(p, 'Optional reason to schedule or update a review in three days').fill(
    'Reconstruct argument',
  );
  await press(p, 'Submit and schedule review');
  await expect(p.getByText(/Submitted ·/)).toBeVisible();
  await press(p, 'Inspect schedule');
  await expect(p.locator('.gg-library')).toContainText('Reconstruct argument');
  await capture(p, 'review');
  await p.goto('/#review');
  await expect(
    p.getByRole('paragraph').filter({ hasText: /Scheduled .*Reconstruct argument/ }),
  ).toBeVisible();
  await p.getByText('Inspect saved problem').press('Enter');
  await expect(action(p, 'Try again as a new attempt')).toBeVisible();
  await home(p);
  await press(p, 'Preview changes');
  await press(p, 'Run Quick');
  await expect(p.getByText(/Checked · 1 recorded/)).toBeVisible();
  await press(p, 'Standard');
  await press(p, 'Run Standard');
  await expect(p.getByText(/awaiting review/)).toBeVisible();
  await capture(p, 'refresh');
  await press(p, 'Approve interpretation');
  await expect(action(p, 'Approve interpretation')).toHaveCount(0);
  await press(p, 'Pause');
  await home(p);
  await expect(action(p, 'Resume rotation')).toBeVisible();
  await press(p, 'Inspect and save');
  await p.locator('summary').filter({ hasText: 'interpretation' }).first().press('Enter');
  await field(p, 'Correction').first().fill('Use geometry first');
  await press(p, 'Save correction');
  await expect(p.locator('summary').filter({ hasText: 'Use geometry first' })).toHaveCount(1);
  await capture(p, 'memory');
  await p.reload();
  await expect(p.getByText(/1 attempts/)).toBeVisible();
  const pending = p.waitForEvent('download');
  await press(p, 'Save library');
  const path = await (await pending).path();
  await p.goto('/#sources');
  await p.getByLabel('Import learning file', { exact: true }).setInputFiles(path);
  await press(p, 'Open as separate library');
  await expect(p.getByText(/Disconnected/)).toHaveCount(2);
  await p.goto('/#review');
  await p.getByText('Inspect saved problem').press('Enter');
  await press(p, 'Try again as a new attempt');
  await p
    .getByRole('textbox', { name: 'Your reasoning' })
    .fill('Two independent directions span the plane');
  await press(p, 'Submit reasoning');
  await expect(p.getByText(/Submitted ·/)).toBeVisible();
  await p.goto('/#state');
  await expect(p.getByText(/2 attempts/)).toBeVisible();
});
test('WI J09 welcome interruption, subset approval, direct study', async ({ page: p }) => {
  await p.goto('/');
  await press(p, 'Welcome');
  await field(p, 'Interview response').fill('Read Spanish');
  await press(p, 'Next topic');
  await field(p, 'Interview response').fill('Private extra');
  await press(p, 'Study now');
  await press(p, 'Welcome');
  await expect(field(p, 'Interview response')).toHaveValue('Private extra');
  await press(p, 'Review answers');
  await field(p, 'Remember Goal').check();
  await press(p, 'Save selected preferences');
  await expect(p.getByText('Selected preferences saved.')).toBeVisible();
  await press(p, 'Suggest a subject');
  await press(p, 'Approve and open Sources');
  await expect(p.getByLabel('Study subject')).toContainText('Spanish');
  await home(p);
  await press(p, 'Inspect and save');
  await expect(p.locator('.wi-page')).toContainText('Read Spanish');
  await expect(p.locator('.wi-page')).not.toContainText('Private extra');
});
test('WI U04 narrow reflow and dense browsing', async ({ page: p }) => {
  await p.goto('/');
  await field(p, 'Study question').fill('¿Qué es una base? 日本語');
  for (const width of [1024, 720, 390, 1800]) {
    await p.setViewportSize({ width, height: 800 });
    await expect(field(p, 'Study question')).toHaveValue('¿Qué es una base? 日本語');
    expect(await p.locator('.wi-main').evaluate((n) => n.scrollWidth - n.clientWidth)).toBeLessThan(
      3,
    );
    await capture(p, 'empty' + width);
  }
});
